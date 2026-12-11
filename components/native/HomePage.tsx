// / — Image Upscaler home. First screen: headline + one line on the left, the
// bounded browser-upscale tool card on the right. Sections below render in
// content/home.json's own order.
import Link from "next/link";
import type { PageContent, SiteConfig } from "@/lib/content";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import BrowserUpscaler from "./upscale/BrowserUpscaler.tsx";
import { RichInline } from "./Rich.tsx";

export default function HomePage(props: { content: PageContent; config: SiteConfig }) {
  const { content, config } = props;
  const home = content as Record<string, unknown>;
  const sections = (home.sections ?? []) as Array<Record<string, unknown>> & { id?: string }[];
  const faq = (home.faq ?? []) as Array<{ question: string; answer: string }>;

  return (
    <div className="page">
      <SiteHeader config={config} />
      <main id="main">
        {/* First screen */}
        <div className="shell hero-row">
          <div className="hero-copy">
            <h1>{String(home.h1)}</h1>
            <p className="lede"><RichInline text={String(home.heroText)} /></p>
            <div className="hero-hint">Nothing is uploaded — the model runs on your device.</div>
          </div>
          <div className="hero-tool">
            <BrowserUpscaler language="en" toolId="browser-upscale" />
          </div>
        </div>

        {sections.map((section) => {
          const id = String(section.id ?? "");
          if (id === "how-it-works") {
            const steps = (section.steps ?? []) as Array<{ title: string; body: string }>;
            return (
              <section key={id} className="shell section">
                <h2>{String(section.title)}</h2>
                <RichText text={String(section.body)} as="p" className="section-lede" />
                <ol className="steps">
                  {steps.map((step) => (
                    <li key={step.title}>
                      <h3>{step.title}</h3>
                      <RichText text={step.body} as="p" />
                    </li>
                  ))}
                </ol>
              </section>
            );
          }
          if (id === "use-cases") {
            const items = (section.items ?? []) as Array<{ title: string; body: string }>;
            return (
              <section key={id} className="shell section">
                <h2>{String(section.title)}</h2>
                <RichText text={String(section.body)} as="p" className="section-lede" />
                <div className="split-row">
                  <dl className="use-list">
                    {items.map((item) => (
                      <div key={item.title} className="use-item">
                        <dt>{item.title}</dt>
                        <dd><RichText text={item.body} as="p" /></dd>
                      </div>
                    ))}
                  </dl>
                  <figure className="side-figure">
                    <img src="/images/old-photos.png" alt="A scanned old photograph: small, grainy and faded before upscaling." width={520} height={390} loading="lazy" />
                    <figcaption>Scans of old prints are the classic case: the small, grainy file becomes large and legible again.</figcaption>
                  </figure>
                </div>
              </section>
            );
          }
          if (id === "faq") {
            return (
              <div key={id} className="band">
                <section className="shell section">
                  <h2>{String(section.title)}</h2>
                  {section.body ? <RichText text={String(section.body)} as="p" className="section-lede" /> : null}
                  <div className="faq">
                    {faq.map((item) => (
                      <details key={item.question}>
                        <summary>{item.question}</summary>
                        <RichText text={item.answer} as="div" className="faq-answer" />
                      </details>
                    ))}
                  </div>
                </section>
              </div>
            );
          }
          if (id === "get-started") {
            return (
              <section key={id} className="shell section closing-row">
                <div>
                  <h2>{String(section.title)}</h2>
                  <RichText text={String(section.body)} as="p" className="section-lede" />
                  <p className="closing-action">
                    <a href="#browser-upscale" className="btn btn-primary">Upscale an image now</a>
                  </p>
                </div>
                <figure className="side-figure">
                  <img src="/images/product-flatlay.png" alt="A small product photo of a flat lay, large enough for a marketplace listing after 4x upscaling." width={520} height={390} loading="lazy" />
                  <figcaption>A 4x pass turns a small product shot into a file that survives marketplace cropping and zoom.</figcaption>
                </figure>
              </section>
            );
          }
          return null;
        })}
      </main>
      <SiteFooter config={config} />
    </div>
  );
}

export function RichText({ text, as = "p", className }: { text: string; as?: "p" | "div"; className?: string }) {
  // Render the copy's [markdown links](url) without a markdown dependency.
  const Tag = as;
  const parts: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let key = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const href = m[2];
    const external = href.startsWith("http");
    parts.push(
      external ? (
        <a key={key++} href={href} rel="noopener noreferrer nofollow">{m[1]}</a>
      ) : (
        <Link key={key++} href={href}>{m[1]}</Link>
      )
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  const block = as === "div"
    ? <span>{parts}</span> // keep inline
    : parts.map((node, i) => {
        // Split the raw text around the link nodes into paragraph blocks.
        return node;
      });
  return <Tag className={className}>{block}</Tag>;
}
