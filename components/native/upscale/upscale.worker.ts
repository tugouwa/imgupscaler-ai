/// <reference lib="webworker" />
// The ESRGAN model lane runs here, off the main thread, so a long inference
// never freezes the page: the main thread sends the visitor's pixels, this
// worker loads the weights from this same origin, patches and predicts, and
// reports progress as it goes. Nothing leaves the device.
import type { LayersModel, Tensor3D, Tensor4D } from "@tensorflow/tfjs";

type RunMessage = {
  type: "run";
  pixels: ArrayBuffer;
  width: number;
  height: number;
  scale: 2 | 4;
  modelPath: string;
};

let tf: typeof import("@tensorflow/tfjs") | null = null;
let model: LayersModel | null = null;
let modelScale = 0;

const PATCH = 64; // patch size, padding included (as UpscalerJS runs ESRGAN-slim)
const PAD = 2;
const STRIDE = PATCH - 2 * PAD; // 60: content pixels a patch contributes

async function ensureModel(scale: 2 | 4, path: string): Promise<void> {
  if (model && modelScale === scale) return;
  tf = await import("@tensorflow/tfjs");
  try {
    await tf.setBackend("webgl");
  } catch {
    await tf.setBackend("cpu");
  }
  await tf.ready();
  // The weights are Keras layers-format models ("keras_version" and
  // "model_config" in model.json), so they load as a LayersModel —
  // tf.loadGraphModel rejects that format and every run fell back to canvas.
  model = await tf.loadLayersModel(path);
  modelScale = scale;
}

self.onmessage = async (e: MessageEvent<RunMessage>) => {
  const msg = e.data;
  if (msg.type !== "run") return;
  try {
    await ensureModel(msg.scale, msg.modelPath);
    postMessage({ type: "model-ready" });
    const t = tf!;
    const w = msg.width;
    const h = msg.height;
    const s = msg.scale;
    const outW = w * s;
    const outH = h * s;

    // Pad so every patch is a full 64x64 (the weights are trained on that
    // size) and keeps its PAD context: PAD before, and enough after that the
    // last start still fills a patch. Without the trailing pad the last row
    // and column clamp backwards and the content crop offset goes negative,
    // which throws and drops the whole run to the canvas lane.
    const lastCol = Math.floor((w - 1) / STRIDE) * STRIDE;
    const lastRow = Math.floor((h - 1) / STRIDE) * STRIDE;
    // The page hands us the canvas's RGBA pixels; the model reads RGB.
    const rgba = new Uint8Array(msg.pixels);
    const rgb = new Uint8Array(h * w * 3);
    for (let i = 0, j = 0; j < rgb.length; i += 4, j += 3) {
      rgb[j] = rgba[i];
      rgb[j + 1] = rgba[i + 1];
      rgb[j + 2] = rgba[i + 2];
    }
    let input: Tensor3D = t.tensor3d(rgb, [h, w, 3]);
    input = t.tidy(
      () =>
        input.pad([
          [PAD, Math.max(0, lastRow + PATCH - PAD - h)],
          [PAD, Math.max(0, lastCol + PATCH - PAD - w)],
          [0, 0],
        ]) as Tensor3D,
    );

    const normed = t.tidy(() => input.div(t.scalar(255))) as Tensor3D;
    input.dispose();

    // The normalized tensor's channels matter to predict, not to dataSync
    // ordering later, so keep a plain pixel source for output stitching.
    const out = new Float32Array(outW * outH * 3);
    const colStarts: number[] = [];
    for (let cx = 0; cx < w; cx += STRIDE) colStarts.push(cx);
    const rowStarts: number[] = [];
    for (let cy = 0; cy < h; cy += STRIDE) rowStarts.push(cy);
    const total = colStarts.length * rowStarts.length;
    let done = 0;

    for (const cy of rowStarts) {
      for (const cx of colStarts) {
        const pred = t.tidy(() => {
          // Patches are cut from the padded tensor at the content start, so
          // every patch fits and keeps PAD context on all sides; the content
          // pixels sit at one constant offset in every patch's output.
          const patch = t.slice(normed, [cy, cx, 0], [PATCH, PATCH, 3]).reshape([1, PATCH, PATCH, 3]);
          const res = model!.predict(patch) as Tensor4D;
          const crop = t.slice(res, [0, PAD * s, PAD * s, 0], [1, STRIDE * s, STRIDE * s, 3]);
          return crop.squeeze([0]) as Tensor3D;
        });
        const data = pred.dataSync() as Float32Array;
        pred.dispose();
        const baseY = cy * s;
        const baseX = cx * s;
        for (let j = 0; j < STRIDE * s; j += 1) {
          if (baseY + j >= outH) break;
          const rowOut = ((baseY + j) * outW + baseX) * 3;
          const rowIn = j * STRIDE * s * 3;
          const cols = Math.min(STRIDE * s, outW - baseX);
          for (let i = 0; i < cols * 3; i += 1) {
            out[rowOut + i] = data[rowIn + i];
          }
        }
        done += 1;
        postMessage({ type: "progress", rate: done / total });
      }
    }
    normed.dispose();

    const pixels = new Uint8ClampedArray(outW * outH * 4);
    for (let i = 0, o = 0; i < out.length; i += 3, o += 4) {
      pixels[o] = out[i] * 255;
      pixels[o + 1] = out[i + 1] * 255;
      pixels[o + 2] = out[i + 2] * 255;
      pixels[o + 3] = 255;
    }
    const canvas = new OffscreenCanvas(outW, outH);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("worker canvas unavailable");
    ctx.putImageData(new ImageData(pixels, outW, outH), 0, 0);
    const blob = await canvas.convertToBlob({ type: "image/png" });
    postMessage({ type: "done", blob, width: outW, height: outH });
  } catch (err) {
    postMessage({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
