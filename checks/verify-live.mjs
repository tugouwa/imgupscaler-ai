// checks/verify-live.mjs — Image Upscaler's own functional gate.
//
// Runs against the deployed site (SHIPSITE_URL) in the browser verify_live
// names (SHIPSITE_BROWSER). It drives the whole upscale job the way a
// visitor does — upload, pick 2x/4x, run, watch progress, read the result,
// slide the before/after compare, download PNG and JPG and verify their
// bytes and dimensions, hit the invalid-file error path, recover, reset —
// then (in the Chromium run) repeats the core job in a phone-sized context
// without WebGPU, exercises the pricing page's plan cards against the
// payment platform's real connection state, submits the contact form, and
// measures horizontal overflow on every published route. It collects console
// errors and failed same-origin requests throughout, prints one VERIFY_LIVE
// line and exits 0 only when every check passed.
import { chromium, webkit } from "playwright";
import { readFile } from "node:fs/promises";
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import path from "node:path";
import os from "node:os";

const BASE = (process.env.SHIPSITE_URL || "http://127.0.0.1:8788").replace(/\/$/, "");
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const IS_CHROMIUM = BROWSER === "chromium";

const ROUTES = [
  "/",
  "/pricing/",
  "/about/",
  "/contact/",
  "/privacy/",
  "/terms/",
  "/comparison/",
  "/enlarge-image-without-losing-quality/",
  "/cookies/",
  "/refund/",
];

const report = { controls: [], downloads: [], overflow: [], consoleErrors: [], failedRequests: [] };
let pass = true;
function check(name, cond, detail = "") {
  report.controls.push({ name, ok: Boolean(cond), detail: String(detail).slice(0, 140) });
  if (!cond) pass = false;
}
function download(name, ok, type, bytes, detail = "") {
  report.downloads.push({ name, ok: Boolean(ok), type, bytes, detail: String(detail).slice(0, 100) });
  if (!ok) pass = false;
}

// A deterministic photo-like 400x300 PNG built with node's own zlib: gradient
// sky, a subject disc with a bright rim and fine grain — the kind of small
// photo a visitor brings, not a flat tone.
function photoPng(w, h) {
  const rowLen = w * 3 + 1;
  const raw = Buffer.alloc(rowLen * h);
  for (let y = 0; y < h; y += 1) {
    raw[y * rowLen] = 0;
    for (let x = 0; x < w; x += 1) {
      const o = y * rowLen + 1 + x * 3;
      const t = y / h;
      let r = 40 + 160 * t;
      let g = 60 + 120 * t;
      let b = 120 + 90 * (1 - t);
      const dx = x - w * 0.55;
      const dy = y - h * 0.45;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < h * 0.28) {
        r = 190;
        g = 90;
        b = 60;
      } else if (Math.abs(d - h * 0.28) < 1.2) {
        r = 240;
        g = 240;
        b = 240;
      }
      const grain = ((x * 7 + y * 13 + ((x * y) % 17)) % 11) - 5;
      raw[o] = Math.min(255, Math.max(0, r + grain));
      raw[o + 1] = Math.min(255, Math.max(0, g + grain));
      raw[o + 2] = Math.min(255, Math.max(0, b + grain));
    }
  }
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const head = Buffer.alloc(4);
    head.writeUInt32BE(data.length, 0);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc32(body), 0);
    return Buffer.concat([head, body, tail]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const tmp = path.join(os.tmpdir(), "iu-verify-live");
mkdirSync(tmp, { recursive: true });
const FIXTURE = path.join(tmp, "photo-fixture.png");
const BAD = path.join(tmp, "notes.txt");
writeFileSync(FIXTURE, photoPng(400, 300));
writeFileSync(BAD, "plain text, not an image\n");

const isPng = (b) => b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isJpeg = (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8;
const pngDims = (b) => ({ w: b.readUInt32BE(16), h: b.readUInt32BE(20) });

function watch(page) {
  page.on("console", (m) => {
    if (m.type() === "error" && !/\[Report Only\]|delivered in report-only/i.test(m.text())) {
      report.consoleErrors.push(m.text().slice(0, 200));
    }
  });
  page.on("requestfailed", (r) => {
    try {
      if (new URL(r.url()).origin === new URL(BASE).origin) {
        report.failedRequests.push(`${r.url()} ${r.failure()?.errorText ?? ""}`.slice(0, 160));
      }
    } catch {
      // non-http URL: ignore
    }
  });
  page.on("response", (r) => {
    try {
      if (r.status() >= 400 && new URL(r.url()).origin === new URL(BASE).origin) {
        report.failedRequests.push(`${r.url()} -> ${r.status}`.slice(0, 160));
      }
    } catch {
      // ignore
    }
  });
}

async function upload(page) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.locator('input[data-tool-input="source"]').setInputFiles(FIXTURE);
    const ready = await page
      .waitForFunction(
        () => {
          const b = document.querySelector("[data-tool-primary]");
          return Boolean(b) && b.getAttribute("aria-disabled") === "false";
        },
        undefined,
        { timeout: 8000 },
      )
      .then(() => true, () => false);
    if (ready) return true;
    await page.waitForTimeout(1200);
  }
  return false;
}

