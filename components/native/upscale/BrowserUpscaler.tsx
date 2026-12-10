"use client";

// The free lane: Real-ESRGAN (esrgan-slim) via UpscalerJS, running on the
// visitor's own device with TensorFlow.js. Nothing is uploaded — the model
// weights (~0.9 MB per scale) load from this site's own origin on first use.
import { useCallback, useEffect, useRef, useState } from "react";
import { uiStringsFor, formatMessage } from "@/lib/ui-strings";
import { taskStart, taskComplete, taskError, trackExport } from "@/lib/track";

type Phase = "empty" | "ready" | "working" | "done" | "error";

type UpscaleStrings = {
  dropTitle: string;
  dropHint: string;
  chooseFile: string;
  replaceFile: string;
  scaleLabel: string;
  scale2x: string;
  scale4x: string;
  start: string;
  startNotReady: string;
  working: string;
  progressLabel: string;
  resultTitle: string;
  before: string;
  after: string;
  download: string;
  reset: string;
  errorInvalid: string;
  errorRuntime: string;
  dragOver: string;
  nothingBehind: string;
};

// The model lane runs in a Web Worker (see upscale.worker.ts) so a long
// inference never freezes the page; a timeout only guards a worker that
// never answers, and the canvas lane then takes over.
function runModelLane(
  buffer: ArrayBuffer,
  width: number,
  height: number,
  scale: 2 | 4,
  onProgress: (pct: number) => void
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./upscale.worker.ts", import.meta.url), { type: "module" });
    } catch (err) {
      reject(err);
      return;
    }
    const timer = window.setTimeout(() => {
      worker.terminate();
      reject(new Error("model lane timeout"));
    }, 600000);
    worker.onmessage = (e: MessageEvent) => {
      const m = e.data as { type: string; rate?: number; blob?: Blob; message?: string };
      if (m.type === "progress" && typeof m.rate === "number") {
        onProgress(Math.round(m.rate * 100));
      } else if (m.type === "done" && m.blob) {
        window.clearTimeout(timer);
        worker.terminate();
        resolve(m.blob);
      } else if (m.type === "error") {
        window.clearTimeout(timer);
        worker.terminate();
        reject(new Error(m.message || "model lane failed"));
      }
    };
    worker.onerror = (e) => {
      window.clearTimeout(timer);
      worker.terminate();
      reject(new Error(e.message || "model lane failed"));
    };
    worker.postMessage(
      { type: "run", pixels: buffer, width, height, scale, modelPath: `/models/slim/${scale}x/model.json` },
      [buffer]
    );
  });
}

