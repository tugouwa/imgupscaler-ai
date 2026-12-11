// The contact page: the owner's working message form — an email field for
// the reply, a message field, a submit that shows its wait, and a live
// status line — with the page's three guidance sections beside it. The info
// note under the form carries the reply window; the sections carry what to
// include and what stays outside the owner's reach.
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ContactForm from "./contact/ContactForm";
import { Rich, RichInline } from "./Rich";
import { uiStringsFor } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { PageSection } from "@/lib/content";

function Note({ section }: { section: PageSection }) {
  return (
    <div className="ss-contact-note">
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
  const write = byId("what-to-write-about");
  const cannot = byId("what-we-cannot-help-with");
  const handling = byId("how-messages-are-handled");
  return (
    <>
      <SiteHeader path={route.path} config={config} />
      <main id="main">
        <div className="ss-contact">
          <div className="ss-contact-main">
            <header className="ss-contact-hero">
              <h1>{content.h1}</h1>
              <p className="ss-doc-lead">{content.heroText}</p>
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
      </main>
      <SiteFooter config={config} />
    </>
  );
}
