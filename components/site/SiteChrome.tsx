// The site's shared chrome: one header row and one footer, styled by this
// site's own stylesheet (app/globals.css). Every page renders <SiteHeader />
// above its main and <SiteFooter /> below it; the chrome contract
// (config.nav with aria-current, config.brandLogo, config.footerGroups,
// named links) lives here so no page can drop it. aria-current comes from
// usePathname, so a page need not pass the current path.
"use client";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "../../lib/site-config";

type HeaderProps = { config: SiteConfig; currentPath?: string; route?: unknown };
type FooterProps = { config: SiteConfig };

export function SiteHeader({ config, currentPath }: HeaderProps) {
  const pathname = usePathname();
  const here = currentPath ?? pathname ?? "/";
  const nav: { label: string; href: string }[] = config.nav ?? [];
  return (
    <header className="site-header">
      <div className="shell header-row">
        <a href="/" className="brand-mark" aria-label={`${config.brandName ?? "Image Upscaler"} — home`}>
          {config.brandLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={config.brandLogo} alt="" width={26} height={26} className="brand-logo" />
          ) : null}
          <span>{config.brandName ?? "Image Upscaler"}</span>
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
  const groups = config.footerGroups ?? [];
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
          {config.footerNote ? <p className="footer-note">{config.footerNote}</p> : null}
          <p className="footer-note">© {new Date().getFullYear()} {config.brandName ?? "Image Upscaler"}</p>
        </div>
      </div>
    </footer>
  );
}
