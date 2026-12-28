// The pricing page: four plan cards side by side on one desktop screen, the
// monthly/yearly switch over the two subscription cards (both sets stay in
// the page's HTML), the differences table with the credit pack's own column,
// and the billing FAQ. The site launches free first (owner decision): until
// the payment platform is connected, every paid card's call to action is a
// non-clickable "Coming soon" placeholder — no link into any checkout route.
// When payments connect (products created, keys bound), restore each tier's
// own checkout anchor in PlanCard, straight to that plan's checkout with the
// funnel attributes; the code is in this file's git history.
import { Closing, Section } from "@/components/Layout";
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
      <h3 className="ss-plan-name">
        {item.title}
        {recommended ? <span className="ss-plan-rec">{t.planMostPopular}</span> : null}
      </h3>
      <p className="ss-plan-price">
        <span className="ss-plan-amount">${header.price}</span>
        {header.period ? <span className="ss-plan-period">{header.period}</span> : null}
      </p>
      {header.billed ? <p className="ss-plan-terms">{header.billed}</p> : null}
      <div className="ss-plan-body">
        <RichInline text={item.body} />
      </div>
      <div className="ss-plan-action">
        {cta && !cta.product ? (
          // The free card's plain link into the tool. A paid card gets no cta
          // from the copy (the copy carries no checkout cta while the site
          // launches free first), so it falls through to "Coming soon": no
          // link into any checkout route until payments connect. When they
          // do, restore each tier's own checkout anchor here — straight to
          // that plan's checkout, never to the pricing page, with the funnel
          // attributes (cta, moment, offer, product) — from this file's git
          // history.
          <a className="ss-primary ss-plan-cta" href={cta.href}>
            {cta.label}
          </a>
        ) : (
          <p className="ss-plan-cta ss-plan-soon">{t.planComingSoon}</p>
        )}
      </div>
      {header.saving ? <p className="ss-plan-saving">{header.saving}</p> : null}
    </article>
  );
}

export default function PricingPage({ content, config }: NativeRouteProps) {
  const t = uiStringsFor("en");
  const plans = content.sections.find((section: PageSection) => section.id === "plans");
  const comparison = content.sections.find((section: PageSection) => section.id === "comparison");
  const faq = content.sections.find((section: PageSection) => section.id === "faq");
  const closing = content.sections.find((section: PageSection) => section.id === "cta");
  const items = (plans?.items ?? []) as PlanItem[];
  const ctaFor = (product?: string) =>
    product
      ? (content.ctas.find((cta) => cta.product === product) ?? null)
      : (content.ctas.find((cta) => !cta.product) ?? null);
  const primaryCta = content.ctas.find((cta) => cta.primary) ?? null;

  // The pricing contract's four plans: Free $0 on the visitor's device, Pro
  // $8 a month (20 cloud upscales), Pro yearly $80 a year ($6.67 a month,
  // $16 saved), Credit pack $3.99 once (5 cloud upscales, never expires).
  const freeCard = items[0] ? (
    <PlanCard item={items[0]} header={{ price: "0" }} cta={ctaFor(undefined)} t={t} />
  ) : null;
  const packCard = items[3] ? (
    <PlanCard
      item={items[3]}
      header={{ price: "3.99", period: t.planOnce }}
      cta={ctaFor("credit-pack")}
      t={t}
    />
  ) : null;
  const monthly = (
    <>
      {items[1] ? (
        <PlanCard
          item={items[1]}
          header={{ price: "8", period: t.planPerMonth }}
          cta={ctaFor("pro")}
          recommended
          t={t}
        />
      ) : null}
    </>
  );
  const yearly = (
    <>
      {items[2] ? (
        <PlanCard
          item={items[2]}
          header={{
            price: "6.67",
            period: t.planPerMonth,
            billed: formatMessage(t.planBilledYearly, { price: "$80" }),
            saving: formatMessage(t.planSaveCompared, { amount: "$16" }),
          }}
          cta={ctaFor("pro-annual")}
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

  return (
    <>
      <SiteHeader config={config} />
      <main id="main" className="ss-pricing">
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
              <DataTable table={comparison.table} featuredColumn={2} />
            ) : null}
            <p className="ss-lead">
              <RichInline text={comparison.body} />
            </p>
          </Section>
        ) : null}
        {faq ? (
          <Section id="faq" title={faq.title} lead={faq.body} aside={<BillingFlowFigure />}>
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
        {closing ? (
          <Closing
            id="cta"
            title={closing.title}
            line={<RichInline text={closing.body} />}
            action={
              primaryCta ? (
                <a className="ss-primary" href={primaryCta.href}>{primaryCta.label}</a>
              ) : null
            }
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
