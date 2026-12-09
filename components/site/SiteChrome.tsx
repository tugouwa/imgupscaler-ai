// The site's shared chrome: one header row and one footer, built on the
// layout primitives and this site's own stylesheet. Every page renders
// <SiteHeader /> above its main and <SiteFooter /> below it; the chrome
// contract (config.nav with aria-current, config.brandLogo,
// config.footerGroups, named links) lives here so no page can drop it.
import { Header, Footer } from "../Layout";
import type { Route, SiteConfig } from "../../lib/site-config";

type ChromeProps = { route: Route; config: SiteConfig };

type NavItem = { label: string; href: string };
type FooterLink = { label: string; href: string };
type FooterGroup = { title: string; links: FooterLink[] };

function navItems(config: SiteConfig): NavItem[] {
  return (config as unknown as { nav?: NavItem[] }).nav ?? [];
}

function footerGroupItems(config: SiteConfig): FooterGroup[] {
  return (config as unknown as { footerGroups?: FooterGroup[] }).footerGroups ?? [];
}

function footerNoteText(config: SiteConfig): string {
  return (config as unknown as { footerNote?: string }).footerNote ?? "";
}

export function SiteHeader({ route, config }: ChromeProps) {
  const links = navItems(config).map((item) => (
    <a
      key={item.href}
      href={item.href}
      aria-current={route.path === item.href || (item.href === "/" && route.path === "/") ? "page" : undefined}
    >
      {item.label}
    </a>
  ));
  const brand = (
    <a href="/" className="ss-brand" aria-label={`${config.brandName} — home`}>
      {config.brandLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={config.brandLogo} alt="" width={26} height={26} />
      ) : null}
      <span className="ss-brand-name">{config.brandName}</span>
    </a>
  );
  return <Header brand={brand} links={links} menuLabel="Menu" />;
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const note = footerNoteText(config);
  return (
    <Footer
      smallprint={
        <div className="ss-footer-smallprint">
          {note ? <p>{note}</p> : null}
          <p>© {new Date().getFullYear()} {config.brandName}</p>
        </div>
      }
    >
      {footerGroupItems(config).map((group) => (
        <nav className="ss-footer-group" key={group.title} aria-label={group.title}>
          <h2 className="ss-footer-heading">{group.title}</h2>
          <ul className="ss-footer-links">
            {group.links.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </Footer>
  );
}
