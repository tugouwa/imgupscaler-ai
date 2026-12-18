"use client";

// The tool: enlarges the visitor's image 2x or 4x entirely on their device.
// The Real-ESRGAN weights (about 0.9 MB per scale) load from this same origin
// into a Web Worker (see upscale.worker.ts), so a long inference never freezes
// the page; a canvas lane takes over when the model lane cannot run here.
// Nothing is uploaded — the free lane never sends a byte to the server.

import { useCallback, useEffect, useRef, useState } from "react";
import { formatMessage, uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import { taskStart, taskComplete, taskError, trackExport } from "@/lib/track";
import { LimitCard, OfferCard, type PaywallOffer } from "@/components/Paywall";

type Phase = "empty" | "working" | "done" | "error";
type Source = { url: string; name: string; w: number; h: number; bytes: number };
type Stage = "model" | "blocks" | "stitch";
type OutFormat = "png" | "jpg";

// The free allowance is one 2x/4x upscale a month, counted in this browser
// (localStorage). It is a paywall trigger, never a block: the free path always
// finishes and downloads. Clearing the browser's storage resets the count —
// a boundary the pricing page states plainly.
const FREE_PER_MONTH = 1;
const QUOTA_KEY = "iu_free_upscale_month";

function monthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function quotaUsed(): boolean {
  try {
    const raw = window.localStorage.getItem(QUOTA_KEY);
    if (!raw) return false;
    const q = JSON.parse(raw) as { month: string };
    return q.month === monthKey();
  } catch {
    return false;
  }
}

function markQuotaUsed(): void {
  try {
    window.localStorage.setItem(QUOTA_KEY, JSON.stringify({ month: monthKey(), used: 1 }));
  } catch {
    // Private-mode storage: the count then lives for this session only.
  }
}

// The model lane runs in a Web Worker (see upscale.worker.ts) so a long
// inference never freezes the page; a timeout only guards a worker that
// never answers, and the canvas lane then takes over.
function runModelLane(
  buffer: ArrayBuffer,
  width: number,
  height: number,
  scale: 2 | 4,
  onProgress: (pct: number) => void,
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
      [buffer],
    );
  });
}

// The fallback lane: plain canvas resampling. It cannot reconstruct detail
// like the model, but it always produces a real, downloadable enlargement
// where the model lane cannot run.
async function canvasUpscale(url: string, scale: 2 | 4): Promise<string> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("source decode failed"));
    img.src = url;
  });
  const out = document.createElement("canvas");
  out.width = img.naturalWidth * scale;
  out.height = img.naturalHeight * scale;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}

// JPG download: re-encode the upscaled PNG as JPEG on demand.
async function toJpegUrl(url: string): Promise<string> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("decode failed"));
    img.src = url;
  });
  const cv = document.createElement("canvas");
  cv.width = img.naturalWidth;
  cv.height = img.naturalHeight;
  const ctx = cv.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.drawImage(img, 0, 0);
  return cv.toDataURL("image/jpeg", 0.92);
}

