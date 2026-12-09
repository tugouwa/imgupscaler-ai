"use client";

// The site's own analytics mount (owner-accounts.md, "Events"): reports each
// visit through lib/track's pageView() and loads the analytics tags the owner
// connected (lib/site-config.json's analyticsTags) in production only. A
// preview stays out of the vendors' dashboards; preview_noindex already keeps
// it out of search. Nothing renders: it is a mount, not a UI control.
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { siteConfig } from "@/lib/site-config";
import { pageView } from "@/lib/track";

const isProduction = process.env.NEXT_PUBLIC_BUILD_ENV === "production";

function loadScript(src: string, attributes: Record<string, string> = {}): void {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  for (const [key, value] of Object.entries(attributes)) script.setAttribute(key, value);
  document.head.appendChild(script);
}

export default function SiteAnalytics() {
  const pathname = usePathname();

  useEffect(() => {
    pageView();
  }, [pathname]);

  useEffect(() => {
    if (!isProduction || typeof window === "undefined") return;
    // The tags come from the owner's settings, written into lib/site-config.json
    // as analyticsTags; with none connected there is nothing to load.
    const tags = (siteConfig as unknown as { analyticsTags?: Record<string, string | undefined> }).analyticsTags;
    if (!tags) return;
    const loaded = new Set<string>();
    if (tags.ga4 && !loaded.has(tags.ga4)) {
      loaded.add(tags.ga4);
      window.dataLayer ??= [];
      window.gtag = function gtag(...args: unknown[]) {
        window.dataLayer?.push(args);
      };
      window.gtag("js", new Date());
      window.gtag("config", tags.ga4);
      loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }
    if (tags.gtm && !loaded.has(tags.gtm)) {
      loaded.add(tags.gtm);
      window.dataLayer ??= [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      loadScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }
    if (tags.plausible && !loaded.has(tags.plausible)) {
      loaded.add(tags.plausible);
      loadScript("https://plausible.io/js/script.js", { "data-domain": tags.plausible });
    }
    if (tags.clarity && !loaded.has(tags.clarity)) {
      loaded.add(tags.clarity);
      const projectId = tags.clarity;
      window.clarity = function clarity(action: string, ...args: unknown[]) {
        const q = (window.clarity as unknown as { q?: unknown[] }).q ?? [];
        q.push([action, ...args]);
        (window.clarity as unknown as { q: unknown[] }).q = q;
      };
      loadScript(`https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`);
    }
  }, []);

  return null;
}
