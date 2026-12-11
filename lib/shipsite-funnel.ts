// The selling funnel's marks, read on the page (the kit's lib/shipsite-funnel): a card carrying
// data-shipsite-paywall reports paywall_shown when it enters the visitor's view, a price carrying
// data-shipsite-price reports price_view, and a press of anything carrying data-shipsite-cta reports
// cta_click. Props come from the element's own marks (moment, offer, variant, product, price) — once per
// element per page load; the reporter SiteEvents passes dedupes near-simultaneous repeats.
type Props = Record<string, string | number | boolean>;
type Reporter = (name: string, props: Props) => void;

export function installShipsiteFunnel(report: Reporter): void {
  if (typeof window === "undefined" || typeof IntersectionObserver !== "function") return;
  const w = window as any;
  if (w.__shipsiteFunnel) return;
  w.__shipsiteFunnel = true;

  const seen = new WeakSet<Element>();
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        io.unobserve(el);
        if (seen.has(el)) continue;
        seen.add(el);
        if (el.hasAttribute("data-shipsite-paywall")) report("paywall_shown", marks(el));
        else if (el.hasAttribute("data-shipsite-price")) report("price_view", marks(el));
      }
    },
    { threshold: 0.4 },
  );

  const watch = () => {
    document.querySelectorAll("[data-shipsite-paywall], [data-shipsite-price]").forEach((el) => {
      if (!seen.has(el)) io.observe(el);
    });
  };
  watch();
  new MutationObserver(watch).observe(document.documentElement, { subtree: true, childList: true });

  document.addEventListener(
    "click",
    (event) => {
      const target = event.target as Element | null;
      const cta = target?.closest?.("[data-shipsite-cta]") as Element | null;
      if (cta) report("cta_click", marks(cta));
    },
    true,
  );
}

function marks(el: Element): Props {
  const out: Props = {};
  const moment = el.getAttribute("data-shipsite-moment");
  const offer = el.getAttribute("data-shipsite-offer");
  const variant = el.getAttribute("data-shipsite-variant");
  const product = el.getAttribute("data-product");
  const price = el.getAttribute("data-price");
  if (moment) out.moment = moment;
  if (offer) out.offer = offer;
  if (variant) out.variant = variant;
  if (product) out.product = product;
  if (price) out.price = price;
  return out;
}
