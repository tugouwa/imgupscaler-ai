// Image Upscaler — the site's real-path check on the deployed copy.
// Drives the browser upscale tool end to end (choose file, scale, run, wait,
// split slider, download, reset), then every page, the contact form, phone
// width, overflow, console errors and failed same-origin requests.
import { chromium, webkit } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const URL_ = process.env.SHIPSITE_URL;
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
if (!URL_) { console.error("SHIPSITE_URL not set"); process.exit(1); }

const controls = [], downloads = [], overflow = [];
let share = { ok: true, detail: "no share feature on this site" };
const consoleErrors = [], failedRequests = [];

function record(name, ok, detail) { controls.push({ name, ok, detail: String(detail).slice(0, 120) }); }

// A real-ish photo: 600x400 with detail, PNG.
async function makeFixture() {
  const dir = path.join(process.cwd(), ".cache", "fixtures");
  mkdirSync(dir, { recursive: true });
  const p = path.join(dir, "verify-photo.png");
  const svg = `<svg width="600" height="400" xmlns="http://www.w3.org/2000/svg">
    <rect width="600" height="400" fill="#204060"/>
    ${Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 137) % 600}" cy="${(i * 91) % 400}" r="${8 + (i % 22)}" fill="hsl(${i * 6},70%,60%)"/>`).join("")}
    <text x="30" y="60" font-size="40" fill="#fff">upscale 2x</text>
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(p);
  return p;
}

async function checkOverflow(page, label) {
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  const vw = await page.evaluate(() => window.innerWidth);
  if (w > vw + 1) overflow.push(`${label}: scrollWidth ${w} > viewport ${vw}`);
}

