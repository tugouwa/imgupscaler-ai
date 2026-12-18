// Words the site's own code writes for a visitor: states, error messages and
// their fixes, aria-labels, the header's and the footer's small words, and
// everything the upscale tool says while it works. This module imports
// nothing, so a client component that does import it ships only these
// strings, never lib/site-config.json.

export type UiStrings = typeof en;

const en = {
  // ── Chrome ──────────────────────────────────────────────────────────────
  skipLink: "Skip to content",
  menuOpen: "Menu",
  menuClose: "Close menu",
  navCta: "Upscale now",
  homeLead:
    "Drop in a small image and download a clean enlargement — processed on your device, never uploaded.",
  faqAsideTitle: "The privacy line is on the tool card, not in this FAQ,",
  faqAsideBody:
    "because it is the first thing a visitor decides: the free lane never sends your file anywhere.",

  // ── Contact form ────────────────────────────────────────────────────────
  contactIntro:
    "Tell us what broke, or what you need — the form below reaches the owner's inbox.",
  contactEmailLabel: "Your email",
  contactMessageLabel: "Message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactSent: "Your message was stored. We reply by email.",
  contactFailed: "Something went wrong storing your message — try again in a minute.",
  contactAlert: "Expect a reply within a few days; billing questions take priority.",

  // ── Upscale tool ────────────────────────────────────────────────────────
  toolLabel: "Upscale an image",
  dropHint: "or drop a JPG, PNG or WebP here",
  chooseFile: "Choose file",
  replaceFile: "Choose another file",
  scaleLabel: "Scale",
  scale2x: "2x",
  scale4x: "4x",
  startScale: "Upscale {s}x",
  startNotReady: "Add an image",
  working: "Upscaling…",
  progressLabel: "Progress",
  progressStage: "Enlarging blocks — {pct}%",
  chipModel: "Model loaded",
  chipBlocks: "Blocks enlarged",
  chipStitch: "Stitching output",
  privacyOnDevice: "Runs on your device — the file is never uploaded.",
  stageEmpty: "Your before / after comparison will appear here once you run an image.",
  resultAlt: "{name} enlarged {s}x",
  before: "Original",
  after: "Enlarged",
  downloadFormat: "Download {format} · {w} × {h}",
  reset: "Start over",
  moreOptions: "More options",
  outputFormat: "Output format",
  dragOver: "Drop the image here",
  errorInvalid: "That file is not an image file the browser can open. Try a JPG, PNG or WebP.",
  errorRuntime:
    "The enlargement could not finish — your browser ran out of memory. Try the 2x size or a smaller photo.",

  // ── Paid moments (the site's selling funnel) ────────────────────────────
  limitTitle: "Your free upscale this month is used up",
  limitFree: "Free",
  limitPaid: "Pro",
  limitWorkaround:
    "Your result from this session stays above, and the free count resets next month.",
  cloudTitle: "Want it in seconds, not minutes?",
  cloudBullet1: "Cloud GPU lane: the same image lands in seconds",
  cloudBullet2: "Batch up to 8 images at once",
  cloudBullet3: "100 credits a month — 1 credit = 1 upscaled image",
  cloudButton: "Get Pro — $1.99 for your first month",
  cloudTerms: "Then $9/mo. Cancel anytime.",
  batchTitle: "Dropping several images at once?",
  batchBullet1: "The batch lane upscales up to 8 images in one run",
  batchBullet2: "Runs on cloud GPUs — your own device stops being the limit",
  batchBullet3: "Comes with 100 credits a month",
  batchButton: "See the cloud plans",
  batchTerms: "Pro is $1.99 for your first month, then $9/mo.",
  offerNotNow: "Not now",

  // ── Pricing page ────────────────────────────────────────────────────────
  billingLabel: "Billing period",
  billingMonthly: "Monthly",
  billingYearly: "Yearly",
  billingYearSave: "Save up to 24%",
  planMostPopular: "Most popular",
  planFirstMonth: "first month",
  planPerMonth: "per month",
  planOnce: "once",
  planThen: "{price}/month after",
  planBilledYearly: "billed {price} yearly",
  planSaveCompared: "Save {amount} compared to monthly",
  planYearlyBody: "The same plan with one change: a single bill of {price} a year instead of {monthly} every month.",
  planNoSaving: "No difference compared to monthly",
  planFirstMonthSaving: "Saves {amount} on the first month",
  tableCheckedPrefix: "Prices and allowances checked",

  // ── Legal documents ─────────────────────────────────────────────────────
  onThisPage: "On this page",
  backToProduct: "Upscale an image",
};

export type UiLanguage = "en";

const dictionaries: Record<UiLanguage, UiStrings> = { en };

export function uiStringsFor(language?: string): UiStrings {
  return dictionaries[(language as UiLanguage) ?? "en"] ?? en;
}

/** Replaces {placeholders} in a string template with values. */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in values ? String(values[key]) : whole,
  );
}
