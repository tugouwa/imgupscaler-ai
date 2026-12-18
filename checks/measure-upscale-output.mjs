// checks/measure-upscale-output.mjs — measures the deployed tool's real path.
//
// Answers three questions about the deployed site (SHIPSITE_URL) that a
// passing control cannot: (1) the ESRGAN weights answer from the page's own
// origin (another host refusing a workers.dev Referer would silently drop
// the tool to the canvas fallback), (2) the job really runs in the model
// lane, and (3) the downloaded PNG is exactly scale × the input and holds
// genuine detail — not a blank or flat image. Prints MEASURE lines; exits 0
// only when every bound held. Runs in Chromium whatever browser pass invoked
// it: the question is about the deployment, not the browser.
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import path from "node:path";
import os from "node:os";

const BASE = (process.env.SHIPSITE_URL || "http://127.0.0.1:8788").replace(/\/$/, "");

let sharp = null;
try {
  sharp = (await import("sharp")).default;
} catch {
  sharp = null;
}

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

const tmp = path.join(os.tmpdir(), "iu-measure");
mkdirSync(tmp, { recursive: true });
const FIXTURE = path.join(tmp, "photo-fixture.png");
writeFileSync(FIXTURE, photoPng(400, 300));

const lines = [];
let pass = true;
function measure(name, ok, value, unit, detail) {
  lines.push({ name, ok: Boolean(ok), value, unit, detail: String(detail).slice(0, 140) });
  if (!ok) pass = false;
}

// 1. The weights answer from the site's own origin.
const topoRes = await fetch(`${BASE}/models/slim/2x/model.json`);
const topo = await topoRes.json().catch(() => null);
measure(
  "model topology served from own origin",
  topoRes.status === 200 && Boolean(topo && topo.modelTopology),
  topoRes.status,
  "status",
  "/models/slim/2x/model.json",
);
const shardRes = await fetch(`${BASE}/models/slim/2x/group1-shard1of1.bin`);
const shard = Buffer.from(await shardRes.arrayBuffer());
measure(
  "weight shard served from own origin",
  shardRes.status === 200 && shard.length > 500000,
  shard.length,
  "bytes",
  "/models/slim/2x/group1-shard1of1.bin",
);

// 2+3. Run the tool in Chromium and inspect the downloaded output.
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "load" });
  await page.waitForTimeout(800);
  await page.locator('input[data-tool-input="source"]').setInputFiles(FIXTURE);
  await page.waitForFunction(
    () => {
      const b = document.querySelector("[data-tool-primary]");
      return Boolean(b) && b.getAttribute("aria-disabled") === "false";
    },
    undefined,
    { timeout: 20000 },
  );
  await page.click('label.ss-scale-option:has(input[data-tool-input-value="2x"])');
  await page.click("[data-tool-primary]");
  await page.waitForSelector('[data-tool-output][data-state="success"]', { timeout: 240000 });
  const lane = await page.getAttribute("[data-tool-output]", "data-lane");
  measure("job runs in the model lane", lane === "model", lane, "lane", "chromium desktop, 400x300 -> 2x");
  const dims = await page.evaluate(() => {
    const img = document.querySelector("[data-tool-output] img.ss-compare-img");
    return img ? { w: img.naturalWidth, h: img.naturalHeight } : null;
  });
  measure("output is 2x the input", Boolean(dims && dims.w === 800 && dims.h === 600), dims ? `${dims.w}x${dims.h}` : "none", "px", "expected 800x600");
  const [dl] = await Promise.all([
    page.waitForEvent("download", { timeout: 60000 }),
    page.click("[data-tool-download]"),
  ]);
  const buf = await readFile(await dl.path());
  measure(
    "download is a real PNG",
    buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47,
    buf.length,
    "bytes",
    dl.suggestedFilename(),
  );
  if (sharp) {
    const meta = await sharp(buf).metadata();
    const stats = await sharp(buf).stats();
    // RGB channels only: the exported PNG keeps an opaque alpha channel whose
    // mean is 255 by design, which says nothing about detail.
    const rgb = stats.channels.slice(0, 3);
    const stdev = Math.max(...rgb.map((c) => c.stdev));
    const mean = rgb.map((c) => c.mean);
    measure(
      "output holds real detail",
      stdev > 3 && Math.min(...mean) > 5 && Math.max(...mean) < 250,
      Number(stdev.toFixed(2)),
      "stdev",
      `decoded ${meta.width}x${meta.height}, channel means ${mean.map((m) => Math.round(m)).join("/")}`,
    );
  } else {
    measure(
      "output holds real detail (size heuristic)",
      buf.length > 150000,
      buf.length,
      "bytes",
      "sharp unavailable; a uniform 800x600 PNG compresses far smaller",
    );
  }
  await ctx.close();
} finally {
  await browser.close();
}

console.log(lines.map((l) => `MEASURE ${JSON.stringify(l)}`).join("\n"));
process.exit(pass ? 0 : 1);
