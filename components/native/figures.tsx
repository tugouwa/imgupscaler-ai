// Code-drawn diagrams for the pricing and comparison pages: small inline-SVG
// figures that give every screen of the long read something the eye can land
// on (no stock photography, no facts that the surrounding copy doesn't
// already state once). Each is a <figure> with role="img" text and a
// caption; colour comes from the site's own CSS variables so the figures
// follow the palette without page-local styles.
import type { ReactNode } from "react";

const label = "font-size: 12.5px; font-weight: 600;";
const sub = "font-size: 11.5px; font-weight: 400;";

function Box({ x, y, w, h, children, accent }: {
  x: number; y: number; w: number; h: number; children: ReactNode; accent?: boolean;
}) {
  return (
    <g>
      <rect
        x={x} y={y} width={w} height={h} rx={10}
        style={{
          fill: accent ? "var(--accent, currentColor)" : "var(--surface-alt, none)",
          stroke: accent ? "none" : "var(--border, currentColor)",
          strokeWidth: 1,
        }}
      />
      <text
        x={x + w / 2} y={y + h / 2} textAnchor="middle" dominantBaseline="central"
        style={{ ...css(label), fill: accent ? "var(--on-accent, white)" : "var(--text, currentColor)" }}
      >
        {children}
      </text>
    </g>
  );
}

