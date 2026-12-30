// The comparison page (content/comparison.json): a verdict-first content page
// that puts this site's free browser upscaler next to the paid sites' free
// lanes. Same family as /pricing/: the shared header/footer, hero classes,
// Section, Cards and FAQ composition carry the look — no page-local styles.
// Every word renders from the approved copy verbatim.
import { Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichInline } from "./Rich";
import { DataTable } from "./DataTable";
import BrowserUpscaler from "./upscale/BrowserUpscaler";
import { LaneFigure, PathFigure, CheckFigure, RefundFigure } from "./figures";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

export default function ComparisonPage({ content, config }: NativeRouteProps) {
  const figureFor: Record<string, React.ReactNode> = {
    privacy: <LaneFigure />,
    "free-quotas": <PathFigure />,
    verdict: <CheckFigure />,
    "refund-support": <RefundFigure />,
  };
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="ss-hero">
          <header className="ss-hero-head">
            <h1 className="text-display">{content.h1}</h1>
            <p className="ss-hero-lead">
              <RichInline text={content.heroText} />
            </p>
            {(content.ctas ?? []).map((cta) => (
              <a key={cta.href} className={cta.primary ? "ss-primary" : "ss-secondary"} href={cta.href}>
                {cta.label}
              </a>
            ))}
          </header>
        </div>
        {content.sections.map((section) => (
          <Section
            key={section.id}
            id={section.id}
            title={section.title}
            lead={section.body ? <RichInline text={section.body} /> : undefined}
          >
            {figureFor[section.id]}
            {section.id === "try-tool" ? (
              <BrowserUpscaler strings={uiStringsFor("en")} />
            ) : null}
            {section.table ? <DataTable table={section.table} /> : null}
            {section.items?.length ? (
              <div className="ss-set">
                <div className="ss-cards" data-columns="2">
                  {section.items.map((item) => (
                    <article key={item.title} className="ss-card">
                      <h3>{item.title}</h3>
                      <p>
                        <RichInline text={item.body} />
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            ) : null}
          </Section>
        ))}
        {content.faq?.length ? (
          <Section id="faq" title="Free image upscaler questions, answered">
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
              Upscaling for the printer rather than the screen?{" "}
              <a href="/upscale-photo-for-print/">How to upscale an image for print (300 dpi)</a> lists the pixels
              each common print size needs.
            </p>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
