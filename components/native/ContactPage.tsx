// /contact/ — one job: a message reaches the site's owner. The form is the
// page's eye-lander; what to write about sits beside it.
import type { Metadata } from "next";
import { Section } from "@/components/Layout";
import { Rich, RichInline } from "./Rich.tsx";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import ContactForm from "./contact/ContactForm.tsx";
import content from "@/content/contact.json";

export const metadata: Metadata = {
  title: content.title,
  description: content.description,
};

export default function ContactPage() {
  const sections = content.sections;
  return (
    <div className="page">
      <SiteHeader />
      <main id="main">
        <Section id="intro" level={1}>
          <h1>{content.h1}</h1>
          <p className="lede"><RichInline text={content.heroText} /></p>
        </Section>
        <Section id="write" title={sections[0].title} lead={<RichInline text={sections[0].body} />} aside={<ContactForm />}>
          {sections[0].items
            ? sections[0].items.map((item) => (
                <div key={item.title}>
                  <h3>{item.title}</h3>
                  <Rich text={item.body} />
                </div>
              ))
            : null}
        </Section>
        {sections.slice(1).map((s) => (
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
