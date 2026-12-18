// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>.
// The page's geometry is the platform's layout kit (app/frame.css); the site's
// look is this recipe and the styles its engineer writes. Rules that fetch,
// execute or cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#f2f5f7;--surface:#ffffff;--text:#17232e;--accent:#0d6a86;--on-accent:#ffffff;--secondary:#8a3038;--line:#d5dde3;--radius:16px;--radius-small:10px}html{background:var(--background);color:var(--text)}button.ss-primary{background:var(--accent);color:var(--on-accent)}button.ss-primary[aria-disabled=\"true\"]{filter:saturate(.35) brightness(.82)}.ss-checker{background-image:conic-gradient(#dfe7ec 25%,#ffffff 0 50%,#dfe7ec 0 75%,#ffffff 0);background-size:16px 16px}@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}";