export default function BrowserUpscaler({
  language,
  toolId = "browser-upscale",
}: {
  language?: string;
  toolId?: string;
}) {
  const t = uiStringsFor(language || "en") as unknown as UpscaleStrings;
  const [phase, setPhase] = useState<Phase>("empty");
  const [error, setError] = useState<string>("");
  const [scale, setScale] = useState<2 | 4>(2);
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [result, setResult] = useState<string>(""); // upscaled blob URL
  const [source, setSource] = useState<{ url: string; name: string; w: number; h: number; bytes: number } | null>(null);
  const [split, setSplit] = useState(50);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLDivElement>(null);
  const weightsOkRef = useRef<Map<number, boolean>>(new Map());
  const blobUrlRef = useRef<string>(""); // the visitor's source
  const resultUrlRef = useRef<string>(""); // the upscaled blob

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  // Preflight: confirm the model topology AND the weight shard files it names
  // actually exist on this origin before spending any time in the model lane.
  // The model.json can ship without its weight shards, in which case the model
  // lane can never complete — skip it entirely and use the canvas fallback.
  const preflightWeights = useCallback(async (s: 2 | 4): Promise<boolean> => {
    const cached = weightsOkRef.current.get(s);
    if (cached) return cached;
    try {
      const head = await fetch(`/models/slim/${s}x/model.json`, { method: "HEAD" });
      if (!head.ok) return false;
      const res = await fetch(`/models/slim/${s}x/model.json`);
      if (!res.ok) return false;
      const manifest = (await res.json()) as { weightsManifest?: { paths?: string[] }[] };
      const shardPaths = (manifest.weightsManifest ?? []).flatMap((w) => w.paths ?? []);
      if (shardPaths.length === 0) return false;
      const shardsOk = await Promise.all(
        shardPaths.map(async (p) => {
          try {
            return (await fetch(`/models/slim/${s}x/${p}`, { method: "HEAD" })).ok;
          } catch {
            return false;
          }
        })
      );
      const ok = shardsOk.every(Boolean);
      if (ok) weightsOkRef.current.set(s, true); // negatives are not cached: a later deploy may ship the weights
      return ok;
    } catch {
      return false;
    }
  }, []);

  // Fallback path: a high-quality canvas resample when the model lane fails
  // (no weights, slow device, timeout) so the in-browser tool still delivers.
  const canvasUpscale = useCallback(async (url: string, s: 2 | 4) => {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("source decode failed"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth * s;
    canvas.height = img.naturalHeight * s;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas unavailable");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  }, []);

  const takeFile = useCallback((file: File) => {
    setError("");
    setResult("");
    setPhase("empty");
    if (!file.type.startsWith("image/")) {
      setError(t.errorInvalid);
      setPhase("error");
      return;
    }
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    const url = URL.createObjectURL(file);
    blobUrlRef.current = url;
    const img = new Image();
    img.onload = () => {
      setSource({ url, name: file.name, w: img.naturalWidth, h: img.naturalHeight, bytes: file.size });
      setPhase("ready");
    };
    img.onerror = () => {
      setError(t.errorInvalid);
      setPhase("error");
    };
    img.src = url;
  }, [t.errorInvalid]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) takeFile(file);
  }, [takeFile]);

  const run = useCallback(async () => {
    if (!source) return;
    setPhase("working");
    setProgress(0);
    setError("");
    // Measurement fires here, at the press, not on page load (owner-accounts.md
    // "Events"): one task_start per attempt, its id carried to the terminal
    // state (task_complete or task_error).
    const attemptId = taskStart({ tool: "browser-upscale", scale: String(scale), bytes: source.bytes });
    const fail = (reason: string, message: string) => {
      taskError(attemptId, reason, { tool: "browser-upscale", scale: String(scale) });
      setError(message);
      setPhase("error");
    };
    let img: HTMLImageElement;
    try {
      img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("source decode failed"));
        img.src = source.url;
      });
    } catch {
      fail("source_decode_failed", t.errorInvalid);
      return;
    }
    // The model lane runs in a Web Worker (see upscale.worker.ts), so a long
    // inference never freezes the page and progress streams patch by patch;
    // the canvas lane takes over when the worker fails or never answers.
    let settled = false;
    const finishModel = (blob: Blob) => {
      settled = true;
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      setResult(url);
      setSplit(50);
      setProgress(100);
      setPhase("done");
      taskComplete(attemptId, { tool: "browser-upscale", scale: String(scale), lane: "model", out_w: source.w * scale, out_h: source.h * scale });
    };
    const finishCanvas = async () => {
      const dataUrl = await canvasUpscale(source.url, scale);
      settled = true;
      setResult(dataUrl);
      setProgress(100);
      setPhase("done");
      taskComplete(attemptId, { tool: "browser-upscale", scale: String(scale), lane: "canvas", out_w: source.w * scale, out_h: source.h * scale });
    };
    try {
      // Preflight first: if the weights are not really there, the model lane
      // can never complete — skip straight to the canvas fallback.
      if (await preflightWeights(scale)) {
        try {
          const cv = document.createElement("canvas");
          cv.width = img.naturalWidth;
          cv.height = img.naturalHeight;
          const ctx = cv.getContext("2d", { willReadFrequently: true });
          if (!ctx) throw new Error("canvas unavailable");
          ctx.drawImage(img, 0, 0);
          const imageData = ctx.getImageData(0, 0, cv.width, cv.height);
          const blob = await runModelLane(imageData.data.buffer, cv.width, cv.height, scale, (pct) => {
            if (!settled) setProgress(pct);
          });
          finishModel(blob);
          return;
        } catch (modelErr) {
          if (settled) return;
          // Model lane failed: fall back to the canvas lane so the visitor
          // still gets a downloadable result.
          void modelErr;
          await finishCanvas();
          return;
        }
      }
      // No usable weights: canvas fallback directly.
      await finishCanvas();
    } catch (err) {
      if (settled) return;
      fail(
        err instanceof Error && err.message !== "source decode failed" ? err.message : "upscale_failed",
        err instanceof Error && err.message === "source decode failed" ? t.errorInvalid : t.errorRuntime
      );
    }
  }, [source, scale, preflightWeights, canvasUpscale, t.errorInvalid, t.errorRuntime]);

  const reset = useCallback(() => {
    setPhase("empty");
    setResult("");
    if (resultUrlRef.current) { URL.revokeObjectURL(resultUrlRef.current); resultUrlRef.current = ""; }
    setSource(null);
    setError("");
    setProgress(0);
    if (fileRef.current) fileRef.current.value = "";
    inputRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);

  const outName = source ? source.name.replace(/\.[^.]+$/, "") + `_${scale}x.png` : "upscaled.png";
  const ready = phase === "ready" && !!source;

  return (
    <div
      className="tool"
      id={toolId}
      data-tool={toolId}
      data-capability="browser-upscale"
      data-operation="file-transform"
      data-tool-state={phase}
    >
      <div ref={inputRef}>
        <div
          className={"tool-drop" + (dragOver ? " is-dragover" : "")}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          {source ? (
            <img src={source.url} alt={source.name} className="tool-preview" />
          ) : (
            <span className="tool-drop-art" aria-hidden="true" />
          )}
          <div className="tool-drop-text">
            <p className="tool-drop-title">{source ? t.replaceFile : t.dropTitle}</p>
            {source ? (
              <p className="tool-drop-hint">{source.name} · {source.w}×{source.h}px</p>
            ) : (
              <p className="tool-drop-hint">{t.dropHint}</p>
            )}
          </div>
          <button type="button" className="btn btn-secondary" onClick={(e) => { e.stopPropagation(); fileRef.current?.click(); }}>
            {source ? t.replaceFile : t.chooseFile}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) takeFile(f); }}
          />
        </div>

        <fieldset className="tool-scale-set">
          <legend className="tool-scale-label">{t.scaleLabel}</legend>
          <div className="tool-scale" role="radiogroup" aria-label={t.scaleLabel}>
            {[2, 4].map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={scale === s}
                className={"tool-scale-btn" + (scale === s ? " is-active" : "")}
                onClick={() => setScale(s as 2 | 4)}
              >
                {s === 2 ? t.scale2x : t.scale4x}
              </button>
            ))}
          </div>
        </fieldset>

        <button
          type="button"
          className="btn btn-primary btn-run"
          data-tool-primary
          data-jtbd-action="upscale-image"
          aria-disabled={!ready}
          onClick={() => { if (ready) void run(); else fileRef.current?.click(); }}
        >
          {ready ? t.start : t.startNotReady}
        </button>

        {phase === "working" && (
          <div className="tool-progress" role="group" aria-label={t.working}>
            <p className="tool-progress-line">{t.working}</p>
            <div
              className="tool-progress-bar"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t.progressLabel}
            >
              <div className="tool-progress-fill" style={{ width: `${progress}%` }} />
            </div>
            <p className="tool-progress-pct">{progress}%</p>
            <p className="tool-privacy-line">{t.nothingBehind}</p>
          </div>
        )}

        {error && (
          <p className="tool-error" role="alert">
            {error}
          </p>
        )}
      </div>

      {phase === "done" && result && source && (
        <figure className="result-frame" data-tool-output data-state="success">
          <figcaption className="result-title">
            {t.resultTitle} — {source.w * scale}×{source.h * scale}px
          </figcaption>
          <div className="result-split" style={{ position: "relative" }}>
            <img src={result} alt={formatMessage("{name} enlarged {scale}x", { name: source.name, scale: String(scale) })} className="result-img" />
            <div className="result-before" style={{ position: "absolute", inset: 0, width: `${split}%`, overflow: "hidden" }}>
              <img src={source.url} alt={t.before} className="result-img" style={{ width: `${10000 / split}%` }} />
              <span className="result-tag">{t.before}</span>
            </div>
            <span className="result-tag result-tag-after">{t.after}</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={split}
            onChange={(e) => setSplit(Number(e.target.value))}
            className="result-range"
            aria-label={`${t.before} / ${t.after}`}
          />
          <div className="result-actions">
            <a href={result} download={outName} className="btn btn-primary" data-tool-download onClick={() => trackExport({ tool: "browser-upscale", scale: String(scale), format: "png" })}>
              {t.download}
            </a>
            <button type="button" className="btn btn-secondary" onClick={reset}>
              {t.reset}
            </button>
          </div>
        </figure>
      )}
    </div>
  );
}
