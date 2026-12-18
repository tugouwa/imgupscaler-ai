"use client";

// The site's one event helper (owner-accounts.md, "Events"): every measurement
// the site reports goes through it, at the moment the thing it names happens —
// never on page load. Aggregate privacy ("runtimePrivacy: aggregate"): no
// visitor id, no browser storage, so `sid` is always "".
import { siteConfig } from "@/lib/site-config";

type AnalyticsTags = {
  ga4?: string;
  gtm?: string;
  plausible?: string;
  clarity?: string;
};

type EventProps = Record<string, string | number | boolean>;

declare global {
  interface Window {
    __shipsiteEvents?: { name: string; path: string; at: string }[];
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    plausible?: (event: string, options?: { props?: Record<string, string | number | boolean> }) => void;
    // Microsoft Clarity's loader stub carries a queue of pre-load calls.
    clarity?: ((action: string, ...args: unknown[]) => void) & { q?: unknown[] };
  }
}

// The vendor tags the page loads (from lib/site-config.json's analyticsTags,
// written from the owner's settings; absent here until one is connected).
export const analyticsTags: AnalyticsTags =
  ((siteConfig as unknown as { analyticsTags?: AnalyticsTags }).analyticsTags ?? {});

const isProduction = process.env.NEXT_PUBLIC_BUILD_ENV === "production";

// trial_task is written only by the Worker, at the cloud job's final
// settlement (backend/api.mjs → backend/trial-task.mjs): a page-reported
// completion is never server evidence, so the browser never sends it.
const workerOnly = new Set(["checkout_started", "checkout_completed", "purchase", "refund", "trial_task"]);
const knownEvents = new Set(["page_view", "cta_click", "tool_job", "task_start", "task_complete", "task_error", "export", "checkout", "checkout_started", "checkout_completed", "purchase"]);

let lastPath = "";
let attemptSeq = 0;

function currentPath(): string {
  return window.location.pathname || "/";
}

function vendorForward(name: string, props: EventProps): void {
  // The events go to every analytics platform the page loads (production only;
  // preview keeps its measurement in the site's own Worker alone).
  if (!isProduction) return;
  try {
    window.gtag?.("event", name, props);
  } catch {}
  try {
    window.plausible?.(name, { props });
  } catch {}
  try {
    window.clarity?.("event", name);
    window.clarity?.("set", "funnel_step", name);
  } catch {}
}

// Delivery of the site's own events. A queued sendBeacon proves nothing (it
// can be silently dropped, e.g. across a deploy window), and a fetch whose
// status is never checked loses transient failures for good — so delivery
// here is: keepalive fetch first with its status checked, sendBeacon as the
// fallback, and an in-memory retry with backoff for transient failures.
// Aggregate privacy forbids browser storage for measurement, so the retry
// queue lives in memory only; the pagehide / hidden flush below is the last
// chance for anything unsent when the page goes away.
const EVENT_URL = "/api/_site/events";
// The first try plus three backoff retries (about 1s, 2s, 4s).
const MAX_TRIES = 4;

type PendingEvent = { body: string; tries: number };

const pendingEvents: PendingEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushInFlight = false;
let unloadFlushRegistered = false;

function beacon(body: string): boolean {
  try {
    return Boolean(navigator.sendBeacon?.(EVENT_URL, new Blob([body], { type: "application/json" })));
  } catch {
    return false;
  }
}

