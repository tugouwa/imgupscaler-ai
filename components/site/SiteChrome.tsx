// The site's shared chrome: one header row and one footer, styled by this
// site's own stylesheet (app/globals.css). Every page renders <SiteHeader />
// above its main and <SiteFooter /> below it; the chrome contract
// (config.nav with aria-current, config.brandLogo, config.footerGroups,
// named links) lives here so no page can drop it. aria-current comes from
// usePathname, so a page need not pass the current path.
"use client";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "../../lib/site-config";

type NavItem = { label: string; href: string };

type HeaderProps = { config: SiteConfig; currentPath?: string; route?: unknown };
type FooterProps = { config: SiteConfig };

// The chrome reads the config's nav, brand and footer groups. SiteConfig
// types the whole config; the chrome's own contract restates the shape it
// renders as { label: string; href: string } lists.
type ChromeConfig = SiteConfig & {
  nav: { label: string; href: string }[];
  brandName?: string;
  brandLogo?: string;
  footerGroups: { title: string; links: { label: string; href: string }[] }[];
  footerNote?: string;
};

export function SiteHeader({ config, currentPath }: HeaderProps) {
  const pathname = usePathname();
  const here = currentPath ?? pathname ?? "/";
  const chrome = config as ChromeConfig;
  const nav: { label: string; href: string }[] = chrome.nav ?? [];
  return (
    <header className="site-header">
      <div className="shell header-row">
        <a href="/" className="brand-mark" aria-label={`${chrome.brandName ?? "Image Upscaler"} — home`}>
          {chrome.brandLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={chrome.brandLogo} alt="" width={26} height={26} />
          ) : null}
          <span>{chrome.brandName ?? "Image Upscaler"}</span>
        </a>
        <nav className="header-nav" aria-label="Main">
          {nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="nav-link"
              aria-current={here === item.href ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ config }: FooterProps) {
  const chrome = config as ChromeConfig;
  const groups = chrome.footerGroups ?? [];
  return (
    <footer className="site-footer">
      <div className="shell footer-row">
        {groups.map((group) => (
          <nav className="footer-group" key={group.title} aria-label={group.title}>
            <h2 className="footer-heading">{group.title}</h2>
            <ul className="footer-links">
              {group.links.map((link) => (
                <li key={link.href}>
                  <a className="footer-link" href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div className="footer-smallprint">
          {chrome.footerNote ? <p className="footer-note">{chrome.footerNote}</p> : null}
          <p className="footer-note">© {new Date().getFullYear()} {chrome.brandName ?? "Image Upscaler"}</p>
        </div>
      </div>
    </footer>
  );
}
