import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { fontsIn, pageSize } from "../design/base";
import { designCss, metrics } from "../design/css";
import { covers, loadFor, SCRIPTS, useFontVersion } from "../design/fonts";
import { plain } from "../model/html";
import { toText } from "../model/serialize";
import type { Block, Design, Doc } from "../model/types";
import { mathError } from "./body";
import BlockView, { type AssetInfo, type Ctx, type Edit, type TocEntry } from "./BlockView";
import { measureElement } from "./measure";
import { onDiagramReady } from "./MermaidView";
import { isCue, paginate, type Issue, type LayoutSettings, type Measured, type PageBox } from "./paginate";
import { forgetWidths } from "./rough";

export const COLUMN_GAP = 30, SUMMARY = 104;
/** The text areas of one page. */
export function framesOf(d: Design, index = 0): LayoutSettings["frames"] {
  const p = d.page, { w, h } = pageSize(p), even = p.mirror && index % 2 === 1, left = even ? p.right : p.left, right = even ? p.left : p.right, cornell = d.paper.kind === "cornell" && p.cue > 0;
  let H = h - p.top - p.bottom - (cornell ? SUMMARY + 26 : 0); if (d.snap) H = Math.floor(H / d.paper.gap) * d.paper.gap;
  const x = left + (cornell ? p.cue + 10 : 0), W = w - x - right;
  if (p.columns === 2 && !cornell) { const c = (W - COLUMN_GAP) / 2; return [{ x, y: p.top, w: c, h: H }, { x: x + c + COLUMN_GAP, y: p.top, w: c, h: H }]; }
  return [{ x, y: p.top, w: W, h: H }];
}
export const isCornell = (d: Design) => d.paper.kind === "cornell" && d.page.cue > 0;
const roman = (n: number) => { let s = ""; for (const [v, r] of [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]] as const) while (n >= v) { s += r; n -= v; } return s; };
export function pageLabel(d: Design, i: number, total: number): string { const n = i + d.running.start, last = total + d.running.start - 1; switch (d.running.numbers) { case "none": return ""; case "1": return String(n); case "1 / 9": return `${n} / ${last}`; case "Page 1": return `Page ${n}`; case "- 1 -": return `– ${n} –`; case "i": return roman(n); } }

export interface Layout { pages: PageBox[]; issues: Issue[]; ctx: Ctx; css: string; scope: string; ready: boolean; size: { w: number; h: number }; measurer: React.ReactNode }
const Measured1 = memo(function Measured1({ b, ctx, w }: { b: Block; ctx: Ctx; w?: number }) { return <div data-m={b.id} style={{ width: w }}><BlockView b={b} ctx={ctx} /></div>; });
let scopes = 0;

