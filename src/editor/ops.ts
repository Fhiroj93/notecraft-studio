import { layout, makeEdge, makeNode } from "../model/graph";
import { slice } from "../model/html";
import { newId, type Block, type CalloutKind, type Doc, type Float, type ListItem } from "../model/types";

/** Every edit is a function from one document to the next. Unchanged parts are shared, which makes undo cheap. */
export const update = (d: Doc, id: string, f: (b: Block) => Block): Doc => ({ ...d, blocks: d.blocks.map((b) => (b.id === id ? f(b) : b)) });
export const patch = (d: Doc, id: string, p: Record<string, unknown>): Doc => update(d, id, (b) => ({ ...b, ...p }) as Block);
export const insert = (d: Doc, after: string | null, list: Block[]): Doc => { const i = after === null ? -1 : d.blocks.findIndex((b) => b.id === after); return { ...d, blocks: [...d.blocks.slice(0, i + 1), ...list, ...d.blocks.slice(i + 1)] }; };
export const remove = (d: Doc, ids: string[]): Doc => { const s = new Set(ids), blocks = d.blocks.filter((b) => !s.has(b.id) || b.locked); return { ...d, blocks: blocks.length ? blocks : [paragraph()] }; };
export const paragraph = (html = ""): Block => ({ id: newId(), type: "paragraph", html });
export const freshIds = (list: Block[]): Block[] => list.map((b) => ({ ...structuredClone(b), id: newId() }));
export function moveBlocks(d: Doc, ids: string[], to: number): Doc { const s = new Set(ids), moving = d.blocks.filter((b) => s.has(b.id)), before = d.blocks.slice(0, to).filter((b) => !s.has(b.id)), after = d.blocks.slice(to).filter((b) => !s.has(b.id)); return { ...d, blocks: [...before, ...moving, ...after] }; }
export function nudge(d: Doc, ids: string[], by: 1 | -1): Doc { const at = d.blocks.map((b, i) => (ids.includes(b.id) ? i : -1)).filter((i) => i >= 0); if (!at.length) return d; return moveBlocks(d, ids, by < 0 ? Math.max(0, at[0] - 1) : Math.min(d.blocks.length, at.at(-1)! + 2)); }
export const updateFloat = (d: Doc, ids: string[], f: (x: Float) => Float): Doc => ({ ...d, floats: d.floats.map((x) => (ids.includes(x.id) ? f(x) : x)) });

export const textOf = (b: Block): string | null => ("html" in b ? b.html : null);
/** Turns one kind of text block into another and keeps the words. */
export function convert(b: Block, to: { type: "paragraph" | "quote" } | { type: "heading"; level: 1 | 2 | 3 | 4 } | { type: "list"; ordered: boolean; done?: boolean } | { type: "callout"; kind: CalloutKind }): Block {
  const html = b.type === "list" ? b.items.map((i) => i.html).join("<br>") : (textOf(b) ?? ""), base = { id: b.id, ...(b.style ? { style: b.style } : {}) };
  if (to.type === "list") { const items: ListItem[] = b.type === "list" ? b.items.map((i) => ({ ...i, done: to.done === undefined ? undefined : (i.done ?? false) })) : html.split("<br>").map((h) => ({ html: h, level: 0, ...(to.done === undefined ? {} : { done: false }) })); return { ...base, type: "list", ordered: to.ordered, items: items.map((i) => { const { done, ...r } = i; return done === undefined ? r : i; }) }; }
  return { ...base, ...to, html } as Block;
}
export function split(d: Doc, b: Block, at: number): { doc: Doc; id: string } | null {
  if (b.type !== "paragraph" && b.type !== "heading" && b.type !== "quote") return null;
  const next: Block = { id: newId(), type: b.type === "heading" && at === 0 ? "heading" : "paragraph", ...(b.type === "heading" && at === 0 ? { level: b.level } : {}), html: slice(b.html, at, 1e9), ...(b.type === "paragraph" && b.style ? { style: b.style } : {}) } as Block, first = { ...b, ...(b.type === "heading" && at === 0 ? { type: "paragraph" } : {}), html: at === 0 ? "" : slice(b.html, 0, at) } as Block;
  return { doc: insert(update(d, b.id, () => first), b.id, [next]), id: next.id };
}
export const listItems = (d: Doc, id: string, f: (items: ListItem[]) => ListItem[]): Doc => update(d, id, (b) => (b.type === "list" ? { ...b, items: f(b.items) } : b));

