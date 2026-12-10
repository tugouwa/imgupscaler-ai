// /pricing/ — the plans. A conventional pricing page: tiers side by side, one
// comparison table, billing FAQ below. Every paid tier's call to action goes
// straight to its own checkout (/api/pay/checkout?plan=<tier id>).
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
  if (cta.action === "checkout") {
    const product = cta.product ?? "";
    return (
      <a
        className={cls}
        href={`/api/pay/checkout?plan=${encodeURIComponent(product)}`}
        data-shipsite-checkout
        data-product={product}
      >
        {cta.label}
      </a>
    );
  }
  return <a className={cls} href={cta.href}>{cta.label}</a>;
}

// Tier id per plan card, matched on the card title. Every paid card's button
// goes straight to that tier's own checkout; the entry offer (Pro, $1.99 first
// month) is the one primary button in the grid.
const CARD_TIERS: Array<[string, string]> = [
  ["Free — $0", ""],
  ["Pro — $1.99 first month", "pro"],
  ["Pro yearly — $99", "pro-annual"],
  ["Studio — $19.90/month", "studio"],
  ["Studio yearly — $199", "studio-annual"],
  ["100 Cloud Credits — $13", "pack-100"],
  ["300 Cloud Credits — $30", "pack-300"],
];

function cardTier(title: string): string | null {
  const hit = CARD_TIERS.find(([prefix]) => title.startsWith(prefix));
  return hit ? hit[1] || null : null;
}

function PlanCta({ title }: { title: string }) {
  const tier = cardTier(title);
  if (!tier) {
    return (
      <a className="btn btn-quiet" href="/">
        Use the free tool
      </a>
    );
  }
  const label = title.startsWith("Pro — $1.99") ? "Get Pro — $1.99 first month" : `Buy ${title.split(" — ")[0]}`;
  return (
    <a
      className={title.startsWith("Pro — $1.99") ? "btn btn-primary" : "btn btn-quiet"}
      href={`/api/pay/checkout?plan=${tier}`}
      data-shipsite-checkout
      data-product={tier}
      aria-label={`${label} — go to checkout`}
    >
      {label}
    </a>
  );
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