export function useLayout(doc: Doc, assets: Map<string, AssetInfo>, edit?: Edit): Layout {
  const fonts = useFontVersion(), [loaded, setLoaded] = useState(""), [tick, setTick] = useState(0), [scope] = useState(() => `nc-s${++scopes}`), root = useRef<HTMLDivElement>(null), cache = useRef<{ key: unknown[]; map: WeakMap<Block, Measured> } | null>(null), d = doc.design;
  const [out, setOut] = useState<{ pages: PageBox[]; issues: Issue[] }>({ pages: [], issues: [] });
  const content = useMemo(() => toText(doc.blocks) + doc.title + doc.floats.map((f) => plain(f.html ?? "")).join(" "), [doc.blocks, doc.title, doc.floats]);
  const scripts = useMemo(() => Object.keys(SCRIPTS).filter((k) => SCRIPTS[k].test.test(content)).join(), [content]);
  const extra = useMemo(() => [...new Set([...doc.blocks.map((b) => b.style?.font), ...doc.floats.map((f) => f.font), ...[...JSON.stringify(doc.blocks).matchAll(/font-family:\s*'?([\w\s-]+)/g)].map((m) => m[1].trim())].filter((f): f is string => !!f))].join("|"), [doc.blocks, doc.floats]);
  const need = [...fontsIn(d), ...extra.split("|").filter(Boolean)].join("|") + "#" + scripts;
  useEffect(() => { let on = true; loadFor(need.split("#")[0].split("|"), content).then(() => { forgetWidths(); if (on) setLoaded(need); }); return () => { on = false; }; }, [need]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onDiagramReady(() => setTick((n) => n + 1)), []);

  const size = pageSize(d.page), frames = useMemo(() => framesOf(d), [d]), m = useMemo(() => metrics(d), [d, fonts, loaded]), css = useMemo(() => designCss(d, scope), [d, scope, fonts, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  const heads = doc.blocks.filter((b) => b.type === "heading"), hkey = heads.map((h) => h.id + h.level + (h.type === "heading" ? h.html : "")).join("|") + d.look.heading;
  const numbers = useMemo(() => { const n = new Map<string, string>(), c = [0, 0, 0]; if (d.look.heading !== "number") return n; const top = Math.min(...heads.filter((h) => h.type === "heading" && !(h === heads[0] && h.level === 1 && heads.filter((x) => x.type === "heading" && x.level === 1).length === 1)).map((h) => (h.type === "heading" ? h.level : 9))); for (const h of heads) { if (h.type !== "heading") continue; const k = h.level - top; if (k < 0 || k > 2) continue; c[k]++; c.fill(0, k + 1); if (!/^\s*(\d|chapter|unit)/i.test(plain(h.html))) n.set(h.id, c.slice(0, k + 1).join(".") + (k ? "" : ".")); } return n; }, [hkey]); // eslint-disable-line react-hooks/exhaustive-deps
  const nkey = doc.blocks.filter((b) => b.type === "footnotes").map((b) => (b.type === "footnotes" ? b.items.map((i) => i.id).join() : "")).join();
  const notes = useMemo(() => new Map(nkey.split(",").filter(Boolean).map((id, i) => [id, i + 1])), [nkey]);
  const base = useMemo<Ctx>(() => ({ d, m, assets, numbers, notes, toc: heads.flatMap((h) => (h.type === "heading" && h.level < 4 && doc.blocks[doc.blocks.indexOf(h) + 1]?.type !== "toc" ? [{ id: h.id, html: h.html, level: h.level, page: "0", number: numbers.get(h.id) }] : [])), w: frames[0].w, maxH: frames[0].h }), [d, m, assets, numbers, notes, frames, hkey]); // eslint-disable-line react-hooks/exhaustive-deps
  const cueCtx = useMemo(() => ({ ...base, w: d.page.cue - 12 }), [base, d.page.cue]), cornell = isCornell(d), sumW = size.w - d.page.left - d.page.right - 70;

  useLayoutEffect(() => {
    const el = root.current; if (!el) return;
    const els = new Map([...el.children].map((c) => [(c as HTMLElement).dataset.m!, c as HTMLElement]));
    // Blocks never change in place, so a measurement stays true until the design or the fonts change. A contents list also depends on other blocks.
    const same = [base, frames, fonts, loaded, tick, css]; if (!cache.current || cache.current.key.some((k, i) => k !== same[i])) cache.current = { key: same, map: new WeakMap() }; const memo = cache.current.map;
    const measure = (b: Block) => { let r = memo.get(b); if (!r) { const e = els.get(b.id); if (!e) return undefined; r = measureElement(e, b); memo.set(b, r); } return r; };
    const r = paginate(doc.blocks, measure, { frames, gap: m.gap, snap: d.snap, spacing: d.spacing, cornell, summaryHeight: SUMMARY - 8 }), page = new Map<string, number>(); r.pages.forEach((p) => p.frames.forEach((f) => f.items.forEach((i) => { if (!page.has(i.block.id)) page.set(i.block.id, p.index); })));
    const say = (i: Issue) => r.issues.push(i), at = (b: Block) => page.get(b.id) ?? 0;
    for (const b of doc.blocks) {
      if (b.type === "image" && !assets.has(b.asset)) say({ page: at(b), block: b.id, kind: "asset", text: "A picture is missing. Insert it again or remove the block." });
      if (b.type === "math" && mathError(b.tex)) say({ page: at(b), block: b.id, kind: "math", text: "A formula has a mistake and can't be drawn." });
      if ((b.style?.size ?? 99) < 9) say({ page: at(b), block: b.id, kind: "small", text: "This text is too small to read in print.", fix: "size:10" });
      if (b.type === "diagram" && !b.graph.nodes.length) say({ page: at(b), block: b.id, kind: "empty", text: "This diagram is empty." });
    }
    if (d.type.body.size < 9.5) say({ page: 0, kind: "small", text: "Body text is smaller than 7 points, which is hard to read in print.", fix: "body:11" });
    for (const s of scripts.split(",").filter(Boolean)) for (const f of new Set([d.type.body.font, d.type.h2.font])) if (!covers(f, s)) say({ page: 0, kind: "font", text: `${f} has no ${SCRIPTS[s].name} letters. ${SCRIPTS[s].fallback} is used for them.` });
    for (const f of doc.floats) if (f.page >= r.pages.length) say({ page: r.pages.length - 1, kind: "float", text: "A free element sits on a page that no longer exists.", fix: `float:${f.id}` }); else if (f.x > size.w - 6 || f.y > size.h - 6 || f.x + f.w < 6 || f.y + f.h < 6) say({ page: f.page, kind: "float", text: "A free element is outside the page.", fix: `float:${f.id}` });
    setOut(r);
  }, [doc.blocks, doc.floats, base, frames, fonts, loaded, tick, css]); // eslint-disable-line react-hooks/exhaustive-deps

  const places = useMemo(() => { const where = new Map<string, number>(); out.pages.forEach((p) => p.frames.forEach((f) => f.items.forEach((i) => { if (!where.has(i.block.id)) where.set(i.block.id, p.index); }))); return base.toc.map((t) => (where.get(t.id) ?? 0) + d.running.start).join(); }, [base.toc, out.pages, d.running.start]);
  const ctx = useMemo<Ctx>(() => { const n = places.split(","); return { ...base, toc: base.toc.map((t, i): TocEntry => ({ ...t, page: n[i] ?? "" })), edit }; }, [base, places, edit]);
  const measurer = <div ref={root} className={`nc-measure ${scope}`} aria-hidden="true" inert style={{ position: "fixed", left: -30000, top: 0, width: frames[0].w, visibility: "hidden", contain: "layout style" }}>{doc.blocks.map((b) => (b.type === "pagebreak" || b.type === "cover" ? null : isCue(b, cornell) ? <Measured1 key={b.id} b={b} ctx={cueCtx} w={cueCtx.w} /> : <Measured1 key={b.id} b={b} ctx={base} w={cornell && b.type === "callout" && b.kind === "summary" ? sumW : undefined} />))}</div>;
  return { ...out, ctx, css, scope, ready: loaded === need && out.pages.length > 0, size, measurer };
}
