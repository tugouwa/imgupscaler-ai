import { RichInline } from "./Rich";
import { Section, Points, Cards, Closing } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import BrowserUpscaler from "./upscale/BrowserUpscaler";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";

// Home: the tool is the first screen. The headline and one lede sit left on
// the petrol field, the working upscale card sits right in its amber-edged
// frame; everything under it follows the questions a first-time visitor
// asks, and the page ends back at the tool.
type HomeProps = { route: Route; content: PageContent; config: SiteConfig };

function findSection(content: PageContent, id: string): PageSection | undefined {
  return (content.sections ?? []).find((section) => section.id === id);
}

export default function HomePage({ route, content, config }: HomeProps) {
  const how = findSection(content, "how-it-works");
  const useCases = findSection(content, "use-cases");
  const faq = content.faq ?? [];
  const primaryCta = content.ctas?.[0];

  return (
    <>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <Section id="tool" className="home-hero" level={1}>
          <div className="home-hero-grid">
            <div className="home-hero-copy">
              <h1 id="tool-title">{content.h1}</h1>
              <p className="home-hero-lede"><RichInline text={content.heroText} /></p>
              {primaryCta ? (
                <p className="home-hero-actions">
                  <a className="btn btn-primary" href="#tool">Enlarge an image</a>
                  <a className="link-quiet" href="/pricing/">See plans</a>
                </p>
              ) : null}
            </div>
            <div className="home-hero-tool">
              <div className="tool-card">
                <BrowserUpscaler />
              </div>
            </div>
          </div>
        </Section>

        {how ? (
          <Section id={how.id} title={how.title} lead={how.body}>
            <div className="home-how-grid">
              <Points items={how.steps?.map((step) => ({ title: step.title, text: step.body })) ?? []} />
              {how.image ? (
                <figure className="home-how-figure">
                  <img src={how.image.src} alt={how.image.alt} loading="lazy" />
                  {how.image.caption ? <figcaption>{how.image.caption}</figcaption> : null}
                </figure>
              ) : null}
            </div>
          </Section>
        ) : null}

        {useCases ? (
          <Section id={useCases.id} title={useCases.title} lead={useCases.body} band>
            <Cards className="use-case-grid">
              {useCases.items?.map((item) => (
                <article className="use-case-card" key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{renderCopy(item.body)}</p>
                </article>
              ))}
            </Cards>
          </Section>
        ) : null}

        {faq.length ? (
          <Section id="questions" title="Questions about enlarging photos here">
            <dl className="faq-list">
              {faq.map((item) => (
                <div className="faq-item" key={item.question}>
                  <dt>{item.question}</dt>
                  <dd>{renderCopy(item.answer)}</dd>
                </div>
              ))}
            </dl>
          </Section>
        ) : null}

        <Closing
          id="start"
          title="Enlarge your photo now"
          line="Pick the photo, pick 2× or 4×, and the larger image downloads from your own browser."
          action={
            <a className="btn btn-primary" href="#tool">
              Enlarge an image
            </a>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}


function renderCopy(value: string) {
  const text = String(value ?? "");
  const chunks = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g);
  return chunks.map((chunk, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(chunk);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(chunk);
    if (!link) return chunk;
    const label = link[1];
    const href = link[2];
    if (href.startsWith("https://")) {
      return <a key={index} href={href} data-prose-link="" rel="nofollow noopener" target="_blank">{label}</a>;
    }
    return <a key={index} href={href} data-prose-link="">{label}</a>;
  });
}
