// The site's chrome: the header row (brand, nav, one action) and the footer's
// link columns, drawn from lib/site-config.json through the kit's Header and
// Footer. The kit owns the row's geometry and the phone drawer; this file owns
// the look's parts and every word a visitor reads here (lib/ui-strings.ts).
// Server component: it reads config and ships nothing client-side but markup.

"use client";

import { usePathname } from "next/navigation";
import { Header, Footer } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";

export function SiteHeader({ currentPath, config }: { currentPath?: string; config: SiteConfig }) {
  const pathname = usePathname();
  const path = currentPath ?? pathname ?? "/";
  const t = uiStringsFor("en");
  const brand = (
    <a
      className="ss-brand"
      href="/"
      aria-current={path === "/" ? "page" : undefined}
    >
      {config.brandLogo ? (
        <img src={config.brandLogo} alt="" width={28} height={28} />
      ) : null}
      {config.brandName}
    </a>
  );
  // The Guides group (config.navGroups) renders as the header's one
  // second-level menu, so every guide — including the print guide — is one
  // click from any page without crowding the four-link row.
  const guideGroup = config.navGroups?.[0];
  const group = guideGroup
    ? {
        label: guideGroup.label,
        links: guideGroup.items.map((item) => (
          <a
            key={item.href}
            className="ss-navlink"
            href={item.href}
            aria-current={item.href === path ? "page" : undefined}
          >
            {item.label}
          </a>
        )),
      }
    : undefined;
  return (
    <>
      <a className="ss-skip" href="#main">
        {t.skipLink}
      </a>
      <Header
        brand={brand}
        links={config.nav.map((item) => (
          <a
            key={item.href}
            className="ss-navlink"
            href={item.href}
            aria-current={item.href === path ? "page" : undefined}
          >
            {item.label}
          </a>
        ))}
        group={group}
        actions={
          <a className="ss-primary ss-header-cta" href={path === "/" ? "#tool" : "/"}>
            {t.navCta}
          </a>
        }
        menuLabel={t.menuOpen}
      />
    </>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  return (
    <Footer smallprint={<span>{config.footerNote}</span>}>
      {(config.footerGroups ?? []).map((group) => (
        <div key={group.title} className="ss-footer-col">
          <p className="ss-footer-head">{group.title}</p>
          {group.links.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </div>
      ))}
    </Footer>
  );
}
