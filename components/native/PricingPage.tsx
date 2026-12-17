// The pricing page: four plan cards side by side on one desktop screen, the
// monthly/yearly switch over the two subscription cards (both sets stay in
// the page's HTML), the comparison table with its check date, and the
// billing FAQ with the trust line beside it. The site launches free first:
// every paid plan's call to action is a non-clickable "Coming soon"
// placeholder (action "soon") until the payment platform is connected —
// no link into any checkout route. The free tier's CTA is the one real link.
import { Section } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichInline } from "./Rich";
import { BillingFlowFigure } from "./figures";
import { DataTable } from "./DataTable";
import PlansArea from "./pricing/PlansArea";
import { uiStringsFor, formatMessage } from "@/lib/ui-strings";
import type { NativeRouteProps } from "./registry";
import type { PageCta, PageSection } from "@/lib/content";

type PlanItem = { title: string; body: string };

type TierHeader = {
  price: string;
  period?: string;
  thenLine?: string;
  billed?: string;
  saving?: string;
};

function PlanCard({ item, header, cta, recommended, t }: {
  item: PlanItem;
  header: TierHeader;
  cta: PageCta | null;
  recommended?: boolean;
  t: ReturnType<typeof uiStringsFor>;
}) {
  return (
    <article className="ss-plan" data-featured={recommended ? "" : undefined}>
      {recommended ? <p className="ss-plan-flag">{t.planMostPopular}</p> : null}
      <h3 className="ss-plan-name">{item.title}</h3>
      <p className="ss-plan-price">
        <span className="ss-plan-amount">
          ${header.price}
        </span>
        {header.period ? <span className="ss-plan-period">{header.period}</span> : null}
      </p>
      {header.thenLine ? <p className="ss-plan-terms">{header.thenLine}</p> : null}
      {header.billed ? <p className="ss-plan-terms">{header.billed}</p> : null}
      <div className="ss-plan-body">
        <RichInline text={item.body} />
      </div>
      <div className="ss-plan-action">
        {cta ? (
          cta.action === "soon" ? (
            <p className="ss-plan-cta ss-plan-soon">{cta.label}</p>
          ) : (
            <a
              className={(recommended ? "ss-primary" : "ss-secondary") + " ss-plan-cta"}
              href={cta.href}
            >
              {cta.label}
            </a>
          )
        ) : null}
      </div>
      {header.saving ? <p className="ss-plan-saving">{header.saving}</p> : null}
    </article>
  );
}

export default function PricingPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor("en");
  const plans = content.sections.find((section: PageSection) => section.id === "plans");
  const comparison = content.sections.find((section: PageSection) => section.id === "comparison");
  const faq = content.sections.find((section: PageSection) => section.id === "faq");
  const items = (plans?.items ?? []) as PlanItem[];
  const ctaFor = (product?: string) =>
    product
      ? (content.ctas.find((cta) => cta.product === product) ?? null)
      : (content.ctas.find((cta) => !cta.product) ?? null);

  const freeCard = items[0] ? (
    <PlanCard item={items[0]} header={{ price: "0" }} cta={ctaFor(undefined)} t={t} />
  ) : null;
  const packCard = items[3] ? (
    <PlanCard
      item={items[3]}
      header={{ price: "14.99", period: t.planOnce, saving: t.planNoSaving }}
      cta={ctaFor("pack-100")}
      t={t}
    />
  ) : null;
  const monthly = (
    <>
      {items[1] ? (
        <PlanCard
          item={items[1]}
          header={{
            price: "1.99",
            period: t.planFirstMonth,
            thenLine: formatMessage(t.planThen, { price: "$9" }),
            saving: formatMessage(t.planFirstMonthSaving, { amount: "$7.01" }),
          }}
          cta={ctaFor("pro")}
          recommended
          t={t}
        />
      ) : null}
      {items[2] ? (
        <PlanCard
          item={items[2]}
          header={{ price: "19", period: t.planPerMonth, saving: t.planNoSaving }}
          cta={ctaFor("studio")}
          t={t}
        />
      ) : null}
    </>
  );
  const yearly = (
    <>
      {items[1] ? (
        <PlanCard
          // A19: the monthly card below keeps the approved body ("300 cloud credits a
          // month…"); the yearly card restates only its own billing change, so the
          // fact is stated once on the page.
          item={{
            ...items[1],
            body: formatMessage(t.planYearlyBody, { price: "$90", monthly: "$9" }),
          }}
          header={{
            price: "7.50",
            period: t.planPerMonth,
            billed: formatMessage(t.planBilledYearly, { price: "$90" }),
            saving: formatMessage(t.planSaveCompared, { amount: "$18.00" }),
          }}
          cta={ctaFor("pro-annual")}
          recommended
          t={t}
        />
      ) : null}
      {items[2] ? (
        <PlanCard
          item={{
            ...items[2],
            body: formatMessage(t.planYearlyBody, { price: "$190", monthly: "$19" }),
          }}
          header={{
            price: "15.83",
            period: t.planPerMonth,
            billed: formatMessage(t.planBilledYearly, { price: "$190" }),
            saving: formatMessage(t.planSaveCompared, { amount: "$38" }),
          }}
          cta={ctaFor("studio-annual")}
          t={t}
        />
      ) : null}
    </>
  );

  const head = plans?.title ? (
    <div className="ss-pricing-head">
      <h2>{plans.title}</h2>
      {plans.body ? <p><RichInline text={plans.body} /></p> : null}
    </div>
  ) : null;

  const trust = comparison?.items?.[0] ?? null;

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <PlansArea
          h1={content.h1}
          lead={content.heroText}
          head={head}
          free={freeCard}
          monthly={monthly}
          yearly={yearly}
          pack={packCard}
          strings={{ label: t.billingLabel, monthly: t.billingMonthly, yearly: t.billingYearly, yearSave: t.billingYearSave }}
        />
        {comparison ? (
          <Section id="comparison" title={comparison.title}>
            {comparison.table ? (
              <DataTable
                table={comparison.table}
                checked={
                  comparison.table.lastCheckedAt ? (
                    <>
                      {t.tableCheckedPrefix}{" "}
                      <time dateTime={comparison.table.lastCheckedAt}>{comparison.table.lastCheckedAt}</time>.
                    </>
                  ) : undefined
                }
              />
            ) : null}
            <p className="ss-lead">
              <RichInline text={comparison.body} />
            </p>
          </Section>
        ) : null}
        {faq ? (
          <Section
            id="faq"
            title={faq.title}
            lead={faq.body}
            aside={
              <>
                {trust ? (
                  <div className="ss-trust">
                  <h3>{trust.title}</h3>
                  <RichInline text={trust.body} />
                  </div>
                ) : null}
                <BillingFlowFigure />
              </>
            }
          >
            <div className="ss-faq">
              {(content.faq ?? []).map((entry, index) => (
                <details key={entry.question} open={index === 0}>
                  <summary>{entry.question}</summary>
                  <p>
                    <RichInline text={entry.answer} />
                  </p>
                </details>
              ))}
            </div>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