/** New elements for the insert menu. */
export const make: Record<string, () => Block> = {
  paragraph: () => paragraph(), title: () => ({ id: newId(), type: "heading", level: 1, html: "" }), heading: () => ({ id: newId(), type: "heading", level: 2, html: "" }), subheading: () => ({ id: newId(), type: "heading", level: 3, html: "" }),
  bullets: () => ({ id: newId(), type: "list", ordered: false, items: [{ html: "", level: 0 }] }), numbers: () => ({ id: newId(), type: "list", ordered: true, items: [{ html: "", level: 0 }] }), tasks: () => ({ id: newId(), type: "list", ordered: false, items: [{ html: "", level: 0, done: false }] }), quote: () => ({ id: newId(), type: "quote", html: "" }),
  table: () => ({ id: newId(), type: "table", header: true, align: ["left", "left", "left"], rows: Array.from({ length: 4 }, (_, r) => Array.from({ length: 3 }, (_, c) => ({ html: r ? "" : `Column ${c + 1}` }))) }),
  compare: () => ({ id: newId(), type: "compare", left: { title: "First", items: [""] }, right: { title: "Second", items: [""] } }), code: () => ({ id: newId(), type: "code", lang: "python", text: "" }), math: () => ({ id: newId(), type: "math", tex: "E = mc^2" }),
  flowchart: () => { const a = makeNode("Start", "pill"), b = makeNode("Do something"), c = makeNode("Done?", "diamond"), e = makeNode("End", "pill"); return { id: newId(), type: "diagram", graph: layout({ kind: "flow", direction: "TB", route: "elbow", nodes: [a, b, c, e], edges: [makeEdge(a.id, b.id), makeEdge(b.id, c.id), makeEdge(c.id, e.id, { label: "Yes" }), makeEdge(c.id, b.id, { label: "No" })] }) }; },
  mindmap: () => { const r = makeNode("Main topic"), k = ["First idea", "Second idea", "Third idea", "Fourth idea"].map((t) => makeNode(t)); return { id: newId(), type: "diagram", graph: layout({ kind: "mindmap", direction: "LR", route: "curved", nodes: [r, ...k], edges: k.map((n) => makeEdge(r.id, n.id, { arrow: "none" })) }) }; },
  block: () => { const a = makeNode("Input", "rect"), b = makeNode("Process", "rect"), c = makeNode("Output", "rect"); return { id: newId(), type: "diagram", graph: layout({ kind: "block", direction: "LR", route: "straight", nodes: [a, b, c], edges: [makeEdge(a.id, b.id), makeEdge(b.id, c.id)] }) }; },
  mermaid: () => ({ id: newId(), type: "mermaid", source: "sequenceDiagram\n  participant U as User\n  participant S as Server\n  U->>S: Request\n  S-->>U: Response" }),
  chart: () => ({ id: newId(), type: "chart", chart: { type: "bar", title: "Marks", labels: ["Maths", "Physics", "Chemistry"], series: [{ name: "Marks", values: [82, 74, 91] }], legend: false, showValues: true } }), plot: () => ({ id: newId(), type: "plot", plot: { functions: [{ expression: "x^2" }], xMin: -4, xMax: 4, title: "" } }), numberline: () => ({ id: newId(), type: "plot", plot: { functions: [], xMin: -5, xMax: 5, title: "", numberLine: true, points: [{ x: 2, y: 0, label: "2" }] } }),
  divider: () => ({ id: newId(), type: "divider" }), pagebreak: () => ({ id: newId(), type: "pagebreak" }), toc: () => ({ id: newId(), type: "toc" }), spacer: () => ({ id: newId(), type: "spacer", height: 60 }), cover: () => ({ id: newId(), type: "cover", title: "", subtitle: "", number: "", author: "" }),
};
export const makeCallout = (kind: CalloutKind): Block => ({ id: newId(), type: "callout", kind, html: "" });

