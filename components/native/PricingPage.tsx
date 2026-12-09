import { RichInline } from "./Rich";
import { Section } from "../Layout";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";

type PageProps = { route: Route; content: PageContent; config: SiteConfig };

// The pricing page: the three plans side by side first (the thing a visitor
// came to compare), then the full difference table, then the billing FAQ.
// No checkout control is rendered while no payment keys are bound to the
// Worker; the free browser tool is the working call to action.
export default function PricingPage({ route, content, config }: PageProps) {
  const plans = content.sections.find((s) => s.id === "plans");
  const comparison = content.sections.find((s) => s.id === "comparison");
  const faqBody = content.sections.find((s) => s.id === "faq")?.body;
  const planItems = plans?.items ?? [];
  const free = planItems.find((i) => i.title === "Free");
  const pro = planItems.find((i) => i.title.startsWith("Pro —"));
  const proYear = planItems.find((i) => i.title.startsWith("Pro yearly"));
  const studio = planItems.find((i) => i.title.startsWith("Studio —"));
  const studioYear = planItems.find((i) => i.title.startsWith("Studio yearly"));
  const freeCta = content.ctas.find((c) => !("action" in c && c.action === "checkout"));
  const table = comparison?.table;

  return (
    <div className="page page-pricing">
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader route={route} config={config} />
      <main id="main" className="shell pricing-main">
        <header className="pricing-head">
          <h1>{content.h1}</h1>
          <p className="pricing-lead"><RichInline text={content.heroText} /></p>
        </header>

        <section id="plans" className="plans" aria-labelledby="plans-title">
          <h2 id="plans-title" className="visually-hidden">{plans?.title ?? "Plans"}</h2>
          {plans?.body ? <p className="plans-note"><RichInline text={plans.body} /></p> : null}
          <div className="plan-grid">
            <article className="plan-card">
              <h3>{free?.title ?? "Free"}</h3>
              <p className="plan-price"><span className="plan-amount">$0</span><span className="plan-period"> always</span></p>
              <p className="plan-body">{free?.body}</p>
              {freeCta ? (
                <a className="btn btn-ghost" href={freeCta.href}>{freeCta.label}</a>
              ) : null}
            </article>
            <article className="plan-card plan-featured">
              <p className="plan-flag">Most upscaled weeks</p>
              <h3>Pro</h3>
              <p className="plan-price"><span className="plan-amount">$9.90</span><span className="plan-period"> / month</span></p>
              <p className="plan-yearly">Or $99 billed yearly — $8.25 a month, about 17% less.</p>
              <p className="plan-body">{pro?.body}</p>
              {proYear?.body ? <p className="plan-yearly-detail">{proYear.body}</p> : null}
            </article>
            <article className="plan-card">
              <h3>Studio</h3>
              <p className="plan-price"><span className="plan-amount">$19.90</span><span className="plan-period"> / month</span></p>
              <p className="plan-yearly">Or $199 billed yearly — $16.58 a month, about 17% less.</p>
              <p className="plan-body">{studio?.body}</p>
              {studioYear?.body ? <p className="plan-yearly-detail">{studioYear.body}</p> : null}
            </article>
          </div>
        </section>

        {table ? (
          <section id="comparison" className="pricing-section" aria-labelledby="comparison-title">
            <h2 id="comparison-title">{comparison.title}</h2>
            {comparison.body ? <p className="prose"><RichInline text={comparison.body} /></p> : null}
            <time className="table-checked small muted" dateTime={table.lastCheckedAt}>
              Plan facts checked {table.lastCheckedAt}
            </time>
            <div className="table-wrap">
              <table className="data compare-table">
                <caption className="visually-hidden">{table.caption}</caption>
                <thead>
                  <tr>
                    <th scope="col">What you get</th>
                    {table.columns.map((c) => <th scope="col" key={c}>{c}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row, i) => (
                    <tr key={i}>
                      <th scope="row">{row.cells[0]}</th>
                      {row.cells.slice(1).map((cell, j) => <td key={j}>{cell}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <section id="faq" className="pricing-section" aria-labelledby="faq-title">
          <h2 id="faq-title">{content.sections.find((s) => s.id === "faq")?.title ?? "Billing questions"}</h2>
          {faqBody ? <p className="prose"><RichInline text={faqBody} /></p> : null}
          <dl className="faq-list">
            {content.faq?.map((f) => (
              <div className="faq-item" key={f.question}>
                <dt>{f.question}</dt>
                <dd><RichInline text={f.answer} /></dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
