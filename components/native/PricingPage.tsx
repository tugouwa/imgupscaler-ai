// /pricing/ — the plans. A conventional pricing page: three lanes side by side,
// one comparison table, billing FAQ below. This site launches free-first
// (owner-accounts.md): payments are not connected yet, so paid plans show as
// "Coming soon" and nothing links into /api/pay.
import type { Metadata } from "next";
import { Container, Section, Cards } from "@/components/Layout";
import { Rich, RichInline } from "./Rich.tsx";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import content from "@/content/pricing.json";
import ResultsCount from "@/components/ResultsCount";

export const metadata: Metadata = {
  title: content.title,
  description: content.description,
};

type Cta = { label: string; href: string; primary?: boolean; action?: string; product?: string };

function CtaButton({ cta }: { cta: Cta }) {
  const cls = cta.primary ? "btn btn-primary" : "btn btn-quiet";
  // Free-first launch: a checkout CTA shows its plan but is not a purchase
  // control yet — no link into /api/pay until payments connect.
  if (cta.action === "checkout") {
    return (
      <span className="cta-soon">
        <span className={`${cls} is-soon`} aria-disabled="true">{cta.label}</span>
        <span className="cta-soon-note">Coming soon — sign-in arrives with buying</span>
      </span>
    );
  }
  return <a className={cls} href={cta.href}>{cta.label}</a>;
}

export default function PricingPage() {
  const [plans, comparison, billing] = content.sections;
  return (
    <div className="page">
      <SiteHeader />
      <main id="main">
        <Section id="intro" level={1}>
          <h1>{content.h1}</h1>
          <p className="lede"><RichInline text={content.heroText} /></p>
          <div className="closing-action">
            {content.ctas.map((c) => (
              <CtaButton key={c.label} cta={c as Cta} />
            ))}
          </div>
        </Section>

        <Section id={plans.id} title={plans.title} lead={<RichInline text={plans.body} />}>
          <ResultsCount />
          <Cards>
            {(plans.items ?? []).map((item) => (
              <div className="plan-card" key={item.title}>
                <h3>{item.title}</h3>
                <Rich text={item.body} />
              </div>
            ))}
          </Cards>
        </Section>

        <Section id={comparison.id} title={comparison.title} lead={<RichInline text={comparison.body} />} band>
          {(() => {
            const t = comparison.table!;
            return (
              <div className="table-wrap">
                <table className="cmp-table">
                  <caption className="visually-hidden">{t.caption}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Feature</th>
                      {t.columns.map((c) => (
                        <th scope="col" key={c}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {t.rows.map((r) => (
                      <tr key={r.cells[0]}>
                        <th scope="row">{r.cells[0]}</th>
                        {r.cells.slice(1).map((c, i) => (
                          <td key={i}>{c}</td>
                        ))}
                        {Array.from({ length: Math.max(0, t.columns.length - (r.cells.length - 1)) }).map((_, i) => (
                          <td key={`pad-${i}`}></td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </Section>

        <Section id={billing.id} title={billing.title} lead={<RichInline text={billing.body} />}>
          <div className="faq">
            {content.faq.map((f) => (
              <details key={f.question}>
                <summary>{f.question}</summary>
                <div className="faq-answer"><Rich text={f.answer} /></div>
              </details>
            ))}
          </div>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}
