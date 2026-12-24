import { leaves, type Leaf } from "../model/html";
import type { Block } from "../model/types";
import type { Measured } from "./paginate";

/** Measures a rendered block and prepares cutting its text exactly at a line. */
export function measureElement(el: HTMLElement, b: Block): Measured {
  const box = el.getBoundingClientRect(), base: Measured = { height: box.height, topPad: 0, bottomPad: 0, lineHeight: 20, length: 0 };
  if (b.type === "table") {
    const trs = [...el.querySelectorAll<HTMLElement>("tbody > tr")], head = el.querySelector<HTMLElement>("thead"), caption = el.querySelector<HTMLElement>("figcaption")?.offsetHeight ?? 0;
    const rows = trs.map((t) => t.getBoundingClientRect().height); if (rows.length) rows[rows.length - 1] += caption + 2;
    return { ...base, rows, headRow: head?.getBoundingClientRect().height ?? 0, glued: trs.map((_, i) => trs.slice(0, i).some((t, k) => [...t.children].some((c) => k + (c as HTMLTableCellElement).rowSpan > i))) };
  }
  const body = el.querySelector<HTMLElement>("[data-body]"); if (!body) return base;
  const list = leaves(body), n = list.length ? list.at(-1)!.start + list.at(-1)!.length : 0, lh = parseFloat(getComputedStyle(body).lineHeight) || 20, frame = el.querySelector<HTMLElement>("[data-frame]"), cs = frame ? getComputedStyle(frame) : null;
  const top = cs ? parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth) : 0, rb = body.getBoundingClientRect(), range = document.createRange(), memo = new Map<number, { t: number; b: number }>();
  const leafAt = (i: number): Leaf => { let a = 0, z = list.length - 1; while (a < z) { const m = (a + z + 1) >> 1; if (list[m].start <= i) a = m; else z = m - 1; } return list[a]; };
  /** Top and bottom of the line that holds one character. */
  const line = (i: number): { t: number; b: number } => {
    const hit = memo.get(i); if (hit) return hit; let out: { t: number; b: number } | null = null;
    for (let k = i; k < Math.min(n, i + 40) && !out; k++) {
      const l = leafAt(k); let r: DOMRect | undefined;
      if (l.node.nodeType === 3) { range.setStart(l.node, k - l.start); range.setEnd(l.node, k - l.start + 1); const rs = range.getClientRects(); r = rs[rs.length - 1]; } else r = (l.node as HTMLElement).getBoundingClientRect();
      if (r && (r.height || r.width)) { const mid = r.top + r.height / 2; out = { t: Math.min(r.top, mid - lh / 2) - rb.top, b: Math.max(l.node.nodeType === 3 ? 0 : r.bottom - rb.top, mid + lh / 2 - rb.top) }; }
    }
    out ??= { t: rb.height - lh, b: rb.height }; memo.set(i, out); return out;
  };
  const topOf = (i: number) => (i <= 0 ? 0 : i >= n ? rb.height : line(i).t), text = b.type === "paragraph" || b.type === "quote" || b.type === "callout";
  const lineStart = (i: number, from: number) => { const t = line(i).t; let a = from, z = i; while (a < z) { const m = (a + z) >> 1; if (line(m).t >= t - lh * 0.4) z = m; else a = m + 1; } return a; };
  return {
    ...base, topPad: top, bottomPad: Math.max(0, box.bottom - rb.bottom), lineHeight: lh, length: n, rest: (from) => Math.max(0, rb.height - topOf(from)),
    cut: (from, space) => {
      const y0 = topOf(from), find = (limit: number): number | null => { let a = from, z = n; while (a < z) { const m = (a + z) >> 1; if (line(m).b - y0 <= limit + 0.6) a = m + 1; else z = m; } return a >= n ? n : lineStart(a, from); };
      let to = find(space); if (to === null || to <= from) return null; if (to >= n) return { to: n, height: rb.height - y0 };
      if (text) { // At least two lines on each side of the break
        if (rb.height - topOf(to) < lh * 1.5) { const back = find(topOf(to) - y0 - lh * 0.9); if (back !== null && back > from) to = back; else return null; }
        if (from === 0 && topOf(to) - y0 < lh * 1.5) return null;
      }
      return { to, height: topOf(to) - y0 };
    },
  };
}
