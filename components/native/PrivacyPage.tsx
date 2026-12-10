// /privacy/ — the privacy policy, rendered from its approved copy.
import type { Metadata } from "next";
import { Section } from "@/components/Layout";
import { Rich, RichInline } from "./Rich.tsx";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import content from "@/content/privacy.json";

export const metadata: Metadata = {
  title: content.title,
  description: content.description,
};

export default function PrivacyPage() {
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
        </Section>
        {content.sections.map((s: { id: string; title: string; body: string; items?: Array<{ title: string; body: string }> }) => (
          <Section key={s.id} id={s.id} title={s.title} lead={<RichInline text={s.body} />}>
            {s.items
              ? s.items.map((item) => (
                  <div key={item.title}>
                    <h3>{item.title}</h3>
                    <Rich text={item.body} />
                  </div>
                ))
              : null}
          </Section>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}
