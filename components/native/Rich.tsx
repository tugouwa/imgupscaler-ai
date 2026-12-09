// Inline renderer for the approved copy: paragraphs split on blank lines,
// [text](href) links and **bold**. Everything else renders as written.
import type { ReactNode } from "react";

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = pattern.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      out.push(
        <a key={`${keyBase}-l${i}`} href={m[2]}>{m[1]}</a>
      );
    } else {
      out.push(<strong key={`${keyBase}-b${i}`}>{m[3]}</strong>);
    }
    last = m.index + m[0].length;
    i++;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Inline only: one run of copy with its links and bold, no wrapping paragraph. */
export function RichInline({ text }: { text: string }) {
  return <>{inline(text, "ri")}</>;
}

export function Rich({ text, className }: { text: string; className?: string }) {
  const paragraphs = text.split(/\n\n+/);
  return (
    <>
      {paragraphs.map((p, i) => (
        <p key={i} className={className}>{inline(p, `${i}`)}</p>
      ))}
    </>
  );
}