async function collect(page) {
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() === "error" && !/Report Only|report-only/i.test(t)) consoleErrors.push(t.slice(0, 160));
  });
  page.on("requestfailed", (r) => {
    if (r.url().includes(URL_.replace(/^https?:\/\//, ""))) failedRequests.push(`${r.url().slice(0, 120)} ${r.failure()?.errorText}`);
  });
  page.on("response", (r) => {
    if (r.url().startsWith(URL_) && r.status() >= 400) failedRequests.push(`${r.url().slice(0, 120)} ${r.status()}`);
  });
}

const browser = await (BROWSER === "webkit" ? webkit : chromium).launch();
try {
  // ---------- Desktop: the core job on the tool ----------
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  collect(page);
  await page.goto(URL_ + "/", { waitUntil: "networkidle" });

  const tool = page.locator('[data-tool="browser-upscale"]');
  await tool.waitFor({ timeout: 15000 });
  const state0 = await tool.getAttribute("data-tool-state");
  record("tool-present", !!tool, `state=${state0}`);
  const primaryLabel0 = await page.locator("[data-tool-primary]").innerText();
  record("primary-not-ready", /choose|add|select/i.test(primaryLabel0), primaryLabel0);
  const firstScreen = await page.evaluate(() => {
    const els = [
      document.querySelector('[data-tool="browser-upscale"] [data-tool-primary]'),
      document.querySelector('[data-tool="browser-upscale"] .tool-drop'),
    ].filter(Boolean).map((e) => e.getBoundingClientRect().bottom);
    return els.length > 0 && Math.max(...els) <= window.innerHeight;
  });
  record("tool-in-first-screen", firstScreen, `primary+drop above fold: ${firstScreen}`);

  // scale control: toggle 4x and back to 2x
  const r4 = page.locator('.tool-scale-btn:has-text("4x")').first();
  await r4.click();
  record("scale-4x", (await r4.getAttribute("aria-checked")) === "true", "aria-checked");
  const r2 = page.locator('.tool-scale-btn:has-text("2x")').first();
  await r2.click();
  record("scale-2x", (await r2.getAttribute("aria-checked")) === "true", "aria-checked");

  // primary pressed before input answers by opening the file picker
  await page.locator("[data-tool-primary]").click();
  await page.waitForTimeout(400);

  const fixture = await makeFixture();
  await tool.locator('input[type="file"]').setInputFiles(fixture);
  await page.waitForSelector('[data-tool-state="ready"]', { timeout: 10000 });
  const primaryLabel1 = await page.locator("[data-tool-primary]").innerText();
  record("primary-ready", !/choose|add|select/i.test(primaryLabel1), primaryLabel1);

  const t0 = Date.now();
  await page.locator("[data-tool-primary]").click();
  await page.waitForSelector('[data-tool-state="done"]', { timeout: 300000 });
  const seconds = (Date.now() - t0) / 1000;
  const out = await page.locator("[data-tool-output] .result-img").getAttribute("src");
  record("upscale-done", !!out && out.startsWith("blob:"), `2x in ${seconds.toFixed(1)}s`);

  // split slider moves the before/after wipe
  const range = page.locator('[data-tool-output] input[type="range"]');
  await range.fill("10");
  const splitNow = await page.evaluate(() => document.querySelector('[data-tool-output] .result-before')?.style?.width);
  record("split-slider", splitNow === "10%", `width=${splitNow}`);
  await range.fill("50");

  // download: a PNG, not empty
  const [dl] = await Promise.all([
    page.waitForEvent("download", { timeout: 30000 }),
    page.locator("[data-tool-download]").click(),
  ]);
  const dlPath = await dl.path();
  const buf = await (await import("node:fs/promises")).readFile(dlPath);
  const isPng = buf.subarray(0, 4).toString("latin1") === "\x89PNG";
  const meta = await sharp(buf).metadata();
  downloads.push({ name: "2x-png", ok: isPng && buf.length > 1000 && meta.width === 1200 && meta.height === 800, type: isPng ? "PNG" : buf.subarray(0, 4).toString("hex"), bytes: buf.length });
  record("download-png", downloads[0].ok, `${meta.width}x${meta.height} ${buf.length}B`);
  // the source was 600x400 at 2x → 1200x800: dimension truth
  record("output-dimensions", meta.width === 1200 && meta.height === 800, `${meta.width}x${meta.height}`);

  // reset returns to empty
  await page.locator('[data-tool-output] button:has-text("Start"), [data-tool-output] .btn-secondary').last().click();
  await page.waitForSelector('[data-tool-state="empty"]', { timeout: 10000 });
  record("reset", true, "back to empty state");

  // ---------- Play toggles: none on this site (image tool); contact form ----------
  await page.goto(URL_ + "/contact/", { waitUntil: "networkidle" });
  const form = page.locator("form[data-shipsite-contact]");
  await form.waitFor({ timeout: 10000 });
  await form.locator('input[type="email"]').fill("verify@example.com");
  await form.locator('textarea[name="message"]').fill("Verify-live test message — please ignore.");
  await form.locator('button[type="submit"], button:not([type])').first().click();
  await page.waitForSelector('p[data-shipsite-status]:not(:empty)', { timeout: 30000 });
  const status = await page.locator("p[data-shipsite-status]").innerText();
  record("contact-form", /stored|sent|received|thank/i.test(status), status);

  // ---------- Every page answers and holds together ----------
  for (const p of ["/", "/pricing/", "/contact/", "/privacy/", "/terms/", "/cookies/", "/refund/"]) {
    const res = await page.goto(URL_ + p, { waitUntil: "load" });
    if (res.status() !== 200) overflow.push(`${p}: HTTP ${res.status()}`);
    await checkOverflow(page, p);
    const h1 = await page.locator("h1").first().innerText().catch(() => "");
    record(`page ${p}`, res.status() === 200 && !!h1, `${res.status()} h1="${h1.slice(0, 60)}"`);
  }

  // pricing: every paid card has a checkout link to its own tier
  await page.goto(URL_ + "/pricing/", { waitUntil: "load" });
  const links = await page.evaluate(() =>
    Array.from(document.querySelectorAll("a[data-shipsite-checkout]")).map((a) => ({
      product: a.getAttribute("data-product"), href: a.getAttribute("href"),
    }))
  );
  const want = ["pro", "pro-annual", "studio", "studio-annual", "pack-100", "pack-300"];
  const missing = want.filter((t) => !links.some((l) => l.product === t && l.href === `/api/pay/checkout?plan=${t}`));
  record("pricing-checkout-links", missing.length === 0, missing.length ? "missing " + missing.join(",") : `all ${want.length} tiers linked`);

  // ---------- Phone: core job once more, no overflow ----------
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  collect(phone);
  await phone.goto(URL_ + "/", { waitUntil: "networkidle" });
  await checkOverflow(phone, "/ phone");
  const ptool = phone.locator('[data-tool="browser-upscale"]');
  await ptool.waitFor({ timeout: 15000 });
  await ptool.locator('input[type="file"]').setInputFiles(fixture);
  await phone.waitForSelector('[data-tool-state="ready"]', { timeout: 10000 });
  const pbtn = phone.locator("[data-tool-primary]");
  const pb = await pbtn.boundingBox();
  const visibleOnFirstScreen = pb && pb.y < 844 && pb.y + pb.height > 0;
  record("phone-primary-visible", !!visibleOnFirstScreen, JSON.stringify(pb));
  await pbtn.click();
  await phone.waitForSelector('[data-tool-state="done"]', { timeout: 300000 });
  const pdl = Promise.all([
    phone.waitForEvent("download", { timeout: 30000 }),
    phone.locator("[data-tool-download]").click(),
  ]);
  const [pdlEvent] = await pdl;
  const pbuf = await (await import("node:fs/promises")).readFile(await pdlEvent.path());
  record("phone-download", pbuf.subarray(0, 4).toString("latin1") === "\x89PNG" && pbuf.length > 1000, `${pbuf.length}B`);
  await checkOverflow(phone, "/ after-run phone");
} finally {
  await browser.close();
}

const ok = controls.every((c) => c.ok) && downloads.every((d) => d.ok) && overflow.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0;
console.log("VERIFY_LIVE " + JSON.stringify({ controls, downloads, share, overflow, consoleErrors, failedRequests }));
process.exit(ok ? 0 : 1);
