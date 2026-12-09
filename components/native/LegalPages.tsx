import { RichInline } from "./Rich";
// The four legal pages share one reading composition: a headed document that
// opens on what the policy states, then its sections in the approved copy's
// order, set as one measured reading column. Each route file below is its own
// named export so the registry wires them separately.
import { Section } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";

type PageProps = { route: Route; content: PageContent; config: SiteConfig };

export function LegalDoc({ route, content, config }: PageProps) {
  return (
    <div className="page page-legal">
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader route={route} config={config} />
      <main id="main" className="shell legal-main">
        <header className="legal-head">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="legal-lead"><RichInline text={content.heroText} /></p> : null}
        </header>
        <div className="legal-body">
          {content.sections.map((section) => (
            <Section key={section.id} id={section.id} title={section.title}>
              {section.body ? <p>{section.body}</p> : null}
              {section.items?.length ? (
                <ul className="legal-items">
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong> — {item.body}
                    </li>
                  ))}
                </ul>
              ) : null}
            </Section>
          ))}
        </div>
      </main>
      <SiteFooter config={config} />
    </div>
  );
}

export function PrivacyPage(props: PageProps) {
  return <LegalDoc {...props} />;
}

export function TermsPage(props: PageProps) {
  return <LegalDoc {...props} />;
}

export function CookiesPage(props: PageProps) {
  return <LegalDoc {...props} />;
}

export function RefundPage(props: PageProps) {
  return <LegalDoc {...props} />;
}