async function selectScale(page, value) {
  await page.click(`label.ss-scale-option:has(input[data-tool-input-value="${value}"])`);
  const selected = await page
    .locator(`input[data-tool-input-value="${value}"]`)
    .evaluate((el) => el.checked);
  return selected;
}

async function grabDownload(page, trigger) {
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), trigger()]);
  const buf = await readFile(await dl.path());
  return { name: dl.suggestedFilename(), buf };
}

async function waitResult(page, timeout = 240000) {
  await page.waitForSelector('[data-tool-output][data-state="success"]', { timeout });
  const lane = await page.getAttribute("[data-tool-output]", "data-lane");
  const dims = await page.evaluate(() => {
    const img = document.querySelector("[data-tool-output] img.ss-compare-img");
    return img ? { w: img.naturalWidth, h: img.naturalHeight } : null;
  });
  return { lane, dims };
}

async function overflowLoop(page, routes) {
  for (const route of routes) {
    await page.goto(BASE + route, { waitUntil: "load" });
    const widths = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
    }));
    if (widths.sw > widths.cw + 1) report.overflow.push(`${route} scrollWidth ${widths.sw} > ${widths.cw}`);
  }
}

async function payConnection(page) {
  return page.evaluate(() =>
    fetch("/api/pay/status")
      .then((r) => r.json())
      .catch(() => ({})),
  );
}

