"use client";

// The site's one analytics loader. lib/track.ts forwards each measurement to
// the vendor globals, and this component is what puts those globals there: it
// renders nothing, and in a production build only it reads the owner's tags
// from lib/site-config.json (analyticsTags) and appends each vendor's loader
// script to <head>. The bootstrap the vendor needs before its script runs is
// written as ordinary code below, never as script text.
import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

type AnalyticsTags = {
  ga4?: string;
  gtm?: string;
  clarity?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string };
};

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = (siteConfig as unknown as { analyticsTags?: AnalyticsTags }).analyticsTags;
    if (!tags) return;
    if (document.querySelector("script[data-shipsite-analytics]")) return;

    const append = (script: HTMLScriptElement) => {
      script.setAttribute("data-shipsite-analytics", "1");
      document.head.appendChild(script);
    };

    const ga4 = tags.ga4;
    if (ga4) {
      window.dataLayer = window.dataLayer || [];
      const dataLayer = window.dataLayer;
      window.gtag = function gtag() {
        dataLayer.push(arguments);
      };
      window.gtag("js", new Date());
      window.gtag("config", ga4);
      const script = document.createElement("script");
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`;
      script.async = true;
      append(script);
    }

    const gtm = tags.gtm;
    if (gtm) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      const script = document.createElement("script");
      script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`;
      script.async = true;
      append(script);
    }

    const clarity = tags.clarity;
    if (clarity) {
      window.clarity =
        window.clarity ||
        function clarity(...args: unknown[]) {
          (window.clarity!.q = window.clarity!.q || []).push(args);
        };
      window.clarity.q = window.clarity.q || [];
      const script = document.createElement("script");
      script.src = `https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`;
      script.async = true;
      append(script);
    }

    const cloudflare = tags.cloudflare;
    if (cloudflare) {
      const script = document.createElement("script");
      script.src = "https://static.cloudflareinsights.com/beacon.min.js";
      script.defer = true;
      script.setAttribute("data-cf-beacon", JSON.stringify({ token: cloudflare }));
      append(script);
    }

    const plausible = tags.plausible;
    if (plausible?.src) {
      const script = document.createElement("script");
      script.src = plausible.src;
      script.defer = true;
      if (plausible.domain) script.setAttribute("data-domain", plausible.domain);
      append(script);
    }
  }, []);

  return null;
}
