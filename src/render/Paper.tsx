import { memo } from "react";
import type { Design } from "../model/types";
import { line, random } from "./rough";
import type { Metrics } from "../design/css";

let noise = "";
/** Paper grain, made once. It is faint on purpose, so text stays easy to read. */
function grain(): string { if (noise || typeof document === "undefined") return noise; const c = document.createElement("canvas"); c.width = c.height = 180; const x = c.getContext("2d"); if (!x) return ""; const d = x.createImageData(180, 180), r = random(7); for (let i = 0; i < d.data.length; i += 4) { const v = r(); d.data[i] = 90; d.data[i + 1] = 75; d.data[i + 2] = 50; d.data[i + 3] = v > 0.6 ? v * 26 : 0; } x.putImageData(d, 0, 0); return (noise = c.toDataURL()); }

export default memo(function Paper({ d, m, w, h, index, image }: { d: Design; m: Metrics; w: number; h: number; index: number; image?: string }) {
  const p = d.paper, pg = d.page, g = p.gap, even = pg.mirror && index % 2 === 1, left = even ? pg.right : pg.left, right = even ? pg.left : pg.right, lined = ["ruled", "college", "wide", "narrow", "spiral", "legal", "assignment", "exam"].includes(p.kind) || (p.kind === "cornell" && d.snap);
  // Lines start where the writing sits, then continue up and down to the edges.
  const first = d.snap ? pg.top + m.first : pg.top, top = p.kind === "assignment" ? 122 : p.kind === "exam" ? 96 : Math.max(g * 1.6, first - g * 1.05), rows: number[] = []; for (let y = first - Math.floor((first - top) / g) * g; y < h - 24; y += g) if (y > top - 1) rows.push(y);
  const grid = (step: number, off = 0) => { let s = ""; for (let x = off % step; x < w; x += step) s += `M${x} 0V${h}`; for (let y = (d.snap ? first : 0) % step; y < h; y += step) s += `M0 ${y}H${w}`; return s; };
  const soft = { stroke: p.lineColor, fill: "none" }, lab = { fontFamily: "var(--ui, sans-serif)", fontSize: 11, fill: "#7b8794" }, r = random(index + 11);
  return <svg className="nc-paper" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><rect width={w} height={h} fill={p.color} />
    {p.kind === "image" && image && <image href={image} width={w} height={h} preserveAspectRatio="xMidYMid slice" />}
    {lined && <path d={rows.map((y) => `M0 ${y.toFixed(1)}H${w}`).join("")} {...soft} strokeWidth={1} />}
    {(p.kind === "grid" || p.kind === "coordinate") && <path d={grid(g)} {...soft} strokeWidth={0.8} />}
    {p.kind === "graph" && <><path d={grid(g / 5)} {...soft} strokeWidth={0.35} strokeOpacity={0.75} /><path d={grid(g)} {...soft} strokeWidth={1} /></>}
    {p.kind === "coordinate" && <path d={`M${Math.round(w / 2 / g) * g} 0V${h}M0 ${Math.round(h / 2 / g) * g}H${w}`} stroke="#5b6b82" strokeWidth={1.4} fill="none" />}
    {p.kind === "dots" && (() => { let s = ""; for (let y = (d.snap ? first : g) % g; y < h; y += g) for (let x = g / 2; x < w; x += g) s += `M${x} ${y.toFixed(1)}h.01`; return <path d={s} {...soft} strokeWidth={1.9} strokeLinecap="round" />; })()}
    {p.margin && <path d={`M${left - 14} 0V${h}`} stroke={p.marginColor} strokeWidth={1.2} fill="none" />}
    {p.kind === "legal" && <><rect width={w} height={34} fill="#b9473f" /><path d={`M${left - 10} 34V${h}`} stroke={p.marginColor} strokeWidth={1.2} /></>}
    {p.kind === "spiral" && Array.from({ length: Math.floor((h - 40) / 36) }, (_, i) => <g key={i} transform={`translate(0 ${38 + i * 36})`}><circle cx={34} cy={0} r={6} fill="#dfe5ea" stroke="#b5bfc8" /><path d="M34 -1C22 -11 4 -9 -3 1M34 2C22 -7 4 -5 -3 5" stroke="#7f8b96" strokeWidth={2} fill="none" /></g>)}
    {p.kind === "assignment" && <g><path d={`M0 118H${w}`} stroke={p.marginColor} strokeWidth={1.3} />{([["Name", left, w * 0.42], ["Class", w * 0.58, w - right - 20], ["Subject", left, w * 0.42], ["Date", w * 0.58, w - right - 20]] as const).map(([t, a, b], i) => <g key={t}><text x={a} y={50 + (i > 1 ? 36 : 0)} style={lab}>{t}</text><path d={`M${a + 48} ${53 + (i > 1 ? 36 : 0)}H${b}`} stroke="#a9b4c0" /></g>)}</g>}
    {p.kind === "exam" && <g><path d={`M${left - 16} 0V${h}M${w - right + 14} 0V${h}M0 92H${w}`} stroke="#8f9cab" strokeWidth={1.1} /><text x={left - 26} y={82} textAnchor="end" style={lab}>Q. no.</text><text x={w - right + 26} y={82} style={lab}>Marks</text><text x={left} y={44} style={lab}>Roll number</text><path d={`M${left + 74} 47H${w * 0.5}`} stroke="#a9b4c0" /><text x={w * 0.56} y={44} style={lab}>Date</text><path d={`M${w * 0.56 + 34} 47H${w - right}`} stroke="#a9b4c0" /></g>}
    {p.kind === "cornell" && (() => { const x = left + pg.cue - 8, y = h - pg.bottom - 118, t = pg.top - 16; return <g><path d={d.look.callout === "sketch" ? line(x, t, x, y, r) + line(left - 14, y, w - right + 14, y, r) + line(left - 14, t, w - right + 14, t, r) : `M${x} ${t}V${y}M${left - 14} ${y}H${w - right + 14}M${left - 14} ${t}H${w - right + 14}`} stroke={p.margin ? p.marginColor : p.lineColor} strokeWidth={1.4} fill="none" /><text x={left} y={y + 17} style={lab}>Summary</text></g>; })()}
    {p.kind === "stationery" && <g fill="none" stroke={p.lineColor}><rect x={22} y={22} width={w - 44} height={h - 44} rx={16} strokeWidth={2} /><rect x={29} y={29} width={w - 58} height={h - 58} rx={11} strokeWidth={0.8} />{[[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`} fill={p.lineColor} stroke="none">{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={0} cy={-7} rx={4} ry={7} transform={`rotate(${a})`} />)}<circle r={3.4} fill={p.color} /></g>)}</g>}
    {pg.border !== "none" && (pg.border === "sketch" ? <path d={line(20, 20, w - 20, 20, r) + line(w - 20, 20, w - 20, h - 20, r) + line(w - 20, h - 20, 20, h - 20, r) + line(20, h - 20, 20, 20, r)} stroke={pg.borderColor} strokeWidth={1.6} fill="none" /> : <g fill="none" stroke={pg.borderColor}><rect x={20} y={20} width={w - 40} height={h - 40} strokeWidth={1.4} />{pg.border === "double" && <rect x={25} y={25} width={w - 50} height={h - 50} strokeWidth={0.8} />}</g>)}
    {p.texture > 0 && <foreignObject width={w} height={h}><div style={{ width: w, height: h, opacity: p.texture, backgroundImage: `url(${grain()})` }} /></foreignObject>}
  </svg>;
});
