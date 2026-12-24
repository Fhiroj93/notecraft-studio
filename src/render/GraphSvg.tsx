import { stack } from "../design/fonts";
import { bounds } from "../model/graph";
import type { Design, Graph, GraphEdge, GraphNode } from "../model/types";
import { ellipse, line, polygon, random, rect, seedOf, smooth, textWidth, wrap } from "./rough";

export interface GraphLook { font: string; size: number; ink: string; accent: string; second: string; soft: string; paper: string; sketch: boolean }
export const lookOf = (d: Design): GraphLook => ({ font: d.type.diagram.font, size: d.type.diagram.size, ink: d.type.diagram.color, accent: d.colors.accent, second: d.colors.second, soft: d.colors.soft, paper: d.paper.color, sketch: d.look.diagram === "sketch" });
export const PALETTE = ["#2563eb", "#0f766e", "#b45309", "#be185d", "#6d28d9", "#15803d", "#b91c1c", "#0e7490"];

export function NodeShape({ n, l, branch }: { n: GraphNode; l: GraphLook; branch?: string }) {
  const { x, y, w, h } = n, mind = n.level !== undefined, root = mind && n.level === 0, stroke = n.stroke ?? (branch || l.accent), fill = n.fill ?? (n.shape === "text" ? "none" : root ? l.accent : n.shape === "group" ? "none" : mind && n.level! > 1 ? l.paper : l.soft), r = random(seedOf(n.id)), sw = n.shape === "group" ? 1.2 : 1.6;
  const pts: Record<string, [number, number][]> = { diamond: [[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]], parallelogram: [[x + 18, y], [x + w, y], [x + w - 18, y + h], [x, y + h]], hexagon: [[x + 16, y], [x + w - 16, y], [x + w, y + h / 2], [x + w - 16, y + h], [x + 16, y + h], [x, y + h / 2]], note: [[x, y], [x + w - 16, y], [x + w, y + 16], [x + w, y + h], [x, y + h]] };
  const p = { fill, stroke, strokeWidth: sw, strokeDasharray: n.shape === "group" ? "6 5" : undefined, strokeLinejoin: "round" as const };
  if (n.shape === "text") return null;
  if (n.shape === "actor") return <g stroke={stroke} strokeWidth={2} fill="none" strokeLinecap="round"><circle cx={x + w / 2} cy={y + 13} r={10} fill={fill} /><path d={`M${x + w / 2} ${y + 23}v24M${x + w / 2 - 17} ${y + 32}h34M${x + w / 2} ${y + 47}l-13 19M${x + w / 2} ${y + 47}l13 19`} /></g>;
  if (l.sketch) {
    const pen = n.shape === "circle" || n.shape === "ellipse" || n.shape === "cloud" ? ellipse(x + w / 2, y + h / 2, w / 2, h / 2, r) : pts[n.shape] ? polygon(pts[n.shape], r) : n.shape === "pill" ? ellipse(x + w / 2, y + h / 2, w / 2, h / 2, r) : n.shape === "cylinder" ? ellipse(x + w / 2, y + 9, w / 2, 9, r) + line(x, y + 9, x, y + h - 9, r) + line(x + w, y + 9, x + w, y + h - 9, r) + smooth([x, y + h - 9, x + w * 0.25, y + h - 1, x + w * 0.75, y + h - 1, x + w, y + h - 9]) : rect(x, y, w, h, r);
    const base = n.shape === "circle" || n.shape === "ellipse" || n.shape === "pill" || n.shape === "cloud" ? <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} fill={fill} /> : pts[n.shape] ? <polygon points={pts[n.shape].join(" ")} fill={fill} /> : <rect x={x} y={y} width={w} height={h} fill={fill} />;
    return <g>{base}<path d={pen} fill="none" stroke={stroke} strokeWidth={1.35} strokeLinecap="round" strokeDasharray={p.strokeDasharray} />{n.shape === "class" && <Rules n={n} stroke={stroke} size={l.size} />}</g>;
  }
  if (pts[n.shape]) return <g><polygon points={pts[n.shape].join(" ")} {...p} />{n.shape === "note" && <path d={`M${x + w - 16} ${y}v16h16`} fill="none" stroke={stroke} strokeWidth={sw} />}</g>;
  if (n.shape === "circle" || n.shape === "ellipse") return <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} {...p} />;
  if (n.shape === "cylinder") return <g><path d={`M${x} ${y + 9}v${h - 18}a${w / 2} 9 0 0 0 ${w} 0v${-(h - 18)}`} {...p} /><ellipse cx={x + w / 2} cy={y + 9} rx={w / 2} ry={9} {...p} /></g>;
  if (n.shape === "cloud") return <path d={`M${x + w * 0.22} ${y + h * 0.85}a${w * 0.17} ${h * 0.26} 0 0 1 ${-w * 0.03} ${-h * 0.5}a${w * 0.2} ${h * 0.33} 0 0 1 ${w * 0.34} ${-h * 0.18}a${w * 0.17} ${h * 0.26} 0 0 1 ${w * 0.27} ${h * 0.2}a${w * 0.15} ${h * 0.25} 0 0 1 ${w * 0.02} ${h * 0.48}z`} {...p} />;
  return <g><rect x={x} y={y} width={w} height={h} rx={n.shape === "pill" ? h / 2 : n.shape === "rounded" ? 9 : n.shape === "group" ? 10 : 2} {...p} />{n.shape === "class" && <Rules n={n} stroke={stroke} size={l.size} />}</g>;
}
/** A line with only dashes in a class box is a divider. */
const Rules = ({ n, stroke, size }: { n: GraphNode; stroke: string; size: number }) => <>{n.text.split("\n").map((t, i) => (/^-{2,}$/.test(t.trim()) ? <path key={i} d={`M${n.x} ${n.y + 11 + (i + 0.5) * size * 1.4}h${n.w}`} stroke={stroke} strokeWidth={1.2} /> : null))}</>;