type Table = Extract<Block, { type: "table" }>;
/** Table editing. A merged cell keeps its span on the first cell and leaves null where it covers others. */
export const tables = {
  addRow(t: Table, at: number): Table { const row = t.align.map((_, c): Table["rows"][0][0] => { const over = t.rows[at]?.[c] === null && !!t.rows[at]; return over && covered(t, at, c)?.row !== at ? null : { html: "" }; }); const rows = t.rows.map((r) => r.slice()); const grown = new Set<string>(); row.forEach((x, c) => { if (x !== null) return; const o = covered(t, at, c)!; const k = `${o.row}.${o.col}`; if (!grown.has(k)) { grown.add(k); const cell = rows[o.row][o.col]!; rows[o.row][o.col] = { ...cell, rowspan: (cell.rowspan ?? 1) + 1 }; } }); rows.splice(at, 0, row); return { ...t, rows }; },
  removeRow(t: Table, at: number): Table { if (t.rows.length < 2) return t; const f = splitAll(t, (o, c) => o.row <= at && o.row + (c.rowspan ?? 1) > at && (c.rowspan ?? 1) > 1); return { ...f, rows: f.rows.filter((_, i) => i !== at) }; },
  addColumn(t: Table, at: number): Table { const f = splitAll(t, (o, c) => o.col < at && o.col + (c.colspan ?? 1) > at), avg = t.widths ? t.widths.reduce((a, b) => a + b, 0) / t.widths.length : 0; return { ...f, align: [...t.align.slice(0, at), "left", ...t.align.slice(at)], ...(t.widths ? { widths: [...t.widths.slice(0, at), avg, ...t.widths.slice(at)] } : {}), rows: f.rows.map((r) => [...r.slice(0, at), { html: "" }, ...r.slice(at)]) }; },
  removeColumn(t: Table, at: number): Table { if (t.align.length < 2) return t; const f = splitAll(t, (o, c) => o.col <= at && o.col + (c.colspan ?? 1) > at && (c.colspan ?? 1) > 1), cut = <T,>(a: T[]) => a.filter((_, i) => i !== at); return { ...f, align: cut(t.align), ...(t.widths ? { widths: cut(t.widths) } : {}), rows: f.rows.map(cut) }; },
  moveRow(t: Table, at: number, by: 1 | -1): Table { const to = at + by; if (to < (t.header ? 1 : 0) || to >= t.rows.length || (t.header && at === 0)) return t; const f = splitAll(t, (_, c) => (c.rowspan ?? 1) > 1), rows = f.rows.slice(); [rows[at], rows[to]] = [rows[to], rows[at]]; return { ...f, rows }; },
  moveColumn(t: Table, at: number, by: 1 | -1): Table { const to = at + by; if (to < 0 || to >= t.align.length) return t; const f = splitAll(t, (_, c) => (c.colspan ?? 1) > 1), sw = <T,>(a: T[]) => { const x = a.slice(); [x[at], x[to]] = [x[to], x[at]]; return x; }; return { ...f, align: sw(t.align), ...(t.widths ? { widths: sw(t.widths) } : {}), rows: f.rows.map(sw) }; },
  /** Joins a cell with its neighbour. Returns the same table when the shapes don't line up. */
  merge(t: Table, r: number, c: number, dir: "right" | "down"): Table {
    const a = t.rows[r]?.[c]; if (!a) return t; const w = a.colspan ?? 1, h = a.rowspan ?? 1, nr = dir === "down" ? r + h : r, nc = dir === "right" ? c + w : c, b = t.rows[nr]?.[nc]; if (!b || (t.header && dir === "down" && r === 0)) return t; const bw = b.colspan ?? 1, bh = b.rowspan ?? 1; if (dir === "right" ? bh !== h : bw !== w) return t;
    const span = dir === "right" ? { colspan: w + bw, ...(h > 1 ? { rowspan: h } : {}) } : { rowspan: h + bh, ...(w > 1 ? { colspan: w } : {}) }; return { ...t, rows: t.rows.map((row, i) => row.map((x, j) => (i === r && j === c ? { ...a, html: [a.html, b.html].filter(Boolean).join("<br>"), ...span } : i === nr && j === nc ? null : x))) };
  },
  split(t: Table, r: number, c: number): Table { return splitAll(t, (o) => o.row === r && o.col === c); },
};
function covered(t: Table, r: number, c: number): { row: number; col: number } | null { for (let i = 0; i <= Math.min(r, t.rows.length - 1); i++) for (let j = 0; j <= c; j++) { const x = t.rows[i][j]; if (x && i + (x.rowspan ?? 1) > r && j + (x.colspan ?? 1) > c) return { row: i, col: j }; } return null; }
function splitAll(t: Table, test: (o: { row: number; col: number }, c: NonNullable<Table["rows"][0][0]>) => boolean): Table { const rows = t.rows.map((r) => r.slice()); t.rows.forEach((row, r) => row.forEach((x, c) => { if (!x || ((x.colspan ?? 1) === 1 && (x.rowspan ?? 1) === 1) || !test({ row: r, col: c }, x)) return; for (let i = r; i < r + (x.rowspan ?? 1); i++) for (let j = c; j < c + (x.colspan ?? 1); j++) if (rows[i]) rows[i][j] = { html: "" }; const { colspan: _a, rowspan: _b, ...rest } = x; rows[r][c] = rest; })); return { ...t, rows }; }

