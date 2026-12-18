// The enlarge guide (content/enlarge-image-without-losing-quality.json): an
// answer-first guide that proves its method with the site's own on-device
// engine. Same family as /comparison/: shared header/footer, hero classes,
// Section, Cards and FAQ composition carry the look — no page-local styles,
// no new dependency. Every word renders from the approved copy verbatim; the
// tool is embedded on this page under the H1 (HeroTool), the lede and the
// comparison link under it — the first screen is the tool's own one path.
import { Cards, HeroTool, Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichInline } from "./Rich";
import BrowserUpscaler from "./upscale/BrowserUpscaler";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";

export default function EnlargeGuidePage({ content, config }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        {/* The kit's HeroTool: H1, then the tool, nothing else above it — the
        lede (heroText) and the comparison link sit under the tool in the
        intro line, so the first screen is the tool's own one path. */}
        <HeroTool
          id="tool"
          title={content.h1}
          intro={
            <>
              <p>
                <RichInline text={content.heroText} />
              </p>
              {(content.ctas ?? []).map((cta) => (
                <a key={cta.href} className={cta.primary ? "ss-primary" : "ss-secondary"} href={cta.href}>
                  {cta.label}
                </a>
              ))}
            </>
          }
        >
          <BrowserUpscaler strings={uiStringsFor("en")} />
        </HeroTool>

        {content.sections.map((section) => (
          <Section
            key={section.id}
            id={section.id}
            title={section.title}
            lead={section.body ? <RichInline text={section.body} /> : undefined}
          >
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
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
