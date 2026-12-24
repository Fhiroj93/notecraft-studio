/** Hand-drawn lines. The same seed always gives the same wobble, so preview and export match. */
export function random(seed: number): () => number { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const seedOf = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const f = (n: number) => Math.round(n * 10) / 10;
export function line(x1: number, y1: number, x2: number, y2: number, r: () => number, amount = 1.6): string {
  const len = Math.hypot(x2 - x1, y2 - y1), k = Math.min(amount, len / 22), j = () => (r() - 0.5) * 2 * k, once = () => { const a = 0.3 + r() * 0.2, b = 0.6 + r() * 0.2; return `M${f(x1 + j())} ${f(y1 + j())}C${f(x1 + (x2 - x1) * a + j() * 1.6)} ${f(y1 + (y2 - y1) * a + j() * 1.6)} ${f(x1 + (x2 - x1) * b + j() * 1.6)} ${f(y1 + (y2 - y1) * b + j() * 1.6)} ${f(x2 + j())} ${f(y2 + j())}`; };
  return once() + once();
}
export const polygon = (p: [number, number][], r: () => number) => p.map(([x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return line(x, y, a, b, r); }).join("");
export const rect = (x: number, y: number, w: number, h: number, r: () => number) => polygon([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], r);
export function ellipse(cx: number, cy: number, rx: number, ry: number, r: () => number): string {
  const loop = () => { const n = 9, off = r() * 6.28, p = Array.from({ length: n + 1 }, (_, i) => { const a = off + (i / n) * 6.5, k = 1 + (r() - 0.5) * 0.045; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; }); return smooth(p.flat()); };
  return loop() + loop();
}
/** A soft curve through points given as x, y, x, y. */
export function smooth(p: number[]): string {
  if (p.length < 4) return p.length ? `M${f(p[0])} ${f(p[1])}l.1 0` : "";
  let d = `M${f(p[0])} ${f(p[1])}`; const n = p.length / 2, at = (i: number) => { const k = Math.max(0, Math.min(n - 1, i)) * 2; return [p[k], p[k + 1]]; };
  for (let i = 0; i < n - 1; i++) { const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`; }
  return d;
}
let ctx: CanvasRenderingContext2D | null | undefined; const cache = new Map<string, number>();
export function textWidth(text: string, font: string): number {
  const k = font + "|" + text; let w = cache.get(k); if (w !== undefined) return w;
  if (ctx === undefined) try { ctx = document.createElement("canvas").getContext("2d"); } catch { ctx = null; }
  if (ctx) { ctx.font = font; w = ctx.measureText(text).width; } else w = text.length * 8;
  if (cache.size > 6000) cache.clear(); cache.set(k, w); return w;
}
export const forgetWidths = () => cache.clear();
export function wrap(text: string, font: string, max: number): string[] {
  return text.split("\n").flatMap((l) => { const out: string[] = []; let cur = ""; for (const w of l.split(/(?<=\s|[-/])/)) { if (cur && textWidth((cur + w).trimEnd(), font) > max) { out.push(cur.trimEnd()); cur = w; } else cur += w; } out.push(cur.trimEnd()); return out; });
}
