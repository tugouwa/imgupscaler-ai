/// <reference lib="webworker" />
// The ESRGAN model lane runs here, off the main thread, so a long inference
// never freezes the page: the main thread sends the visitor's pixels, this
// worker loads the weights from this same origin, patches and predicts, and
// reports progress as it goes. Nothing leaves the device.
import type { GraphModel, Tensor3D, Tensor4D } from "@tensorflow/tfjs";

type RunMessage = {
  type: "run";
  pixels: ArrayBuffer;
  width: number;
  height: number;
  scale: 2 | 4;
  modelPath: string;
};

let tf: typeof import("@tensorflow/tfjs") | null = null;
let model: GraphModel | null = null;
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
  model = await tf.loadGraphModel(path, { fromTFHub: false });
  modelScale = scale;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), hi);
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

    // Pad a small source so every patch is a full 64x64 (Real-ESRGAN weights
    // are trained on that size).
    const padW = Math.max(0, PATCH - w);
    const padH = Math.max(0, PATCH - h);
    let input: Tensor3D = t.tensor3d(new Uint8Array(msg.pixels), [h, w, 3]);
    if (padW || padH) {
      input = t.tidy(() => input.pad([[0, padH], [0, padW], [0, 0]])) as Tensor3D;
    }
    const paddedW = w + padW;
    const paddedH = h + padH;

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
        const px = clamp(cx - PAD, 0, paddedW - PATCH);
        const py = clamp(cy - PAD, 0, paddedH - PATCH);
        const pred = t.tidy(() => {
          const patch = t.slice(normed, [py, px, 0], [PATCH, PATCH, 3]).reshape([1, PATCH, PATCH, 3]);
          const res = model!.predict(patch) as Tensor4D;
          // Content pixels inside this patch, in output resolution.
          const crop = t.slice(
            res,
            [0, (PAD - (cy - py)) * s, (PAD - (cx - px)) * s, 0],
            [1, STRIDE * s, STRIDE * s, 3]
          );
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
