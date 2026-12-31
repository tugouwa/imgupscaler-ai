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
import type { PageImage, PageTable } from "@/lib/content";
import type { NativeRouteProps } from "./registry";

const dpiTable: PageTable = {
  caption: "Pixels needed at 300 dpi, portrait orientation — the upscale image for print arithmetic",
  columns: ["Print size", "Width (px)", "Height (px)"],
  rows: [
    { cells: ["4 × 6 in", "1,200", "1,800"] },
    { cells: ["8 × 10 in", "2,400", "3,000"] },
    { cells: ["11 × 14 in", "3,300", "4,200"] },
    { cells: ["A4 (8.27 × 11.69 in)", "2,481", "3,507"] },
  ],
};

// Shared classes only (ss-figure / ss-figcaption, as on the home page): the
// try-example section's real, downloadable example photograph.
function Figure({ image }: { image: PageImage }) {
  return (
    <figure className="ss-figure">
      <img src={image.src} alt={image.alt} loading="lazy" />
      {image.caption ? <figcaption className="ss-figcaption">{image.caption}</figcaption> : null}
    </figure>
  );
}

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
            aside={section.image ? <Figure image={section.image} /> : null}
          >
            {section.id === "print-size-table" ? (
              <>
                <DataTable table={dpiTable} />
                <p>
                  Large prints relax the rule: an A2 poster is usually read from metres away, so print shops accept 150 dpi there — halving the upscale image for print target to 2,480 × 3,508 pixels — while a photo print read on a desk keeps the full 300.
                </p>
              </>
            ) : null}
            {section.steps?.length ? (
              <ol className="ss-steps">
                {section.steps.map((step, index) => (
                  <li key={step.title}>
                    <span className="ss-step-title">
                      <span className="ss-step-n" aria-hidden="true">
                        {index + 1}
                      </span>{" "}
                      {step.title}
                    </span>
                    <span className="ss-step-body">
                      <RichInline text={step.body} />
                    </span>
                  </li>
                ))}
              </ol>
            ) : null}
            {section.id === "common-questions" && section.items?.length ? (
              <div className="ss-faq">
                {section.items.map((item) => (
                  <details key={item.title}>
                    <summary>{item.title}</summary>
                    <p>
                      <RichInline text={item.body} />
                    </p>
                  </details>
                ))}
              </div>
            ) : null}
            {section.items?.length && section.id !== "common-questions" ? (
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
          <Section id="faq" title="Common questions about the upscale image for print workflow">
            <div className="ss-faq">
              {content.faq.map((entry) => (
                <div key={entry.question} className="ss-faq-item">
                  <h3>{entry.question}</h3>
                  <p>
                    <RichInline text={entry.answer} />
                  </p>
                </div>
              ))}
            </div>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
