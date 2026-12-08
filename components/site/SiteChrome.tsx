// The site's own header and footer. Every page renders SiteHeader + SiteFooter;
// the chrome contract (config.nav with aria-current, brandLogo, footerGroups,
// named links) is checked on the rendered page.
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "@/lib/site-config";
import defaultConfig from "@/lib/site-config.json";

const fallback = defaultConfig as unknown as SiteConfig;

/** Route paths compare without their trailing slash ("/pricing/" === "/pricing"). */
function sameRoute(a: string | undefined, b: string): boolean {
  if (!a) return false;
  const na = a !== "/" && a.endsWith("/") ? a.slice(0, -1) : a;
  const nb = b !== "/" && b.endsWith("/") ? b.slice(0, -1) : b;
  return na === nb;
}

export function BrandMark({ size = 28 }: { size?: number }) {
  // Checkerboard magnifier: the brand lens, drawn in code.
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="chk" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#e2e8e8" />
          <rect width="3" height="3" fill="#c3cecd" />
          <rect x="3" y="3" width="3" height="3" fill="#c3cecd" />
        </pattern>
      </defs>
      <rect x="2" y="2" width="15" height="15" fill="url(#chk)" stroke="#c3cecd" />
      <circle cx="18" cy="18" r="8" fill="#0d7a72" />
      <circle cx="18" cy="18" r="8" fill="none" stroke="#0a5f58" strokeWidth="1.5" />
      <line x1="24" y1="24" x2="27.2" y2="27.2" stroke="#0d7a72" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function SiteHeader({ config: configProp, currentPath }: { config?: SiteConfig; currentPath?: string }) {
  const config = configProp ?? fallback;
  const pathname = usePathname();
  const active = currentPath ?? pathname;
  const links = config.nav ?? [];
  return (
    <header className="site-header">
      <div className="container site-header-row">
        <Link href="/" className="brand" aria-label="Image Upscaler home">
          {config.brandLogo ? (
            <img src={config.brandLogo} alt="" className="brand-logo" width={28} height={28} />
          ) : (
            <BrandMark />
          )}
          <span className="brand-name">{config.brandName}</span>
        </Link>
        <nav aria-label="Main" className="site-nav">
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={sameRoute(active, item.href) ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="site-header-actions">
          <Link href="/contact/" className="link-quiet">Contact</Link>
          <a href="/#browser-upscale" className="btn btn-primary btn-sm">Upscale an image</a>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ config: configProp }: { config?: SiteConfig }) {
  const config = configProp ?? fallback;
  const groups = config.footerGroups ?? [];
  return (
    <footer className="site-footer">
      <div className="container site-footer-grid">
        <div className="site-footer-brand">
          <div className="brand">
            <BrandMark size={24} />
            <span className="brand-name">{config.brandName}</span>
          </div>
          {config.footerNote ? <p className="footer-note">{config.footerNote}</p> : null}
        </div>
        {groups.map((group) => (
          <nav key={group.title} className="footer-group" aria-label={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="container footer-smallprint">
        <p>© {new Date().getFullYear()} {config.brandName}. Free 2x/4x upscaling in your browser; cloud plans add 8x, batches and face enhancement.</p>
      </div>
    </footer>
  );
}
