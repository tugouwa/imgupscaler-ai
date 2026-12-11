// /cookies/ — the cookie policy page, rendered from its approved copy.
import type { Metadata } from "next";
import { Section } from "@/components/Layout";
import { RichInline } from "./Rich.tsx";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import content from "@/content/cookies.json";

export const metadata: Metadata = {
  title: content.title,
  description: content.description,
};

export default function CookiesPage() {
  const dateModified = content.schema?.dateModified;
  return (
    <div className="page">
      <SiteHeader />
      <main id="main">
        <Section id="intro" level={1}>
          <h1>{content.h1}</h1>
          <p className="lede"><RichInline text={content.heroText} /></p>
          {content.ctas?.length ? (
            <div className="closing-action">
              {content.ctas.map((c: { label: string; href: string; primary?: boolean }) => (
                <a key={c.label} className={c.primary ? "btn btn-primary" : "btn btn-quiet"} href={c.href}>
                  {c.label}
                </a>
              ))}
            </div>
          ) : null}
          {dateModified ? (
            <p className="smallprint">
              Last updated <time dateTime={dateModified}>{dateModified}</time>.
            </p>
          ) : null}
        </Section>
        {content.sections.map((s: { id: string; title: string; body: string }) => (
          <Section key={s.id} id={s.id} title={s.title} lead={<RichInline text={s.body} />}>
            {null}
          </Section>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}
