// The enlarge guide (content/enlarge-image-without-losing-quality.json): an
// answer-first guide that proves its method with the site's own on-device
// engine. Same family as /comparison/: shared header/footer, hero classes,
// Section, Points, Cards, DataTable and FAQ composition carry the look — no
// page-local styles, no new dependency. Every word renders from the approved
// copy verbatim; the tool is embedded in its own section directly under the
// hero, where the copy promises it ("The tool is embedded just below").
import { Cards, Points, Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichInline } from "./Rich";
import { DataTable } from "./DataTable";
import BrowserUpscaler from "./upscale/BrowserUpscaler";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

// The frozen copy's section anchors (what-to-write-style jump targets in the
// approved article) mapped onto this page's own section ids. Every frozen
// anchor resolves, and the page's own ids stay because other pages link to
// them (/  ->  #print-size-table, #check-before-saving, #png-or-jpg).
const frozenAnchors: Record<string, string[]> = {
  "start-from-the-source": ["check-the-source"],
  "print-size-table": ["choose-2x-or-4x", "print-300-dpi"],
  "check-before-saving": ["run-and-save"],
  "small-sources": ["limits"],
  "back-to-the-tool": ["closing"],
};

export default function EnlargeGuidePage({ content, config }: NativeRouteProps) {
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
          {content.hint ? (
            <p className="ss-lead">
              <RichInline text={content.hint} />
            </p>
          ) : null}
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
            {(frozenAnchors[section.id] ?? []).map((alias) => (
              <span key={alias} id={alias} aria-hidden="true" />
            ))}
            {section.table ? <DataTable table={section.table} /> : null}
            {section.steps?.length ? (
              <Points
                ordered
                items={section.steps.map((step) => ({
                  title: step.title,
                  text: step.body,
                  key: step.title,
                }))}
              />
            ) : null}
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
          <Section id="faq" title="Questions about enlarging an image without losing quality">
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
            <p>
              Printing your result?{" "}
              <a href="/upscale-photo-for-print/">Upscale an image for print (300 dpi)</a> gives the pixel targets
              for common paper sizes and the same 2x/4x workflow aimed at print.
            </p>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
