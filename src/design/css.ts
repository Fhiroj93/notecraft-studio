import type { Design, Role, TypeStyle } from "../model/types";
import { stack } from "./fonts";

let ctx: CanvasRenderingContext2D | null | undefined;
/** Where letters stand inside a line box, so writing can rest on the paper's lines. */
function baseline(t: TypeStyle, lh: number): number {
  if (ctx === undefined) { try { ctx = document.createElement("canvas").getContext("2d"); } catch { ctx = null; } }
  let a = t.size * 0.95, d = t.size * 0.3;
  if (ctx) { ctx.font = `${t.italic ? "italic " : ""}${t.weight} ${t.size}px ${stack(t.font)}`; const m = ctx.measureText("Hx"); if (m.fontBoundingBoxAscent) { a = m.fontBoundingBoxAscent; d = m.fontBoundingBoxDescent; } }
  return (lh - a - d) / 2 + a;
}
export interface Metrics { gap: number; line: Record<Role, number>; shift: Record<Role, number>; /** Distance from the top of the text area to the first paper line */ first: number }
export function metrics(d: Design): Metrics {
  const g = d.paper.gap, line = {} as Record<Role, number>, shift = {} as Record<Role, number>, roles = Object.keys(d.type) as Role[];
  for (const r of roles) { const t = d.type[r]; line[r] = d.snap ? g * Math.max(1, Math.ceil((t.size * (r === "body" || r === "definition" || r === "example" ? 1.02 : 1.08)) / g)) : Math.round(t.size * t.lineHeight * 100) / 100; }
  const base = baseline(d.type.body, line.body) - (line.body - g);
  for (const r of roles) shift[r] = d.snap ? Math.round((base + line[r] - g - baseline(d.type[r], line[r])) * 100) / 100 : 0;
  return { gap: g, line, shift, first: base + 4 };
}

/** The whole look of a document as CSS under one class name. Preview, thumbnails and export all use it. */
export function designCss(d: Design, scope: string): string {
  const m = metrics(d), c = d.colors, s = `.${scope}`, sp = d.snap ? m.gap : d.spacing, out: string[] = [];
  out.push(`${s}{--accent:${c.accent};--second:${c.second};--soft:${c.soft};--ink:${c.ink};--muted:${c.muted};--paper:${d.paper.color};--gap:${m.gap}px;--sp:${sp}px;--lh:${m.line.body}px;--slant:${d.hand.on ? -d.hand.slant : 0}deg;color:${c.ink}}`);
  for (const r of Object.keys(d.type) as Role[]) {
    const t = d.type[r];
    out.push(`${s} .r-${r}{font-family:${stack(t.font)};font-size:${t.size}px;font-weight:${t.weight};color:${t.color};line-height:${m.line[r]}px;letter-spacing:${t.letterSpacing}px;word-spacing:${t.wordSpacing}px;text-align:${t.align};text-transform:${t.transform};font-style:${t.italic ? "italic" : "normal"};${t.underline ? "text-decoration:underline;text-underline-offset:.18em;" : ""}--shift:${m.shift[r]}px}`);
  }
  if (d.type.body.align === "justify") out.push(`${s} .r-body.cut{text-align-last:justify}${s} .r-body{hyphens:auto}`);
  if (d.hand.on && d.hand.slant) out.push(`${s} [data-body]{transform:skewX(var(--slant));transform-origin:0 50%}`);
  return out.join("\n");
}