function Arrow({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  return (
    <g style={{ stroke: "var(--border, currentColor)", strokeWidth: 1.5 }} fill="none">
      <line x1={x1} y1={y1} x2={x2 - 6} y2={y2} />
      <path d={`M ${x2} ${y2} l -8 -4 l 0 8 Z`} style={{ fill: "var(--border, currentColor)", stroke: "none" }} />
    </g>
  );
}

function LaneTag({ x, y, children, accent }: { x: number; y: number; children: ReactNode; accent?: boolean }) {
  return (
    <text x={x} y={y} textAnchor="start" style={{ ...css(sub), fontWeight: 700, fill: accent ? "var(--accent, currentColor)" : "var(--text-quiet, currentColor)" }}>
      {children}
    </text>
  );
}

function css(text: string): Record<string, string> {
  const style: Record<string, string> = {};
  for (const part of text.split(";")) {
    const [k, v] = part.split(":");
    if (k && v) style[k.trim()] = v.trim();
  }
  return style;
}

function Figure({ svg, caption }: { svg: ReactNode; caption: ReactNode }) {
  return (
    <figure className="ss-figure">
      {svg}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/* Pricing, FAQ aside: the billing period from first charge to stopping. */
export function BillingFlowFigure() {
  const rows: string[] = [
    "First month: intro rate",
    "Credits refill each month",
    "Pause or stop when you want",
    "Features stay to the period's end",
    "Refunds under the refund terms",
  ];
  const w = 320, h = rows.length * 58 + 8;
  return (
    <Figure
      caption="A billing period, from first charge to stopping"
      svg={
        <svg viewBox={`0 0 ${w} ${h}`} width={w} role="img" aria-label="Flow: first month at the intro rate, credits refill each month, you can pause or stop when you want, features stay to the period's end, refunds follow the refund terms.">
          {rows.map((row, index) => {
            const y = index * 58;
            return (
              <g key={row}>
                <Box x={40} y={y} w={240} h={44} accent={index === 0}>{row}</Box>
                {index < rows.length - 1 ? <Arrow x1={160} y1={y + 44} x2={160} y2={y + 58} /> : null}
              </g>
            );
          })}
        </svg>
      }
    />
  );
}

/* Comparison, privacy: the two lanes your image can take. */
export function LaneFigure() {
  const w = 720, h = 196;
  return (
    <Figure
      caption="Two lanes to one result: this one never sends your pixels anywhere"
      svg={
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Diagram of two lanes. This site: your image, upscaled in your browser, download. Paid cloud tools: your image, uploaded, cloud server, result.">
          <LaneTag x={0} y={16} accent>This site</LaneTag>
          <Box x={0} y={28} w={170} h={44}>Your image</Box>
          <Arrow x1={170} y1={50} x2={214} y2={50} />
          <Box x={214} y={28} w={250} h={44} accent>Upscaled in your browser</Box>
          <Arrow x1={464} y1={50} x2={508} y2={50} />
          <Box x={508} y={28} w={130} h={44}>Download</Box>
          <LaneTag x={0} y={124}>Paid cloud tools</LaneTag>
          <Box x={0} y={136} w={170} h={44}>Your image</Box>
          <Arrow x1={170} y1={158} x2={214} y2={158} />
          <Box x={214} y={136} w={150} h={44}>Uploaded</Box>
          <Arrow x1={364} y1={158} x2={408} y2={158} />
          <Box x={408} y={136} w={170} h={44}>Cloud server</Box>
          <Arrow x1={578} y1={158} x2={608} y2={158} />
          <Box x={608} y={136} w={90} h={44}>Result</Box>
        </svg>
      }
    />
  );
}

/* Comparison, free limits: the two paths to the same download. */
export function PathFigure() {
  const w = 720, h = 196;
  return (
    <Figure
      caption="Two paths to the same download"
      svg={
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Diagram of two paths. This site: drop a photo, pick the scale, download. Cloud tools' free lanes: an ad, a sign-up, a queue, a watermarked preview, pay to remove it.">
          <LaneTag x={0} y={16} accent>This site</LaneTag>
          <Box x={0} y={28} w={180} h={44}>Drop a photo</Box>
          <Arrow x1={180} y1={50} x2={224} y2={50} />
          <Box x={224} y={28} w={180} h={44} accent>Pick the scale</Box>
          <Arrow x1={404} y1={50} x2={448} y2={50} />
          <Box x={448} y={28} w={160} h={44}>Download</Box>
          <LaneTag x={0} y={124}>Cloud tools' free lanes</LaneTag>
          <Box x={0} y={136} w={100} h={44}>An ad</Box>
          <Arrow x1={100} y1={158} x2={124} y2={158} />
          <Box x={124} y={136} w={130} h={44}>A sign-up</Box>
          <Arrow x1={254} y1={158} x2={278} y2={158} />
          <Box x={278} y={136} w={110} h={44}>A queue</Box>
          <Arrow x1={388} y1={158} x2={412} y2={158} />
          <Box x={412} y={136} w={190} h={44}>A watermarked preview</Box>
          <Arrow x1={602} y1={158} x2={626} y2={158} />
          <Box x={626} y={136} w={94} h={44}>Pay to remove</Box>
        </svg>
      }
    />
  );
}

/* Comparison, quality: what to look at up close. */
export function CheckFigure() {
  const items: Array<[string, string]> = [
    ["Edges", "usually hold up"],
    ["Fine texture", "look closely"],
    ["Faces", "judge them"],
  ];
  const w = 720, h = 96;
  return (
    <Figure
      caption="What to look at up close before you save"
      svg={
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Diagram of three things to check up close: edges, which usually hold up; fine texture, where you look closely; faces, which you judge.">
          {items.map(([title, note], index) => (
            <g key={title}>
              <Box x={index * 246} y={8} w={228} h={64}>{title}</Box>
              <text x={index * 246 + 114} y={86} textAnchor="middle" style={{ ...css(sub), fill: "var(--text-quiet, currentColor)" }}>{note}</text>
            </g>
          ))}
        </svg>
      }
    />
  );
}

/* Comparison, refund & support: what happens after a charge. */
export function RefundFigure() {
  const w = 720, h = 92;
  return (
    <Figure
      caption="If a charge goes wrong, this is the path"
      svg={
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Diagram of the path after a charge goes wrong: the charge, the contact form, a refund under the terms.">
          <Box x={0} y={14} w={220} h={48}>A charge you question</Box>
          <Arrow x1={220} y1={38} x2={264} y2={38} />
          <Box x={264} y={14} w={200} h={48} accent>The contact form</Box>
          <Arrow x1={464} y1={38} x2={508} y2={38} />
          <Box x={508} y={14} w={212} h={48}>A refund under the terms</Box>
        </svg>
      }
    />
  );
}