export default function BrowserUpscaler({
  strings,
  language,
  toolId = "browser-upscale",
}: {
  strings?: UiStrings;
  language?: string;
  toolId?: string;
}) {
  const t = strings ?? uiStringsFor(language || "en");
  const [phase, setPhase] = useState<Phase>("empty");
  const [source, setSource] = useState<Source | null>(null);
  const [scale, setScale] = useState<2 | 4>(2);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<Stage>("model");
  const [dragOver, setDragOver] = useState(false);
  const [result, setResult] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [outFormat, setOutFormat] = useState<OutFormat>("png");
  const [split, setSplit] = useState(50);
  const [error, setError] = useState("");
  const [showLimit, setShowLimit] = useState(false);
  const [showBatch, setShowBatch] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const blobUrlRef = useRef<string>("");
  const resultUrlRef = useRef<string>("");
  const weightsOkRef = useRef<Map<number, boolean>>(new Map());

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  // The recipe styles the tool's states against <html data-state>; the
  // component also renders each state's content conditionally, so both agree.
  useEffect(() => {
    document.documentElement.setAttribute("data-state", phase);
    return () => {
      document.documentElement.removeAttribute("data-state");
    };
  }, [phase]);

  // Preflight: confirm the model topology AND the weight shard files it names
  // actually exist on this origin before spending any time in the model lane.
  const preflightWeights = useCallback(async (s: 2 | 4): Promise<boolean> => {
    const cached = weightsOkRef.current.get(s);
    if (cached) return cached;
    try {
      const res = await fetch(`/models/slim/${s}x/model.json`);
      if (!res.ok) return false;
      const manifest = (await res.json()) as { weightSpecs?: { paths?: string[] }[] };
      const paths = (manifest.weightSpecs ?? []).flatMap((spec) => spec.paths ?? []);
      for (const p of paths) {
        const shard = await fetch(`/models/slim/${s}x/${p}`, { method: "HEAD" });
        if (!shard.ok) return false;
      }
      weightsOkRef.current.set(s, true);
      return true;
    } catch {
      return false;
    }
  }, []);

  const takeFiles = useCallback(
    (files: FileList) => {
      if (files.length > 1) setShowBatch(true);
      const file = files[0];
      if (!file) return;
      // Any file is accepted so the primary action stays pressable (P17: the
      // main button is never greyed out); a file the browser cannot decode as
      // an image refuses on run with the same "not an image" message.
      const url = URL.createObjectURL(file);
      const probe = new Image();
      const accept = (w: number, h: number) => {
        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = url;
        setSource({ url, name: file.name, w, h, bytes: file.size });
        setResult("");
        setSplit(50);
        setPhase("empty");
        setError("");
      };
      probe.onload = () => accept(probe.naturalWidth, probe.naturalHeight);
      probe.onerror = () => {
        accept(0, 0);
        setError(t.errorInvalid);
        setPhase("error");
      };
      probe.src = url;
      if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) {
        // Most non-images fail the decode probe above; types like SVG decode
        // but are not a supported source, so refuse before the wait too.
        probe.onerror(new Event("error"));
      }
    },
    [t.errorInvalid],
  );

  // The run: one attempt, its id carried to the terminal state (done or
  // error). The job itself always runs — the free allowance never blocks it.
  const run = useCallback(() => {
    if (!source || phase === "working") return;
    if (quotaUsed()) setShowLimit(true);
    const attemptId = taskStart({ tool: toolId, scale: String(scale), bytes: source.bytes });
    setPhase("working");
    setProgress(0);
    setStage("model");
    setError("");
    const fail = (reason: string, message: string) => {
      taskError(attemptId, reason, { tool: toolId, scale: String(scale) });
      setError(message);
      setPhase("error");
    };
    const finishBlob = (blob: Blob, lane: "model" | "canvas") => {
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      setResult(url);
      setDownloadUrl(url);
      setOutFormat("png");
      setProgress(100);
      setStage("stitch");
      setPhase("done");
      taskComplete(attemptId, {
        tool: toolId,
        scale: String(scale),
        lane,
        out_w: source.w * scale,
        out_h: source.h * scale,
      });
      if (!quotaUsed()) markQuotaUsed();
      setShowLimit(false);
      setShowBatch(false);
    };
    void (async () => {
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
      let settled = false;
      try {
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
              if (!settled) {
                setProgress(pct);
                setStage("blocks");
              }
            });
            finishBlob(blob, "model");
            return;
          } catch (modelErr) {
            if (settled) return;
            void modelErr;
            // The model lane failed on this device — the canvas lane still
            // gives a downloadable enlargement.
            const dataUrl = await canvasUpscale(source.url, scale);
            settled = true;
            setProgress(100);
            finishBlob(new Blob([]), "canvas");
            setResult(dataUrl);
            setDownloadUrl(dataUrl);
            return;
          }
        }
        // No usable weights on this origin: the canvas lane runs directly.
        const dataUrl = await canvasUpscale(source.url, scale);
        settled = true;
        setProgress(100);
        finishBlob(new Blob([]), "canvas");
        setResult(dataUrl);
        setDownloadUrl(dataUrl);
      } catch (err) {
        if (settled) return;
        fail(
          "upscale_failed",
          err instanceof Error && err.message === "source decode failed" ? t.errorInvalid : t.errorRuntime,
        );
      }
    })();
  }, [source, phase, scale, preflightWeights, t.errorInvalid, t.errorRuntime, toolId]);

  const reset = useCallback(() => {
    setPhase("empty");
    setResult("");
    setDownloadUrl("");
    setSource(null);
    setError("");
    setProgress(0);
    setStage("model");
    setSplit(50);
    setShowBatch(false);
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = "";
    }
    if (fileRef.current) fileRef.current.value = "";
  }, []);

  // JPG download re-encodes on demand; PNG uses the model's own output.
  useEffect(() => {
    if (!result || outFormat === "png") {
      setDownloadUrl(result);
      return;
    }
    let dead = false;
    void (async () => {
      try {
        const url = await toJpegUrl(result);
        if (!dead) setDownloadUrl(url);
      } catch {
        if (!dead) setDownloadUrl(result);
      }
    })();
    return () => {
      dead = true;
    };
  }, [result, outFormat]);

  // The pricing contract's entry offer: Pro's first month at $1.99, then
  // $9/mo — the lowest-friction paid way in, straight to its checkout.
  const offer: PaywallOffer = {
    id: "pro-intro",
    tierId: "pro",
    button: t.cloudButton,
    terms: t.cloudTerms,
    href: "/api/pay/checkout?plan=pro",
  };
  const fmtUpscales = (v: number) => (v === 1 ? "1 upscale" : `${v} upscales`);
  const outW = source ? source.w * scale : 0;
  const outH = source ? source.h * scale : 0;
  const outName = source
    ? `${source.name.replace(/\.[^.]+$/, "")}_${scale}x.${outFormat}`
    : `upscaled_${scale}x.${outFormat}`;
  const ready = !!source && phase !== "working";

  return (
    <div
      className="ss-tool"
      role="group"
      aria-label={t.toolLabel}
      id={toolId}
      data-tool={toolId}
      data-capability="browser-upscale"
      data-operation="file-transform"
      data-tool-state={phase}
      data-state={phase === "empty" ? "idle" : phase === "done" ? "success" : phase}
    >
      <div className="ss-tool-part">
        <label
          className={"ss-drop" + (dragOver ? " dragover" : "")}
          htmlFor={`${toolId}-file`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.files.length) takeFiles(e.dataTransfer.files);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 16V4m0 0L7 9m5-5 5 5M4 20h16" />
          </svg>
          <button className="ss-secondary" type="button">
            {source ? t.replaceFile : t.chooseFile}
          </button>
          <span className="ss-file-name">
            {source ? `${source.name} · ${source.w}×${source.h}px` : t.dropHint}
          </span>
          <input
            ref={fileRef}
            id={`${toolId}-file`}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            data-tool-input="source"
            onChange={(e) => {
              if (e.target.files?.length) takeFiles(e.target.files);
            }}
          />
        </label>
        {showBatch && phase === "empty" ? (
          <OfferCard
            moment="export"
            offer={offer}
            title={t.batchTitle}
            bullets={[t.batchBullet1, t.batchBullet2, t.batchBullet3]}
            trust="cloud"
          />
        ) : null}
        <p className="ss-scale-label">{t.scaleLabel}</p>
        <div className="ss-scale-pair" role="radiogroup" aria-label={t.scaleLabel}>
          {[2, 4].map((s) => (
            <label
              key={s}
              className={"ss-scale-option" + (scale === s ? " is-selected" : "")}
            >
              <input
                type="radio"
                name={`${toolId}-scale`}
                value={`${s}x`}
                checked={scale === s}
                onChange={() => setScale(s as 2 | 4)}
                data-tool-input="scale"
                data-tool-input-value={`${s}x`}
              />
              {s === 2 ? t.scale2x : t.scale4x}
            </label>
          ))}
        </div>
        <button
          type="button"
          className="ss-primary ss-run"
          data-tool-primary
          data-jtbd-action="upscale"
          aria-disabled={!ready}
          onClick={() => {
            if (ready) run();
            else fileRef.current?.click();
          }}
        >
          {phase === "working"
            ? t.working
            : ready
              ? formatMessage(t.startScale, { s: String(scale) })
              : t.startNotReady}
        </button>
        <p className="ss-privacy-line">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="5" y="11" width="14" height="9" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          <span>{t.privacyOnDevice}</span>
        </p>
        {showLimit && quotaUsed() && (phase === "working" || phase === "error") ? (
          <LimitCard
            offer={offer}
            title={t.limitTitle}
            limit={{ free: FREE_PER_MONTH, paid: 100, unit: "upscale" }}
            freeLabel={t.limitFree}
            paidLabel={t.limitPaid}
            workaround={t.limitWorkaround}
            formatValue={fmtUpscales}
            trust="cloud"
          />
        ) : null}
      </div>

      <div className="ss-tool-part">
        <div className="ss-stage" aria-live="polite">
          {phase === "empty" && !error ? <p className="ss-stage-empty">{t.stageEmpty}</p> : null}
          {phase === "working" ? (
            <div className="ss-progress">
              <div
                className="ss-progress-bar"
                role="progressbar"
                aria-valuenow={Math.round(progress)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={t.progressLabel}
              >
                <div className="ss-progress-fill" style={{ width: `${Math.max(progress, 2)}%` }} />
              </div>
              <p className="ss-progress-label" aria-live="polite">
                {formatMessage(t.progressStage, { pct: Math.round(progress) })}
              </p>
              <div className="ss-progress-stages">
                <span className={"stage-chip" + (stage !== "model" ? " done" : "")}>{t.chipModel}</span>
                <span
                  className={
                    "stage-chip" + (stage === "stitch" ? " done" : stage === "blocks" ? " current" : "")
                  }
                >
                  {t.chipBlocks}
                </span>
                <span className={"stage-chip" + (stage === "stitch" ? " current" : "")}>{t.chipStitch}</span>
              </div>
            </div>
          ) : null}
          {phase === "error" ? (
            <p className="ss-error" role="alert">
              {error}
            </p>
          ) : null}
          {phase === "done" && source && result ? (
            <div className="ss-stage-media">
              <figure className="ss-compare" data-tool-output data-state="success">
                <img
                  src={result}
                  alt={formatMessage(t.resultAlt, { name: source.name, s: String(scale) })}
                  className="ss-compare-img"
                />
                <div className="ss-compare-before" style={{ width: `${split}%` }}>
                  <img src={source.url} alt="" style={{ width: `${10000 / split}%` }} />
                </div>
                <span className="ss-slider-line" style={{ left: `${split}%` }} aria-hidden="true" />
                <span className="ss-slider-thumb" style={{ left: `${split}%` }} aria-hidden="true" />
                <div className="ss-stage-chips" aria-hidden="true">
                  <span className="stage-chip">{t.before}</span>
                  <span className="stage-chip done">{scale === 2 ? t.scale2x : t.scale4x}</span>
                </div>
                <figcaption>
                  <input
                    type="range"
                    className="ss-range"
                    min={0}
                    max={100}
                    value={split}
                    onChange={(e) => setSplit(Number(e.target.value))}
                    aria-label={`${t.before} / ${t.after}`}
                    aria-valuetext={`${split}%`}
                  />
                </figcaption>
              </figure>
            </div>
          ) : null}
        </div>
        {phase === "done" && source && result ? (
          <>
            <div className="ss-stage-download-row">
              <a
                className="ss-primary ss-stage-download"
                href={downloadUrl || result}
                download={outName}
                data-tool-download
                data-download="png"
                onClick={() =>
                  trackExport({ tool: toolId, scale: String(scale), format: outFormat })
                }
              >
                {formatMessage(t.downloadFormat, {
                  format: outFormat.toUpperCase(),
                  w: String(outW),
                  h: String(outH),
                })}
              </a>
              <button type="button" className="ss-secondary ss-reset" onClick={reset}>
                {t.reset}
              </button>
            </div>
            <OfferCard
              moment="result"
              offer={offer}
              title={t.cloudTitle}
              bullets={[t.cloudBullet1, t.cloudBullet2, t.cloudBullet3]}
              trust="cloud"
            />
          </>
        ) : null}
      </div>

      <details className="ss-tool-more">
        <summary>{t.moreOptions}</summary>
        <div className="ss-tool-more-body">
          <label htmlFor={`${toolId}-format`}>{t.outputFormat}</label>
          <span className="ss-select-wrap">
            <select
              id={`${toolId}-format`}
              value={outFormat}
              onChange={(e) => setOutFormat(e.target.value as OutFormat)}
            >
              <option value="png">PNG</option>
              <option value="jpg">JPG</option>
            </select>
            <svg className="ss-select-chevron" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </span>
        </div>
      </details>
    </div>
  );
}
