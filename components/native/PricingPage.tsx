// /pricing/ — the plans. A conventional pricing page: tiers side by side, one
// comparison table, billing FAQ below. The site launches free first, so no
// sign-in and no checkout: paid tiers show a quiet "Coming soon" marker.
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
  return <a className={cls} href={cta.href}>{cta.label}</a>;
}

// The site launches free first: no sign-in, no checkout, nothing to buy today.
// The paid plans and packs stay on the page as "Coming soon" — a quiet, plainly
// non-actionable marker, never a button or link that leads to a checkout.
function PlanCta({ title }: { title: string }) {
  if (title.startsWith("Free — $0")) {
    return (
      <a className="btn btn-primary" href="/">
        Use the free tool
      </a>
    );
  }
  return <span className="coming-soon">Coming soon — not on sale yet</span>;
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
                <PlanCta title={item.title} />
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
