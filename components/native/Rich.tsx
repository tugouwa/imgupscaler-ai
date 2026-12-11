import type { ReactNode } from "react";

// Renders the approved copy's markdown-lite: paragraphs separated by blank
// lines; **strong**, *em*, `code` and [text](href) inside a line. The copy in
// content/*.json is the site's own approved text, so the links it carries are
// this site's own routes.

const TOKEN = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;

function inline(text: string, keyBase: string): ReactNode[] {
  return text
    .split(TOKEN)
    .filter((part) => part !== undefined && part !== "")
    .map((part, i) => {
      const key = `${keyBase}-${i}`;
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        return <strong key={key}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
        return <code key={key}>{part.slice(1, -1)}</code>;
      }
      if (part.startsWith("[")) {
        const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
        if (m) {
          return (
            <a key={key} href={m[2]}>
              {m[1]}
            </a>
          );
        }
      }
      if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
        return <em key={key}>{part.slice(1, -1)}</em>;
      }
      return <span key={key}>{part}</span>;
    });
}

export function RichInline({ text }: { text: string }): ReactNode {
  return <>{inline(text, "ri")}</>;
}

export function Rich({ text, className }: { text: string; className?: string }) {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  return (
    <>
      {paragraphs.map((p, i) => (
        <p key={i} className={className}>
          {inline(p, `rp-${i}`)}
        </p>
      ))}
    </>
  );
}