async function desktopFlow(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  watch(page);

  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForTimeout(800);
  check("tool present on home", (await page.locator("[data-tool-primary]").count()) === 1, "home");
  const firstScreen = await page.evaluate(() => {
    const vh = window.innerHeight;
    const drop = document.querySelector("label.ss-drop");
    const run = document.querySelector("[data-tool-primary]");
    return {
      vh,
      drop: drop ? Math.round(drop.getBoundingClientRect().bottom) : -1,
      run: run ? Math.round(run.getBoundingClientRect().bottom) : -1,
    };
  });
  check(
    "tool on first screen (1440x900)",
    firstScreen.drop > 0 && firstScreen.drop <= firstScreen.vh && firstScreen.run <= firstScreen.vh,
    JSON.stringify(firstScreen),
  );

  check("upload readies the tool", await upload(page), "file input -> aria-disabled=false");
  check("scale 4x selectable", await selectScale(page, "4x"), "radio checked");

  const t0 = Date.now();
  await page.click("[data-tool-primary]");
  const sawProgress = await page
    .waitForSelector('[role="progressbar"]', { timeout: 6000 })
    .then(() => true, () => false);
  const { lane, dims } = await waitResult(page);
  const ms = Date.now() - t0;
  check("progress during run", ms <= 6000 || sawProgress, `${ms}ms, progressbar ${sawProgress ? "seen" : "not seen"}`);
  check("result lane recorded", lane === "model" || lane === "canvas", `lane=${lane}`);
  check("4x result is 1600x1200", Boolean(dims && dims.w === 1600 && dims.h === 1200), JSON.stringify(dims));

  const fit = await page.evaluate(() => {
    const vh = window.innerHeight;
    const parts = [
      ["upload", "label.ss-drop"],
      ["primary", "[data-tool-primary]"],
      ["result", "[data-tool-output]"],
      ["slider", "[data-tool-output] input[type=range]"],
      ["download", "[data-tool-download]"],
      ["reset", ".ss-reset"],
    ];
    return parts
      .map(([name, sel]) => {
        const el = document.querySelector(sel);
        return { name, bottom: el ? Math.round(el.getBoundingClientRect().bottom) : -1 };
      })
      .filter((p) => p.bottom > 0)
      .map((p) => ({ ...p, fits: p.bottom <= vh }));
  });
  check(
    "first screen fit after run (1440x900)",
    fit.every((p) => p.fits),
    JSON.stringify(fit),
  );

  const png = await grabDownload(page, () => page.click("[data-tool-download]"));
  const pd = isPng(png.buf) ? pngDims(png.buf) : null;
  download("png-4x", isPng(png.buf) && pd.w === 1600 && pd.h === 1200, "PNG", png.buf.length, `${png.name} ${pd ? `${pd.w}x${pd.h}` : "bad"}`);
  check("png download bytes are PNG at 1600x1200", isPng(png.buf) && pd.w === 1600 && pd.h === 1200, png.name);

  const prevHref = await page.getAttribute("[data-tool-download]", "href");
  await page.click(".ss-tool-more summary");
  await page.selectOption("#browser-upscale-format", "jpg");
  await page.waitForFunction(
    (prev) => {
      const a = document.querySelector("[data-tool-download]");
      return a && a.getAttribute("href") !== prev;
    },
    prevHref,
    { timeout: 15000 },
  );
  const jpg = await grabDownload(page, () => page.click("[data-tool-download]"));
  download("jpg-4x", isJpeg(jpg.buf) && jpg.name.toLowerCase().endsWith(".jpg"), "JPEG", jpg.buf.length, jpg.name);
  check("jpg download bytes are JPEG", isJpeg(jpg.buf), `${jpg.name} ${jpg.buf.length}B`);
  await page.selectOption("#browser-upscale-format", "png");

  const range = page.locator("[data-tool-output] input[type=range]");
  const beforeVal = await range.getAttribute("aria-valuetext");
  await range.focus();
  await page.keyboard.press("ArrowLeft");
  const afterVal = await range.getAttribute("aria-valuetext");
  check("compare slider keyboard", beforeVal !== afterVal, `${beforeVal} -> ${afterVal}`);
  const box = await range.boundingBox();
  await page.mouse.click(box.x + box.width * 0.8, box.y + box.height / 2);
  const mouseVal = await range.getAttribute("aria-valuetext");
  check("compare slider mouse", mouseVal && Number.parseInt(mouseVal, 10) > 60, mouseVal);
  const overlay = await page.evaluate(() => document.querySelector(".ss-compare-before")?.style?.width ?? "");
  check("compare overlay follows slider", overlay && Math.abs(parseFloat(overlay) - Number.parseInt(mouseVal, 10)) < 1.5, overlay);

  await page.click(".ss-reset");
  await page.waitForSelector('[data-tool-state="empty"]', { timeout: 10000 });
  check("reset returns to empty", true, "data-tool-state=empty");

  await page.locator('input[data-tool-input="source"]').setInputFiles(BAD);
  await page.waitForSelector('[data-tool-state="error"]', { timeout: 15000 });
  const errText = (await page.textContent(".ss-error")) ?? "";
  check("invalid file names the problem", /not an image file/i.test(errText), errText.trim().slice(0, 90));

  check("recovers after the error", await upload(page), "re-upload ready");
  // The page offers no reset control at ready by design — the dropzone itself
  // replaces the file; the done-state reset above is the checked path.

  const pay = await payConnection(page);
  await page.goto(BASE + "/pricing/", { waitUntil: "load" });
  const cards = await page.locator("article.ss-plan").count();
  check("pricing shows the four contract plans", cards === 4, `cards=${cards}`);
  const soon = await page.locator(".ss-plan-soon").count();
  const anchors = await page.locator("a[data-shipsite-checkout]").count();
  if (pay && pay.ready) {
    check("paid plans link to their own checkout", anchors >= 3, `anchors=${anchors}`);
    check("no coming-soon while payments live", soon === 0, `soon=${soon}`);
  } else {
    check("paid plans show coming soon", soon === 3, `soon=${soon}`);
    check("no checkout links while payments unconnected", anchors === 0, `anchors=${anchors}`);
  }
  check("recommended tier marked", (await page.locator("article.ss-plan[data-featured]").count()) >= 1, "featured card");

  await page.goto(BASE + "/contact/", { waitUntil: "load" });
  await page.fill('form[data-shipsite-contact] input[name="email"]', "verify-live@example.com");
  await page.fill('form[data-shipsite-contact] textarea[name="message"]', "Automated verify-live check — please ignore.");
  await page.click('form[data-shipsite-contact] button[type="submit"]');
  await page.waitForFunction(
    () => {
      const s = document.querySelector("[data-shipsite-status]");
      const busy = document.querySelector('form[data-shipsite-contact] button[aria-busy="true"]');
      return s && s.textContent.trim().length > 0 && !busy;
    },
    undefined,
    { timeout: 20000 },
  );
  const statusText = await page.textContent("[data-shipsite-status]");
  check("contact form stores the message", /stor|thank|sent|received/i.test(statusText), statusText.trim().slice(0, 90));

  await overflowLoop(page, ROUTES);
  await ctx.close();
}