export function NodeText({ n, l }: { n: GraphNode; l: GraphLook }) {
  const root = n.level === 0, size = root ? l.size * 1.12 : l.size, bold = root || n.shape === "group", font = `${bold ? 700 : 400} ${size}px ${stack(l.font)}`, dark = n.fill ? isDark(n.fill) : root ? isDark(l.accent) : false, color = n.color ?? (dark ? "#ffffff" : l.ink), lh = size * 1.28, style = { fontFamily: stack(l.font), fontSize: size, fontWeight: bold ? 700 : 400 };
  if (n.shape === "class") return <g style={style} fill={color}>{n.text.split("\n").map((t, i) => (/^-{2,}$/.test(t.trim()) ? null : <text key={i} x={i === 0 ? n.x + n.w / 2 : n.x + 10} y={n.y + 11 + (i + 0.5) * size * 1.4 + size * 0.34} textAnchor={i === 0 ? "middle" : "start"} fontWeight={i === 0 ? 700 : 400} fontSize={i === 0 ? size : size * 0.92}>{t}</text>))}</g>;
  const pad = n.shape === "diamond" ? n.w * 0.33 : n.shape === "circle" ? n.w * 0.16 : n.shape === "parallelogram" || n.shape === "hexagon" ? 44 : 18, lines = wrap(n.text, font, Math.max(30, n.w - pad)), cy = n.shape === "group" ? n.y + 19 : n.shape === "actor" ? n.y + n.h - 10 : n.y + n.h / 2 + (n.shape === "cylinder" ? 6 : 0);
  return <text style={style} fill={color} textAnchor="middle">{lines.map((t, i) => <tspan key={i} x={n.x + n.w / 2} y={cy + (i - (lines.length - 1) / 2) * lh + size * 0.34}>{t}</tspan>)}</text>;
}
export function isDark(c: string): boolean { const m = /^#([0-9a-f]{6}|[0-9a-f]{3})/i.exec(c); if (!m) return false; const h = m[1].length === 3 ? [...m[1]].map((x) => x + x).join("") : m[1], [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); return r * 0.299 + g * 0.587 + b * 0.114 < 140; }

type P = [number, number];
/** Where a line from the center of a box towards a point leaves the box. */
function edgeOf(n: GraphNode, to: P): P {
  const cx = n.x + n.w / 2, cy = n.y + n.h / 2, dx = to[0] - cx, dy = to[1] - cy; if (!dx && !dy) return [cx, cy];
  const k = n.shape === "diamond" ? 1 / (Math.abs(dx) / (n.w / 2) + Math.abs(dy) / (n.h / 2)) : n.shape === "circle" || n.shape === "ellipse" ? 1 / Math.hypot(dx / (n.w / 2), dy / (n.h / 2)) : Math.min(dx ? n.w / 2 / Math.abs(dx) : 1e9, dy ? n.h / 2 / Math.abs(dy) : 1e9);
  return [cx + dx * k, cy + dy * k];
}
export function route(g: Graph, e: GraphEdge, a: GraphNode, b: GraphNode): { d: string; mid: P; end: P; endFrom: P; start: P; startFrom: P } {
  const ca: P = [a.x + a.w / 2, a.y + a.h / 2], cb: P = [b.x + b.w / 2, b.y + b.h / 2];
  if (a.id === b.id) { const x = a.x + a.w, y = ca[1]; return { d: `M${x} ${y - 9}C${x + 42} ${y - 34} ${x + 42} ${y + 34} ${x} ${y + 9}`, mid: [x + 44, y], end: [x, y + 9], endFrom: [x + 26, y + 26], start: [x, y - 9], startFrom: [x + 26, y - 26] }; }
  if (g.kind === "mindmap") { const s = cb[0] > ca[0] ? 1 : -1, p: P = [s > 0 ? a.x + a.w : a.x, ca[1]], q: P = [s > 0 ? b.x : b.x + b.w, cb[1]], m = (p[0] + q[0]) / 2; return { d: `M${p}C${m} ${p[1]} ${m} ${q[1]} ${q}`, mid: [m, (p[1] + q[1]) / 2], end: q, endFrom: [m, q[1]], start: p, startFrom: [m, p[1]] }; }
  const pair = g.edges.some((o) => o.from === e.to && o.to === e.from && o.id !== e.id), shift = pair ? (e.from < e.to ? 1 : -1) * 14 : 0;
  if (g.route === "straight" || g.route === "curved") {
    const p = edgeOf(a, cb), q = edgeOf(b, ca), nx = -(q[1] - p[1]), ny = q[0] - p[0], len = Math.hypot(nx, ny) || 1, bend = g.route === "curved" ? len * 0.12 + Math.abs(shift) : shift, c: P = [(p[0] + q[0]) / 2 + (nx / len) * bend, (p[1] + q[1]) / 2 + (ny / len) * bend];
    return bend ? { d: `M${p}Q${c} ${q}`, mid: [(p[0] + q[0] + 2 * c[0]) / 4, (p[1] + q[1] + 2 * c[1]) / 4], end: q, endFrom: c, start: p, startFrom: c } : { d: `M${p}L${q}`, mid: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], end: q, endFrom: p, start: p, startFrom: q };
  }
  const down = b.y - (a.y + a.h), up = a.y - (b.y + b.h), right = b.x - (a.x + a.w), left = a.x - (b.x + b.w), tb = g.direction === "TB" ? down >= 12 || (up < 12 && right < 12 && left < 12) : down >= 12 && right < 12 && left < 12;
  let p: P, q: P, via: P[];
  if (tb) { p = [ca[0] + shift, a.y + a.h]; q = [cb[0] + shift, b.y]; const m = (p[1] + q[1]) / 2; via = Math.abs(p[0] - q[0]) < 2 ? [] : [[p[0], m], [q[0], m]]; }
  else if (right >= 12) { p = [a.x + a.w, ca[1] + shift]; q = [b.x, cb[1] + shift]; const m = (p[0] + q[0]) / 2; via = Math.abs(p[1] - q[1]) < 2 ? [] : [[m, p[1]], [m, q[1]]]; }
  else if (up >= 12) { // Going back up: leave from the side so the line doesn't cross the boxes in between.
    const side = ca[0] <= cb[0] ? Math.min(a.x, b.x) - 24 : Math.max(a.x + a.w, b.x + b.w) + 24, l = ca[0] <= cb[0]; p = [l ? a.x : a.x + a.w, ca[1]]; q = [l ? b.x : b.x + b.w, cb[1]]; via = [[side, p[1]], [side, q[1]]]; }
  else { p = [a.x, ca[1] + shift]; q = [b.x + b.w, cb[1] + shift]; const m = (p[0] + q[0]) / 2; via = Math.abs(p[1] - q[1]) < 2 ? [] : [[m, p[1]], [m, q[1]]]; }
  const all = [p, ...via, q]; let d = `M${p}`;
  for (let i = 1; i < all.length - 1; i++) { const [u, v, w] = [all[i - 1], all[i], all[i + 1]], r = Math.min(8, Math.hypot(v[0] - u[0], v[1] - u[1]) / 2, Math.hypot(w[0] - v[0], w[1] - v[1]) / 2), t = (s: P): P => { const n = Math.hypot(s[0] - v[0], s[1] - v[1]) || 1; return [v[0] + ((s[0] - v[0]) / n) * r, v[1] + ((s[1] - v[1]) / n) * r]; }; d += `L${t(u)}Q${v} ${t(w)}`; }
  const mid: P = via.length ? [(via[0][0] + via[1][0]) / 2, (via[0][1] + via[1][1]) / 2] : [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  return { d: d + `L${q}`, mid, end: q, endFrom: all.at(-2)!, start: p, startFrom: all[1] };
}
const head = (tip: P, from: P): string => { const a = Math.atan2(tip[1] - from[1], tip[0] - from[0]), s = 9.5; return `M${tip}L${tip[0] - s * Math.cos(a - 0.42)} ${tip[1] - s * Math.sin(a - 0.42)}L${tip[0] - s * Math.cos(a + 0.42)} ${tip[1] - s * Math.sin(a + 0.42)}z`; };
export function EdgeLine({ g, e, l, by, color }: { g: Graph; e: GraphEdge; l: GraphLook; by: Map<string, GraphNode>; color?: string }) {
  const a = by.get(e.from), b = by.get(e.to); if (!a || !b) return null;
  const r = route(g, e, a, b), c = e.color ?? color ?? (g.kind === "mindmap" ? l.accent : l.ink), arrow = e.arrow ?? "end", size = l.size * 0.86, width = e.label ? wrapWidth(e.label, size, l.font) + 10 : 0;
  return <g><path d={r.d} fill="none" stroke={c} strokeWidth={g.kind === "mindmap" ? Math.max(1.4, 3.2 - (b.level ?? 1) * 0.7) : 1.6} strokeDasharray={e.dashed ? "6 5" : undefined} strokeLinecap="round" />{arrow !== "none" && <path d={head(r.end, r.endFrom)} fill={c} />}{arrow === "both" && <path d={head(r.start, r.startFrom)} fill={c} />}
    {e.label && <g><rect x={r.mid[0] - width / 2} y={r.mid[1] - size * 0.75} width={width} height={size * 1.5} fill={l.paper} rx={3} /><text x={r.mid[0]} y={r.mid[1] + size * 0.34} textAnchor="middle" style={{ fontFamily: stack(l.font), fontSize: size }} fill={l.ink}>{e.label}</text></g>}</g>;
}
const wrapWidth = (t: string, size: number, font: string) => textWidth(t, `400 ${size}px ${stack(font)}`);
/** Mind map branches get their own color, passed down to every child. */
export function branchColors(g: Graph, l: GraphLook): Map<string, string> {
  const out = new Map<string, string>(); if (g.kind !== "mindmap") return out;
  const root = g.nodes.find((n) => n.level === 0), pal = [l.accent, l.second, ...PALETTE.filter((c) => c !== l.accent && c !== l.second)], go = (id: string, c: string) => { if (out.has(id)) return; out.set(id, c); g.edges.filter((e) => e.from === id).forEach((e) => go(e.to, c)); };
  if (root) { out.set(root.id, l.accent); g.edges.filter((e) => e.from === root.id).forEach((e, i) => go(e.to, pal[(i + 1) % pal.length])); } return out;
}
export function GraphBody({ g, l }: { g: Graph; l: GraphLook }) {
  const by = new Map(g.nodes.map((n) => [n.id, n])), colors = branchColors(g, l), order = [...g.nodes].sort((a, b) => Number(b.shape === "group") - Number(a.shape === "group"));
  return <>{order.filter((n) => n.shape === "group").map((n) => <g key={n.id}><NodeShape n={n} l={l} /><NodeText n={n} l={l} /></g>)}{g.edges.map((e) => <EdgeLine key={e.id} g={g} e={e} l={l} by={by} color={colors.get(e.to)} />)}{order.filter((n) => n.shape !== "group").map((n) => <g key={n.id}><NodeShape n={n} l={l} branch={colors.get(n.id)} /><NodeText n={n} l={l} /></g>)}</>;
}
/** The boxes plus everything lines and labels need around them. */
function extent(g: Graph, l: GraphLook) {
  const b = bounds(g); let x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h; const by = new Map(g.nodes.map((n) => [n.id, n]));
  for (const e of g.edges) { const p = by.get(e.from), q = by.get(e.to); if (!p || !q) continue; const m = route(g, e, p, q).mid, w = e.label ? wrapWidth(e.label, l.size * 0.86, l.font) / 2 + 6 : 3; x0 = Math.min(x0, m[0] - w); x1 = Math.max(x1, m[0] + w); y0 = Math.min(y0, m[1] - 10); y1 = Math.max(y1, m[1] + 10); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
export default function GraphSvg({ graph, look, maxWidth, maxHeight, title }: { graph: Graph; look: GraphLook; maxWidth: number; maxHeight: number; title?: string }) {
  const b = extent(graph, look), pad = graph.edges.length ? 8 : 2, w = b.w + pad * 2, h = b.h + pad * 2, k = Math.min(1, maxWidth / w, maxHeight / h);
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox={`${b.x - pad} ${b.y - pad} ${w} ${h}`} width={w * k} height={h * k} role="img" aria-label={title || `Diagram: ${graph.nodes.map((n) => n.text).join(", ")}`}><GraphBody g={graph} l={look} /></svg>;
}
