"use client";
// The pricing page's first block, the part that answers the billing switch:
// the page's headline and lead, the monthly/yearly switch, and the plan grid.
// The Free card and the one-time credit pack sit outside the switch; the two
// subscription cards render twice — once per billing period — so both sets
// stay in the page's HTML and the switch only hides one.
import { useState, type ReactNode } from "react";

export type BillingStrings = { label: string; monthly: string; yearly: string; yearSave: string };

export default function PlansArea({ h1, lead, head, free, monthly, yearly, pack, strings }: {
  h1: string;
  lead: string;
  head: ReactNode;
  free: ReactNode;
  monthly: ReactNode;
  yearly: ReactNode;
  pack: ReactNode;
  strings: BillingStrings;
}) {
  const [billing, setBilling] = useState<"month" | "year">("month");
  return (
    <section id="plans" className="ss-pricing-plans">
      <header className="ss-pricing-hero">
        <h1 className="text-display">{h1}</h1>
        <p className="ss-pricing-lead">{lead}</p>
      </header>
      {head}
      <div className="ss-billing" role="group" aria-label={strings.label}>
        <button
          type="button"
          className={"ss-billing-btn" + (billing === "month" ? " is-on" : "")}
          aria-pressed={billing === "month"}
          onClick={() => setBilling("month")}
        >
          {strings.monthly}
        </button>
        <button
          type="button"
          className={"ss-billing-btn" + (billing === "year" ? " is-on" : "")}
          aria-pressed={billing === "year"}
          onClick={() => setBilling("year")}
        >
          {strings.yearly}
          <span className="ss-billing-save">{strings.yearSave}</span>
        </button>
      </div>
      {/* The kit's .ss-plans grid lays the cards out; the slots pass their
          cards through to it with display:contents. */}
      <div className="ss-plans">
        {free}
        <div className="ss-plan-slot" hidden={billing !== "month"}>{monthly}</div>
        <div className="ss-plan-slot" hidden={billing !== "year"}>{yearly}</div>
        {pack}
      </div>
    </section>
  );
}
