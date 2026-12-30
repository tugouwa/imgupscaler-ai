// The upscale-for-print guide (content/upscale-photo-for-print.json): a
// print-resolution guide in the same family as /enlarge-image-without-losing-quality/
// — shared header/footer, hero classes, Section, Cards, DataTable and FAQ
// composition carry the look — no page-local styles, no new dependency. Every
// word renders from the approved copy verbatim; the tool is embedded in its own
// section directly under the hero, where the copy points its #try-it anchor.
//
// The copy's print-size-table section promises the table its body describes.
// The numbers are the body's own arithmetic (each side in inches × 300): 4×6
// and 8×10 from the body and worked example, 11×14 computed from the body's
// rule, and A4 from the inches the body gives (8.27 × 11.69). 5×7 stays out —
// the copy uses it as the "not listed" worked example.
import { Cards, Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichInline } from "./Rich";
import { DataTable } from "./DataTable";
import BrowserUpscaler from "./upscale/BrowserUpscaler";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageTable } from "@/lib/content";
import type { NativeRouteProps } from "./registry";

const dpiTable: PageTable = {
  caption: "Pixels needed at 300 dpi, portrait orientation",
  columns: ["Print size", "Width (px)", "Height (px)"],
  rows: [
    { cells: ["4 × 6 in", "1,200", "1,800"] },
    { cells: ["8 × 10 in", "2,400", "3,000"] },
    { cells: ["11 × 14 in", "3,300", "4,200"] },
    { cells: ["A4 (8.27 × 11.69 in)", "2,481", "3,507"] },
  ],
};

export default function UpscaleForPrintPage({ content, config }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="ss-hero">
          <header className="ss-hero-head">
            <h1 className="text-display">{content.h1}</h1>
            {(content.ctas ?? []).map((cta) => (
              <a key={cta.href} className={cta.primary ? "ss-primary" : "ss-secondary"} href={cta.href}>
                {cta.label}
              </a>
            ))}
          </header>
        </div>
        <Section id="try-it">
          <BrowserUpscaler strings={uiStringsFor("en")} />
        </Section>
        <Section>
          <p className="ss-lead">
            <RichInline text={content.heroText} />
          </p>
        </Section>
        {content.sections.map((section) => (
          <Section
            key={section.id}
            id={section.id}
            title={section.title}
            lead={section.body ? <RichInline text={section.body} /> : undefined}
          >
            {section.id === "print-size-table" ? <DataTable table={dpiTable} /> : null}
            {section.items?.length ? (
              <Cards>
                {section.items.map((item) => (
                  <article key={item.title} className="ss-card">
                    <h3>{item.title}</h3>
                    <p>
                      <RichInline text={item.body} />
                    </p>
                  </article>
                ))}
              </Cards>
            ) : null}
          </Section>
        ))}
        {content.faq?.length ? (
          <Section id="faq" title="Questions about upscaling an image for print">
            <div className="ss-faq">
              {content.faq.map((entry, index) => (
                <details key={entry.question} open={index === 0}>
                  <summary>{entry.question}</summary>
                  <p>
                    <RichInline text={entry.answer} />
                  </p>
                </details>
              ))}
            </div>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
