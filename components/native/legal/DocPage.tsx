// The legal document pages (privacy, terms, cookies, refund): the composition
// they all draw is the same — hero headline, the document's sections as prose,
// an "on this page" rail for the document's own navigation, and a way back to
// the product at the end. Every word comes from the `content` prop.
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Rich, RichInline } from "../Rich";
import { DataTable } from "../DataTable";
import { uiStringsFor, formatMessage } from "@/lib/ui-strings";
import type { NativeRouteProps } from "../registry";
import type { PageSection } from "@/lib/content";

function DocSection({ section }: { section: PageSection }) {
  return (
    <section id={section.id} className="ss-doc-section">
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
      {section.table ? (
        <DataTable
          table={section.table}
          checked={
            section.table.lastCheckedAt ? (
              <>
                {formatMessage(uiStringsFor("en").tableCheckedPrefix, {})}{" "}
                <time dateTime={section.table.lastCheckedAt}>{section.table.lastCheckedAt}</time>.
              </>
            ) : undefined
          }
        />
      ) : null}
    </section>
  );
}

export default function DocPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor("en");
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <header className="ss-doc-hero">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="ss-doc-lead">{renderCopy(content.heroText)}</p> : null}
        </header>
        <div className="ss-doc">
          <nav className="ss-doc-toc" aria-label={t.onThisPage}>
            <p className="ss-doc-toc-head">{t.onThisPage}</p>
            <ol>
              {content.sections.map((section) => (
                <li key={section.id}>
                  <a href={`#${section.id}`}>{section.title}</a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="ss-doc-body">
            {content.sections.map((section) => (
              <DocSection key={section.id} section={section} />
            ))}
            <p className="ss-doc-back">
              <a href="/">{t.backToProduct}</a>
            </p>
          </div>
        </div>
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
