import { RichInline } from "./Rich";
import { Section } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import ContactForm from "./contact/ContactForm";
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";

type PageProps = { route: Route; content: PageContent; config: SiteConfig };

// The contact page: the working form is the first thing, the four kinds of
// message beside it so the visitor knows what to include before writing.
export default function ContactPage({ route, content, config }: PageProps) {
  const whatToWrite = content.sections.find((s) => s.id === "what-to-write-about");
  const cannot = content.sections.find((s) => s.id === "what-we-cannot-help-with");

  return (
    <div className="page page-contact">
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader route={route} config={config} />
      <main id="main" className="shell contact-main">
        <header className="contact-head">
          <h1>{content.h1}</h1>
          <p className="contact-lead"><RichInline text={content.heroText} /></p>
        </header>

        <div className="contact-cols">
          <section className="contact-form-col" aria-label="Contact form">
            <ContactForm />
          </section>

          {whatToWrite ? (
            <section id={whatToWrite.id} className="contact-topics" aria-labelledby="topics-title">
              <h2 id="topics-title">{whatToWrite.title}</h2>
              {whatToWrite.body ? <p>{whatToWrite.body}</p> : null}
              <ul className="topic-list">
                {whatToWrite.items?.map((item) => (
                  <li key={item.title}>
                    <h3>{item.title}</h3>
                    <p>{renderCopy(item.body)}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {cannot ? (
          <Section id={cannot.id} title={cannot.title}>
            {cannot.body ? <p>{cannot.body}</p> : null}
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </div>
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
