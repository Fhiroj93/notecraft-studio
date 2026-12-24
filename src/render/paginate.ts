import type { Block, CalloutKind } from "../model/types";

/** What the layout needs to know about a block. The browser measures it; tests use made-up numbers. */
export interface Measured {
  height: number;
  /** Space that continued boxes need above their text. */
  topPad: number; bottomPad: number; lineHeight: number;
  /** Text that starts at `from` and must fit in `space`. Returns where to cut and how tall that part is. */
  cut?: (from: number, space: number) => { to: number; height: number } | null;
  /** Height of the text from a position to the end. */
  rest?: (from: number) => number;
  length: number;
  rows?: number[]; headRow?: number; /** Rows that must stay with the one before, because a cell spans both */ glued?: boolean[];
}
export interface Fragment { block: Block; from: number; to: number; rowFrom?: number; rowTo?: number; first: boolean; last: boolean; space: number; height: number; y: number; /** Figures may be drawn a little smaller to use the rest of a page */ fit?: number }
export interface Frame { x: number; y: number; w: number; h: number; items: Fragment[] }
export interface PageBox { index: number; frames: Frame[]; cues: Fragment[]; summary?: Fragment; cover?: Block; blank?: boolean }
export interface Issue { page: number; block?: string; kind: "overflow" | "gap" | "cue" | "empty" | "asset" | "font" | "small" | "math" | "float" | "contrast"; text: string; fix?: string }
export interface LayoutSettings { frames: { x: number; y: number; w: number; h: number }[]; gap: number; snap: boolean; spacing: number; cornell: boolean; summaryHeight: number }

const CUES = new Set<CalloutKind>(["cue", "keywords", "question"]);
export const isCue = (b: Block, cornell: boolean) => cornell && b.type === "callout" && CUES.has(b.kind);

/** Space above a block. Headings get more, so they clearly belong to what follows. */
export function spaceBefore(b: Block, prev: Block | undefined, s: Pick<LayoutSettings, "snap" | "gap" | "spacing">): number {
  if (!prev) return 0;
  if (b.style?.spaceBefore !== undefined) return s.snap ? Math.round(b.style.spaceBefore / s.gap) * s.gap : b.style.spaceBefore;
  const solid = (x: Block) => !["heading", "paragraph", "list", "quote"].includes(x.type);
  if (s.snap) return b.type === "heading" ? (b.level < 3 && prev.type !== "heading" ? s.gap : 0) : solid(b) || solid(prev) ? s.gap * (prev.type === "heading" && b.type !== "callout" ? 0 : 1) : 0;
  if (b.type === "heading") return Math.round(s.spacing * (prev.type === "heading" ? 0.7 : [0, 2, 1.8, 1.4, 1.2][b.level]));
  if (prev.type === "heading") return Math.round(s.spacing * 0.6);
  return s.spacing;
}