function flushPending(): void {
  if (typeof window === "undefined" || flushInFlight || flushTimer !== null || !pendingEvents.length) return;
  flushInFlight = true;
  const item = pendingEvents[0];
  void fetch(EVENT_URL, {
    method: "POST",
    body: item.body,
    keepalive: true,
    headers: { "Content-Type": "application/json" },
  })
    .then((res) => {
      const delivered = res.ok;
      // A 4xx (except 408/429) is the endpoint refusing this event: retrying
      // cannot help. A network error or 5xx is transient: retry with backoff.
      const refused = !delivered && res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429;
      if (delivered || refused || item.tries + 1 >= MAX_TRIES) {
        pendingEvents.shift();
      } else {
        item.tries += 1;
      }
      void res.body?.cancel();
    })
    .catch(() => {
      item.tries += 1;
      if (item.tries >= MAX_TRIES) {
        const idx = pendingEvents.indexOf(item);
        if (idx !== -1) pendingEvents.splice(idx, 1);
      }
    })
    .finally(() => {
      flushInFlight = false;
      if (!pendingEvents.length) return;
      const backoffMs = Math.min(1000 * 2 ** Math.max(item.tries - 1, 0), 4000);
      flushTimer = setTimeout(() => {
        flushTimer = null;
        flushPending();
      }, backoffMs);
    });
}

function flushOnHide(): void {
  if (typeof document !== "undefined" && document.visibilityState === "visible" && !pendingEvents.length) return;
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  // Last chance for everything unsent: a queued beacon is the best the page
  // can promise here. Anything mid-fetch carries keepalive and may still land.
  while (pendingEvents.length) {
    const item = pendingEvents.shift()!;
    beacon(item.body);
  }
}

function registerHideFlush(): void {
  if (unloadFlushRegistered || typeof window === "undefined") return;
  unloadFlushRegistered = true;
  window.addEventListener("pagehide", flushOnHide);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushOnHide();
  });
}

function send(name: string, props: EventProps): void {
  if (typeof window === "undefined" || workerOnly.has(name)) return;
  const path = currentPath();
  const at = new Date().toISOString();
  (window.__shipsiteEvents ??= []).push({ name, path, at });
  vendorForward(name, props);
  if (!knownEvents.has(name)) return;
  if (!workerOnly.has(name)) {
    const body = JSON.stringify({ name, path, props, sid: "" });
    pendingEvents.push({ body, tries: 0 });
    registerHideFlush();
    flushPending();
  }
}

/** One measurement, at the moment it happens: never on page load. */
export function track(name: string, props: EventProps = {}): void {
  send(name, props);
}

/** A visit (one per rendered path — a client-side navigation to a new path is one too). */
export function pageView(): void {
  if (typeof window === "undefined") return;
  const path = currentPath();
  if (path === lastPath) return;
  lastPath = path;
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const isReload = nav?.type === "reload";
  let referrer = "";
  try {
    referrer = document.referrer ? new URL(document.referrer).host : "";
  } catch {}
  const sameSite = Boolean(referrer) && referrer === window.location.host;
  let utmSource = "";
  try {
    utmSource = new URLSearchParams(window.location.search).get("utm_source") ?? "";
  } catch {}
  const props: EventProps = {
    entrance: (!referrer && !isReload) || (Boolean(referrer) && !sameSite) ? true : false,
  };
  if (referrer && !sameSite) props.referrer = referrer;
  if (utmSource) props.utm_source = utmSource;
  send("page_view", props);
}

/**
 * A task starts (the visitor starts the job the tool exists for). attempt_seq
 * marks a retry: the same job run again on the same visit is attempt 2, 3, ….
 */
export function taskStart(props: EventProps = {}): string {
  attemptSeq += 1;
  const attemptId = Math.random().toString(16).slice(2, 10) + "-" + attemptSeq;
  send("task_start", { ...props, attempt_id: attemptId, attempt_seq: attemptSeq, retry: attemptSeq > 1 });
  return attemptId;
}

/** The task's result is there (complete, or task_error with its reason). */
export function taskComplete(attemptId: string, props: EventProps = {}): void {
  send("task_complete", { ...props, attempt_id: attemptId });
}

export function taskError(attemptId: string, reason: string, props: EventProps = {}): void {
  send("task_error", { ...props, attempt_id: attemptId, reason: String(reason).slice(0, 120) });
}

/** A key action (cta_click, tool_job, export): the tool calls it when it happens. */
export function trackExport(props: EventProps = {}): void {
  send("export", props);
}

export function ctaClick(label: string, props: EventProps = {}): void {
  send("cta_click", { ...props, label: String(label).slice(0, 80) });
}
