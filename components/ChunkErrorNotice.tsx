"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type NoticeState = "hidden" | "error" | "retrying";

type ChunkRetryWindow = Window & {
  __shipsiteChunkRetry?: () => Promise<boolean>;
};

// Chunk errors that strike after the visitor has interacted (so the recovery
// script must not reload and must keep their files, edits and results) surface
// here: one visible error at the top of the viewport and one in-place retry
// that re-requests the failed chunk without ever reloading the page. The
// inline recovery script in components/PageRenderer.tsx raises
// "shipsite:chunk-error" / "shipsite:chunk-recovered" on window.
export default function ChunkErrorNotice() {
  const [state, setState] = useState<NoticeState>("hidden");
  const retrying = useRef(false);

  useEffect(() => {
    const onError = () => {
      if (!retrying.current) setState("error");
    };
    const onRecovered = () => {
      retrying.current = false;
      setState("hidden");
    };
    window.addEventListener("shipsite:chunk-error", onError);
    window.addEventListener("shipsite:chunk-recovered", onRecovered);
    return () => {
      window.removeEventListener("shipsite:chunk-error", onError);
      window.removeEventListener("shipsite:chunk-recovered", onRecovered);
    };
  }, []);

  const retry = useCallback(() => {
    const w = window as ChunkRetryWindow;
    if (typeof w.__shipsiteChunkRetry !== "function") return;
    retrying.current = true;
    setState("retrying");
    w.__shipsiteChunkRetry()
      .then((recovered) => {
        retrying.current = false;
        setState(recovered ? "hidden" : "error");
      })
      .catch(() => {
        retrying.current = false;
        setState("error");
      });
  }, []);

  if (state === "hidden") return null;

  return (
    <div
      role="alert"
      data-shipsite-chunk-error="true"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        padding: "10px 16px",
        background: "var(--surface, #ffffff)",
        color: "var(--text, #17232e)",
        borderBottom: "2px solid var(--secondary, #8a3038)",
      }}
    >
      <p style={{ margin: 0, fontSize: "0.95rem", lineHeight: 1.4 }}>
        <strong>The page hit a loading error.</strong> Part of it may not respond. Your files, edits and results are
        kept here.
      </p>
      <button
        type="button"
        onClick={retry}
        disabled={state === "retrying"}
        style={{
          padding: "8px 18px",
          border: "none",
          borderRadius: "var(--radius-small, 10px)",
          background: "var(--accent, #0d6a86)",
          color: "var(--on-accent, #ffffff)",
          fontWeight: 600,
          cursor: state === "retrying" ? "wait" : "pointer",
        }}
      >
        {state === "retrying" ? "Retrying…" : "Retry"}
      </button>
    </div>
  );
}