export function paginate(blocks: Block[], measure: (b: Block) => Measured | undefined, s: LayoutSettings): { pages: PageBox[]; issues: Issue[] } {
  const pages: PageBox[] = [], issues: Issue[] = [], tidy = (h: number) => (s.snap ? Math.ceil((h - 1.5) / s.gap) * s.gap : h), EPS = 0.75;
  let page!: PageBox, fi = 0, y = 0, prev: Block | undefined, cueY = 0;
  const open = () => { page = { index: pages.length, frames: s.frames.map((f) => ({ ...f, items: [] })), cues: [] }; pages.push(page); fi = 0; y = 0; prev = undefined; cueY = 0; };
  const frame = () => page.frames[fi], next = () => { if (fi + 1 < page.frames.length) { fi++; y = 0; prev = undefined; } else open(); }, room = () => frame().h - (page.summary && fi === 0 ? 0 : 0) - y, fresh = () => frame().items.length === 0;
  const used = () => page.frames.some((f) => f.items.length) || page.cues.length > 0 || !!page.cover || !!page.summary;
  const put = (f: Omit<Fragment, "y">) => { frame().items.push({ ...f, y: y + f.space }); y += f.space + f.height; prev = f.block; };
  open();

  // A figure may lose up to a quarter of its size. More than that and its labels get hard to read.
  const FIGURES = new Set(["diagram", "image", "chart", "plot", "mermaid"]), least = (b: Block, h: number) => (FIGURES.has(b.type) && !b.locked ? h * 0.74 : h);

  /** The least height a block needs to make a sensible start. Used to keep headings with their text. */
  const start = (k: number, depth = 0): number => {
    const b = blocks[k] as Block | undefined;
    if (!b || b.type === "pagebreak" || b.type === "cover") return 0;
    const m = measure(b); if (!m) return 0;
    if (b.type === "heading") return tidy(m.height) + (depth < 12 && blocks[k + 1] ? spaceBefore(blocks[k + 1], b, s) + start(k + 1, depth + 1) : 0);
    if (m.rows) return Math.min(m.height, (m.headRow ?? 0) + (m.rows[0] ?? 0) + (m.rows[1] ?? 0));
    const whole = tidy(least(b, m.height)), boxed = b.type === "callout" || b.type === "quote" || b.type === "code";
    // A box that will be moved whole, or a paragraph too short to split, counts in full.
    if (m.cut && ((boxed && whole < frame().h * 0.3) || (m.rest?.(0) ?? 0) < m.lineHeight * 3.9)) return whole;
    if (m.cut) return Math.min(whole, tidy(m.topPad + m.bottomPad + m.lineHeight * 2 + (b.type === "callout" ? m.height - m.topPad - m.bottomPad - (m.rest?.(0) ?? 0) : 0)));
    return whole;
  };

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === "pagebreak") { if (!used()) page.blank = true; open(); continue; }
    if (b.type === "cover") { if (used()) open(); page.cover = b; if (blocks[i + 1] && blocks[i + 1].type !== "pagebreak") open(); continue; }
    const m = measure(b); if (!m) continue;
    if (isCue(b, s.cornell)) { const at = Math.max(cueY, y + (y ? s.spacing : 0)), h = m.height; if (at + h > page.frames[0].h + EPS && at > 0 && h <= page.frames[0].h) { if (y > 0 && at === y + s.spacing) open(); else issues.push({ page: page.index, block: b.id, kind: "cue", text: "The cues don't fit next to these notes. Shorten them or move some to the next page." }); } const top = Math.max(cueY, y + (y ? s.spacing : 0)); page.cues.push({ block: b, from: 0, to: m.length, first: true, last: true, space: 0, height: h, y: top }); cueY = top + h + 8; continue; }
    if (s.cornell && b.type === "callout" && b.kind === "summary" && !page.summary && m.height <= s.summaryHeight + EPS) { page.summary = { block: b, from: 0, to: m.length, first: true, last: true, space: 0, height: m.height, y: 0 }; continue; }

    const total = tidy(m.height); let gap = spaceBefore(b, prev, s);
    const need = b.type === "heading" ? start(i) : total;
    if (b.type === "heading" && !fresh() && gap + need > room() + EPS && need <= frame().h + EPS) {
      let k = i + 1; while (blocks[k]?.type === "heading") k++; const f = blocks[k];
      if (f && FIGURES.has(f.type) && room() > frame().h * 0.3) issues.push({ page: page.index, block: f.id, kind: "gap", text: "The next figure doesn't fit, so this page ends early.", ...(room() - gap - (need - tidy(least(f, measure(f)?.height ?? 0))) > (measure(f)?.height ?? 1e9) * 0.5 ? { fix: `shrink:${Math.floor(room() - gap - (need - tidy(least(f, measure(f)!.height))) - 4)}` } : {}) });
      next(); gap = 0;
    }
    if (gap + total <= room() + EPS) { put({ block: b, from: 0, to: m.length, ...(m.rows ? { rowFrom: 0, rowTo: m.rows.length } : {}), first: true, last: true, space: gap, height: total }); continue; }

    if (FIGURES.has(b.type) && !fresh()) { const space = s.snap ? Math.floor((room() - gap + EPS) / s.gap) * s.gap : room() - gap; if (space >= least(b, m.height)) { put({ block: b, from: 0, to: m.length, first: true, last: true, space: gap, height: space, fit: space }); continue; } }

    if (m.rows && m.rows.length > 1) {
      let r = 0, first = true;
      while (r < m.rows.length) {
        const head = m.headRow ?? 0; let h = head, k = r;
        while (k < m.rows.length && gap + h + m.rows[k] <= room() + EPS) h += m.rows[k++];
        while (k > r && k < m.rows.length && m.glued?.[k]) h -= m.rows[--k];
        if (k === r) { if (!fresh()) { next(); gap = 0; continue; } h += m.rows[k++]; issues.push({ page: page.index, block: b.id, kind: "overflow", text: "A table row is taller than the page. Split its text into several rows." }); }
        put({ block: b, from: 0, to: 0, rowFrom: r, rowTo: k, first, last: k >= m.rows.length, space: gap, height: tidy(h) });
        first = false; r = k; if (r < m.rows.length) { next(); gap = 0; }
      }
      continue;
    }
    if (m.cut && m.rest) {
      // Short boxes stay whole. Only text that needs it is split.
      if (!fresh() && (b.type === "callout" || b.type === "quote" || b.type === "heading" || b.type === "code") && total <= frame().h && (total < frame().h * 0.3 || b.type === "heading")) { next(); put({ block: b, from: 0, to: m.length, first: true, last: true, space: 0, height: total }); continue; }
      let from = 0, first = true, guard = 0; const label = m.height - m.topPad - m.bottomPad - m.rest(0);
      while (from < m.length && guard++ < 2000) {
        const extra = m.topPad + m.bottomPad + (first ? label : 0), left = m.rest(from);
        if (gap + tidy(extra + left) <= room() + EPS) { put({ block: b, from, to: m.length, first, last: true, space: gap, height: tidy(extra + left) }); break; }
        const c = m.cut(from, room() - gap - extra);
        if (!c || c.to <= from) { if (!fresh()) { next(); gap = 0; continue; } issues.push({ page: page.index, block: b.id, kind: "overflow", text: "This text can't fit on the page. Make the font smaller or the margins narrower." }); put({ block: b, from, to: m.length, first, last: true, space: gap, height: tidy(extra + left) }); break; }
        put({ block: b, from, to: c.to, first, last: false, space: gap, height: tidy(extra + c.height) });
        from = c.to; first = false; next(); gap = 0;
      }
      continue;
    }
    const left = room();
    if (!fresh()) { if (left > frame().h * 0.3 && ["diagram", "image", "chart", "plot", "mermaid"].includes(b.type)) issues.push({ page: page.index, block: b.id, kind: "gap", text: "The next figure doesn't fit, so this page ends early.", ...(left - gap > total * 0.55 ? { fix: `shrink:${Math.floor(left - gap - 4)}` } : {}) }); next(); gap = 0; }
    if (total > frame().h + EPS) issues.push({ page: page.index, block: b.id, kind: "overflow", text: "This element is taller than the page." });
    put({ block: b, from: 0, to: m.length, first: true, last: true, space: gap, height: total });
  }
  if (pages.length > 1 && !used() && blocks.at(-1)?.type !== "pagebreak") pages.pop();
  pages.forEach((p) => { if (!p.blank && !p.cover && !p.frames.some((f) => f.items.length) && !p.cues.length && pages.length > 1) { p.blank = true; } if (p.blank) issues.push({ page: p.index, kind: "empty", text: "This page is empty.", fix: "remove-break" }); });
  return { pages, issues };
}