async function phoneFlow(browser) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await ctx.addInitScript(() => {
    delete Navigator.prototype.gpu;
  });
  const page = await ctx.newPage();
  watch(page);

  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForTimeout(800);
  const fs = await page.evaluate(() => {
    const vh = window.innerHeight;
    const drop = document.querySelector("label.ss-drop");
    const run = document.querySelector("[data-tool-primary]");
    return {
      vh,
      drop: drop ? Math.round(drop.getBoundingClientRect().bottom) : -1,
      run: run ? Math.round(run.getBoundingClientRect().bottom) : -1,
    };
  });
  check("tool on first screen (390x844)", fs.drop > 0 && fs.drop <= fs.vh && fs.run <= fs.vh, JSON.stringify(fs));

  check("upload readies the tool (phone)", await upload(page), "");
  check("scale 2x selectable (phone)", await selectScale(page, "2x"), "");
  await page.click("[data-tool-primary]");
  const { lane, dims } = await waitResult(page, 180000);
  check("phone run returns a result", Boolean(dims), `lane=${lane}`);
  check("phone 2x result is 800x600", Boolean(dims && dims.w === 800 && dims.h === 600), JSON.stringify(dims));
  const png = await grabDownload(page, () => page.click("[data-tool-download]"));
  const pd = isPng(png.buf) ? pngDims(png.buf) : null;
  download("png-2x-phone", isPng(png.buf) && pd.w === 800 && pd.h === 600, "PNG", png.buf.length, `${png.name} lane=${lane}`);
  await ctx.close();
}

const browser = IS_CHROMIUM ? await chromium.launch() : await webkit.launch();
try {
  await desktopFlow(browser);
  if (IS_CHROMIUM) await phoneFlow(browser);
} catch (err) {
  check("script completed without throwing", false, String(err).slice(0, 140));
} finally {
  await browser.close();
}

console.log("VERIFY_LIVE " + JSON.stringify(report));
process.exit(pass ? 0 : 1);
