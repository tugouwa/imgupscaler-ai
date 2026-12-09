// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // Chrome
  skipToTool: "Skip to the tool",
  menuOpen: "Open menu",
  menuClose: "Close menu",

  // Tool: input
  toolLabel: "Upscale an image",
  chooseImage: "Choose an image",
  chooseAnother: "Choose a different image",
  dropHere: "Drop it here",
  dropOver: "Drop to load it",
  scaleLabel: "Enlarge it",
  scale2x: "2×",
  scale4x: "4×",
  start: "Enlarge",
  startWaiting: "Choose an image first",
  modelNote: "The model (~2 MB) loads once, the first time you enlarge. Your image never leaves the browser.",

  // Tool: progress
  stageModel: "Loading the upscaling model",
  stageImage: "Reading your image",
  stageUpscale: "Enlarging",
  progressLabel: "Progress",

  // Tool: result
  before: "Original",
  after: "Enlarged",
  resultCaption: "{scale} enlargement · {w}×{h}px → {nw}×{nh}px",
  download: "Download PNG",
  downloadCaption: "Full resolution, PNG, no watermark",
  startOver: "Enlarge another image",
  // BrowserUpscaler states (carried tool)
  dropTitle: "Drop a photo here, or choose one",
  dropHint: "JPG, PNG or WebP — the file never leaves your browser",
  chooseFile: "Choose file",
  replaceFile: "Choose a different image",
  startNotReady: "Choose an image to start",
  working: "Enlarging…",
  resultTitle: "Enlarged",
  reset: "Start over",
  errorInvalid: "That file isn't an image we can read. Use a JPG, PNG or WebP.",
  errorRuntime: "Something went wrong while enlarging. Try a different image.",
  dragOver: "Drop to load it",
  nothingBehind: "Your photo is enlarged on your own device — nothing is uploaded.",
  beforeAfterHint: "Drag the handle to compare the original with the enlargement.",

  // Tool: errors
  errorTooLarge: "This image is over {limit}. Trim it or pick a smaller one.",
  errorUnsupported: "That file is not an image we can read. Use a JPG, PNG or WebP.",
  errorModel: "The model could not load. Check your connection and try again.",
  errorUnknown: "Something went wrong while enlarging. Try a different image.",
  errorTooBigMemory: "This image is too large for your device's memory. Try a smaller one or the 2× setting.",

  // Sample
  sampleLabel: "Try it on a sample",
  sampleCaption: "Loads a sample photo straight into the tool.",

  // Paid lane (one line, contract's own numbers)
  cloudLane: "Need 8×, face enhancement or batches of 20? The cloud lane does it — sign in and it runs on credits.",
  cloudSignIn: "Sign in with Google",
  cloudUpscale: "Enlarge in the cloud (1 credit)",
  cloudWorking: "Working in the cloud…",
  cloudDone: "Cloud result ready",
  cloudErrorNotConnected: "The cloud lane is not connected yet. Your browser lane still works.",
  cloudErrorSignIn: "Sign in first — the cloud lane runs on credits for signed-in buyers.",
  cloudErrorQuota: "Your credits are used up for this period. Add more on the pricing page.",
  cloudErrorGeneric: "The cloud lane hit a problem. Try again, or use the browser lane.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