/** Blocks grouped by the page they start on. Page breaks end the page before them. */
export function pageGroups(d: Doc, where: Map<string, number>, total: number): Block[][] { const g: Block[][] = Array.from({ length: total }, () => []); let last = 0; for (const b of d.blocks) { if (b.type === "pagebreak") { last = Math.min(total - 1, last + 1); continue; } last = Math.max(last, where.get(b.id) ?? last); g[last].push(b); } return g; }
const joinPages = (g: Block[][]): Block[] => g.flatMap((p, i) => [...(i ? [{ id: newId(), type: "pagebreak" } as Block] : []), ...p]);
/** Page actions fix the current page borders first, so other pages keep their content. */
export function pageAction(d: Doc, where: Map<string, number>, total: number, i: number, action: "up" | "down" | "copy" | "delete" | "blank"): Doc {
  const g = pageGroups(d, where, total); let floats = d.floats;
  if (action === "up" || action === "down") { const j = i + (action === "up" ? -1 : 1); if (j < 0 || j >= total) return d; [g[i], g[j]] = [g[j], g[i]]; floats = floats.map((f) => (f.page === i ? { ...f, page: j } : f.page === j ? { ...f, page: i } : f)); }
  else if (action === "copy") { g.splice(i + 1, 0, freshIds(g[i])); floats = [...floats.map((f) => (f.page > i ? { ...f, page: f.page + 1 } : f)), ...floats.filter((f) => f.page === i).map((f) => ({ ...f, id: newId(), page: i + 1 }))]; }
  else if (action === "blank") { g.splice(i + 1, 0, [paragraph()]); floats = floats.map((f) => (f.page > i ? { ...f, page: f.page + 1 } : f)); }
  else { if (total < 2) return { ...d, blocks: [paragraph()], floats: floats.filter((f) => f.page !== i) }; g.splice(i, 1); floats = floats.filter((f) => f.page !== i).map((f) => (f.page > i ? { ...f, page: f.page - 1 } : f)); }
  const blocks = joinPages(g); return { ...d, blocks: blocks.length ? blocks : [paragraph()], floats };
}
