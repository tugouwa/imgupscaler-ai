// The contact page: the owner's working message form — an email field for
// the reply, a message field, a submit that shows its wait, and a live
// status line — with the page's three guidance sections beside it. The info
// note under the form carries the reply window; the sections carry what to
// include and what stays outside the owner's reach.
import { Closing } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ContactForm from "./contact/ContactForm";
import { Rich, RichInline } from "./Rich";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { PageSection } from "@/lib/content";

function Note({ section }: { section: PageSection }) {
  return (
    <div className="ss-contact-note" id={section.id}>
      <h2>{section.title}</h2>
      {section.body ? <Rich text={section.body} /> : null}
      {section.items ? (
        <ul className="ss-doc-list">
          {section.items.map((item) => (
            <li key={item.title}>
              <strong>{item.title}</strong> <RichInline text={item.body} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default function ContactPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor("en");
  const byId = (id: string) => content.sections.find((section: PageSection) => section.id === id);
  const write = byId("what-to-write");
  const cannot = byId("cannot-help");
  const next = byId("next-step");
  const handling = byId("how-messages-are-handled");
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="ss-contact">
          <div className="ss-contact-main">
            <header className="ss-contact-hero">
              <h1>{content.h1}</h1>
              <p className="ss-doc-lead">{renderCopy(content.heroText)}</p>
            </header>
            <ContactForm
              strings={{
                emailLabel: t.contactEmailLabel,
                messageLabel: t.contactMessageLabel,
                send: t.contactSend,
                sending: t.contactSending,
                sent: t.contactSent,
                failed: t.contactFailed,
              }}
            />
            <p className="ss-contact-alert">{t.contactAlert}</p>
          </div>
          <aside className="ss-contact-aside">
            {write ? <Note section={write} /> : null}
            {cannot ? <Note section={cannot} /> : null}
            {handling ? <Note section={handling} /> : null}
          </aside>
        </div>
        {next ? (
          <Closing
            id="next-step"
            title={next.title}
            line={next.body ? <RichInline text={next.body} /> : undefined}
            action={<a className="ss-primary" href="/">{t.navCta}</a>}
          />
        ) : null}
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
