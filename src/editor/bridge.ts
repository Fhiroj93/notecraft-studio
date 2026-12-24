import { makeAsset, saveAsset } from "../io/db";
import { htmlToMarkdown } from "../io/import";
import { clean, fragment, leaves, lengthOf, plain, slice } from "../model/html";
import { parseMarkdown } from "../model/markdown";
import { newId, type Asset, type Block, type ListItem } from "../model/types";
import type { Edit } from "../render/BlockView";
import { caretRect, currentCaret, offsetIn, place, selectionIn, type Caret } from "./caret";
import { convert, insert, listItems, make, paragraph, remove, split, update } from "./ops";
import type { DocStore } from "./store";

interface Host { store: DocStore; open(b: Block): void; slash(b: Block, r: DOMRect): void; addAsset(a: Asset): void; focusSoon(id: string): void }
type Items = { html: string }[];
const itemsOf = (b: Block): Items | null => (b.type === "list" || b.type === "footnotes" ? b.items : null);
/** Where each list item starts in the flowing text. An empty item still counts as one character. */
const starts = (items: Items) => { let at = 0; return items.map((i) => { const s = at; at += Math.max(1, lengthOf(fragment(i.html))); return s; }); };
const locate = (s: number[], pos: number) => { let i = 0; while (i + 1 < s.length && s[i + 1] <= pos) i++; return { i, o: pos - s[i] }; };
const rawText = (el: Node) => leaves(el).map((l) => (l.node.nodeType === 3 ? (l.node as Text).data : "\n")).join("");

/** Connects typing on the page to the document model. */
export class Bridge implements Edit {
  private pending: (Caret & { obj?: Block }) | null = null;
  constructor(private h: Host) {}
  private get doc() { return this.h.store.doc; }
  private now = (b: Block) => this.doc.blocks.find((x) => x.id === b.id);
  /** Puts the caret somewhere as soon as the page has been laid out again. */
  aim(c: Caret) { this.pending = { ...c, obj: this.doc.blocks.find((b) => b.id === c.block) }; }
  restore = (b: Block, el: HTMLElement, from: number, to: number, path?: string) => {
    const p = this.pending; if (!p || p.block !== b.id || p.path !== path || (p.obj && p.obj !== b)) return; const items = el.tagName === "UL" ? itemsOf(b) : null;
    if (el.tagName === "UL") { const li = el.querySelector<HTMLElement>(`:scope > li[data-i="${p.item ?? 0}"]`); if (!li) return; const s = items ? starts(items) : null, inner = s && li.dataset.cont !== undefined ? Math.max(0, from - s[p.item ?? 0]) : 0, len = lengthOf(li), o = p.offset - inner; if (o < 0 || (o > len && to < 1e8)) return; this.pending = null; const z = p.end === undefined ? undefined : Math.min(p.end - inner, len); place(li, Math.min(o, len), z); el.focus({ preventScroll: true }); place(li, Math.min(o, len), z); return; }
    if (p.offset < from || (p.offset > to && to < 1e8) || (p.offset === to && to < 1e8 && b.type !== "code" && false)) return; this.pending = null; const len = lengthOf(el); place(el, Math.min(len, p.offset - from), p.end === undefined ? undefined : Math.min(len, p.end - from));
  };
  open = (b: Block) => this.h.open(b);

  text = (b0: Block, el: HTMLElement, from: number, to: number) => {
    const b = this.now(b0); if (!b) return; const focus = document.activeElement === el, caret = focus ? currentCaret(b, el, from) : null; let next: Block = b;
    if (b.type === "code") { const t = rawText(el).replace(/\n$/, (m) => (b.text.endsWith("\n") || el.textContent!.endsWith("\n\n") ? m : "")); next = { ...b, text: from <= 0 && to > 1e8 ? rawText(el) : b.text.slice(0, from) + t + b.text.slice(to) }; }
    else {
      const items = itemsOf(b);
      if (items) {
        const s = starts(items), a = locate(s, from), z = to > 1e8 ? null : locate(s, to), first = el.children[0] as HTMLElement | undefined, cont = first?.dataset.cont !== undefined && a.o > 0;
        let list = [...el.children].filter((c) => c.tagName === "LI").map((c, i) => { const li = c as HTMLElement, old = Number(li.dataset.i), base = items[old] ?? items[a.i + i] ?? {}; return { ...(b.type === "list" ? { level: Number(li.dataset.l) || 0, ...("done" in base && base.done !== undefined ? { done: base.done } : {}) } : { id: (base as { id?: string }).id ?? newId() }), html: clean(li) }; });
        if (!list.length) list = [{ level: 0, html: clean(el) } as never]; if (cont) list[0] = { ...list[0], html: slice(items[a.i].html, 0, a.o) + list[0].html }; if (z && z.o > 0) list[list.length - 1] = { ...list[list.length - 1], html: list[list.length - 1].html + slice(items[z.i].html, z.o, 1e9) };
        next = { ...b, items: [...items.slice(0, a.i), ...list, ...(z ? items.slice(z.o > 0 ? z.i + 1 : z.i) : [])] } as Block; if (caret && cont && caret.item === a.i) { caret.offset += a.o; if (caret.end !== undefined) caret.end += a.o; }
      } else if ("html" in b) next = { ...b, html: (from > 0 ? slice(b.html, 0, from) : "") + clean(el) + (to < 1e8 ? slice(b.html, to, 1e9) : "") } as Block;
    }
    if (JSON.stringify(next) === JSON.stringify(b)) return; this.h.store.set((d) => update(d, b.id, () => next), "text" + b.id); if (caret) this.aim(caret);
  };
  field = (b0: Block, path: string, el: HTMLElement) => {
    const b = this.now(b0); if (!b) return; const caret = document.activeElement === el ? currentCaret(b, el, 0, path) : null, html = clean(el), p = path.split("."); let next = b;
    if (b.type === "table" && p[0] === "rows") next = { ...b, rows: b.rows.map((r, i) => (i === Number(p[1]) ? r.map((c, j) => (c && j === Number(p[2]) ? { ...c, html } : c)) : r)) };
    else if (b.type === "compare") { const k = p[0] as "left" | "right"; next = { ...b, [k]: p[1] === "title" ? { ...b[k], title: html } : { ...b[k], items: [...el.children].map((c) => clean(c)) } }; }
    else if (b.type === "callout") next = { ...b, title: html || undefined }; else if (b.type === "cover") next = { ...b, [path]: path === "number" || path === "author" ? (el.textContent ?? "") : html };
    if (JSON.stringify(next) === JSON.stringify(b)) return; this.h.store.set((d) => update(d, b.id, () => next), "field" + b.id + path); if (caret) this.aim(caret);
  };

  key = (e: React.KeyboardEvent<HTMLElement>, b0: Block, el: HTMLElement, from: number) => {
    const b = this.now(b0), st = this.h.store; if (!b) return; const mod = e.ctrlKey || e.metaKey, k = e.key, path = el.dataset.path, stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (mod && k.toLowerCase() === "z") { stop(); if (e.shiftKey) st.redo(); else st.undo(); return; } if (mod && k.toLowerCase() === "y") { stop(); st.redo(); return; }
    if (mod && k.toLowerCase() === "u" && b.type !== "code") return; const sel = selectionIn(el), at = (sel?.from ?? 0) + from, flat = !!sel && sel.from === sel.to, blocks = this.doc.blocks, i = blocks.indexOf(b), prev = blocks[i - 1];
    if (mod && k === "Enter") { stop(); const n = paragraph(); st.set((d) => insert(d, b.id, [n])); this.aim({ block: n.id, offset: 0 }); return; }
    if ((k === "ArrowUp" || k === "ArrowDown") && !e.shiftKey && flat) { const r = caretRect(), box = el.getBoundingClientRect(); if (r && (k === "ArrowUp" ? r.top - box.top < r.height * 0.7 : box.bottom - r.bottom < r.height * 0.7)) { const all = [...document.querySelectorAll<HTMLElement>(".nc-live [contenteditable=true], .nc-live [contenteditable=plaintext-only]")], j = all.indexOf(el), n = all[j + (k === "ArrowUp" ? -1 : 1)]; if (n && !path?.startsWith("rows")) { stop(); place(n, k === "ArrowUp" ? lengthOf(n) : 0); n.scrollIntoView({ block: "nearest" }); } } return; }
    if (b.type === "code") { if (k === "Tab") { stop(); document.execCommand("insertText", false, "    "); } else if (k === "Backspace" && !b.text) { stop(); st.set((d) => update(d, b.id, () => ({ id: b.id, type: "paragraph", html: "" }))); this.aim({ block: b.id, offset: 0 }); } return; }
    if (path) {
      if (b.type === "table" && k === "Tab") { const [, r, c] = path.split(".").map(Number), w = b.rows[0].length; let n = r * w + c + (e.shiftKey ? -1 : 1); while (b.rows[Math.floor(n / w)] && !b.rows[Math.floor(n / w)][n % w]) n += e.shiftKey ? -1 : 1; if (n < 0) return; stop(); if (n >= b.rows.length * w) st.set((d) => update(d, b.id, (x) => (x.type === "table" ? { ...x, rows: [...x.rows, x.align.map(() => ({ html: "" }))] } : x))); this.aim({ block: b.id, path: `rows.${Math.floor(n / w)}.${n % w}`, offset: 0 }); this.kick(); return; }
      if (k === "Enter" && !e.shiftKey && (path === "title" || path.endsWith(".title") || path === "number" || path === "author" || path === "subtitle")) { stop(); if (b.type === "callout") { this.aim({ block: b.id, offset: 0 }); this.kick(); } } else if (k === "Enter" && b.type === "table") { stop(); document.execCommand("insertLineBreak"); } return;
    }
    if (b.type === "list") {
      const li = (getSelection()?.anchorNode instanceof HTMLElement ? (getSelection()!.anchorNode as HTMLElement) : getSelection()?.anchorNode?.parentElement)?.closest("li"); if (!li) return; const n = Number(li.dataset.i), it = b.items[n], r = getSelection()!.getRangeAt(0), o = offsetIn(li, r.startContainer, r.startOffset); if (!it) return;
      if (k === "Tab") { stop(); st.set((d) => listItems(d, b.id, (l) => l.map((x, j) => (j === n ? { ...x, level: Math.max(0, Math.min(4, (l[n - 1]?.level ?? -1) + 1, x.level + (e.shiftKey ? -1 : 1))) } : x)))); this.aim({ block: b.id, item: n, offset: o }); }
      else if (k === "Enter" && !e.shiftKey) { stop(); if (!r.collapsed) document.execCommand("delete"); const cur = (this.now(b) as typeof b).items[n]; if (!plain(cur.html)) { if (cur.level) { st.set((d) => listItems(d, b.id, (l) => l.map((x, j) => (j === n ? { ...x, level: x.level - 1 } : x)))); this.aim({ block: b.id, item: n, offset: 0 }); } else this.leaveList(b, n); return; } const cont = li.dataset.cont !== undefined ? locate(starts(b.items), from).o : 0, a = slice(cur.html, 0, o + cont), z = slice(cur.html, o + cont, 1e9), whole = o + cont <= 0; st.set((d) => listItems(d, b.id, (l) => [...l.slice(0, n), { ...cur, html: whole ? "" : a }, { ...cur, html: whole ? cur.html : lengthOf(fragment(cur.html)) <= o + cont ? "" : z, ...(cur.done === undefined ? {} : { done: false }) }, ...l.slice(n + 1)])); this.aim({ block: b.id, item: n + 1, offset: 0 }); }
      else if (k === "Backspace" && flat && o === 0 && li.dataset.cont === undefined) { stop(); if (it.level) { st.set((d) => listItems(d, b.id, (l) => l.map((x, j) => (j === n ? { ...x, level: x.level - 1 } : x)))); this.aim({ block: b.id, item: n, offset: 0 }); } else if (n === 0) this.leaveList(b, 0, true); else { const len = lengthOf(fragment(b.items[n - 1].html)); st.set((d) => listItems(d, b.id, (l) => [...l.slice(0, n - 1), { ...l[n - 1], html: l[n - 1].html + l[n].html }, ...l.slice(n + 1)])); this.aim({ block: b.id, item: n - 1, offset: len }); } } return;
    }
    if (!("html" in b)) return;
    if (k === "Enter" && !e.shiftKey) {
      stop(); if (b.type === "callout" || b.type === "quote") { const t = b.html; if (flat && at >= lengthOf(fragment(t)) && /(<br>)$/.test(clean(el) + (el.innerHTML.match(/<br>\s*$/) ? "<br>" : "")) && !plain(slice(t, Math.max(0, at - 1), at)).trim()) { const n = paragraph(); st.set((d) => insert(update(d, b.id, (x) => ({ ...x, html: t.replace(/(<br>)+$/, "") }) as Block), b.id, [n])); this.aim({ block: n.id, offset: 0 }); } else document.execCommand("insertLineBreak"); return; }
      if (!flat && sel) document.execCommand("delete"); const cur = this.now(b)!, r = split(this.doc, cur, at); if (r) { st.set(() => r.doc); this.aim({ block: r.id, offset: 0 }); }
    } else if (k === "Backspace" && flat && at === 0) {
      if (b.type === "heading" || b.type === "quote" || (b.type === "callout" && !plain(b.html))) { stop(); st.set((d) => update(d, b.id, (x) => convert(x, { type: "paragraph" }))); this.aim({ block: b.id, offset: 0 }); return; }
      if (b.type !== "paragraph" || !prev) return; stop(); if (prev.type === "list") { const n = prev.items.length - 1, len = lengthOf(fragment(prev.items[n].html)); st.set((d) => remove(listItems(d, prev.id, (l) => l.map((x, j) => (j === n ? { ...x, html: x.html + b.html } : x))), [b.id])); this.aim({ block: prev.id, item: n, offset: len }); } else if ("html" in prev) { const len = lengthOf(fragment(prev.html)); st.set((d) => remove(update(d, prev.id, (x) => ({ ...x, html: prev.html + (prev.type === "callout" && prev.html && b.html ? "<br>" : "") + b.html }) as Block), [b.id])); this.aim({ block: prev.id, offset: len }); } else if (!plain(b.html)) { st.set((d) => remove(d, [b.id])); } else if (["pagebreak", "divider", "spacer"].includes(prev.type)) st.set((d) => remove(d, [prev.id]));
    } else if (k === " " && flat && b.type === "paragraph" && at <= 4 && at > 0) {
      const t = plain(clean(el)).slice(0, at), rest = slice(clean(el), at, 1e9), set = (n: Block, item = false) => { stop(); st.set((d) => update(d, b.id, () => n)); this.aim({ block: b.id, offset: 0, ...(item ? { item: 0 } : {}) }); this.kick(); }, base = { id: b.id };
      if (/^#{1,4}$/.test(t)) set({ ...base, type: "heading", level: t.length as 1, html: rest }); else if (/^[-*•]$/.test(t)) set({ ...base, type: "list", ordered: false, items: [{ html: rest, level: 0 }] }, true); else if (/^1[.)]$/.test(t)) set({ ...base, type: "list", ordered: true, items: [{ html: rest, level: 0 }] }, true); else if (/^\[\s?\]?$/.test(t) && t.includes("]")) set({ ...base, type: "list", ordered: false, items: [{ html: rest, level: 0, done: false }] }, true); else if (t === ">") set({ ...base, type: "quote", html: rest }); else if (t === "$$") { const n = { ...make.math(), ...base } as Block; set(n); this.h.open(n); } else if (t === "```") set({ ...base, type: "code", lang: "", text: plain(rest) });
    } else if (k === "/" && b.type === "paragraph" && !plain(clean(el)).trim()) { const r = el.getBoundingClientRect(); stop(); this.h.slash(b, r); }
  };
  /** Makes React look again when only the caret has to move. */
  private kick() { this.h.store.set((d) => ({ ...d, blocks: [...d.blocks] }), "caret"); }
  private leaveList(b: Extract<Block, { type: "list" }>, n: number, keep = false) { const p = paragraph(keep ? b.items[n].html : ""), after = b.items.slice(n + 1), before = b.items.slice(0, n), list: Block[] = [...(before.length ? [{ ...b, items: before }] : []), p, ...(after.length ? [{ ...b, id: before.length ? newId() : b.id, items: after }] : [])]; this.h.store.set((d) => { const i = d.blocks.findIndex((x) => x.id === b.id); return { ...d, blocks: [...d.blocks.slice(0, i), ...list, ...d.blocks.slice(i + 1)] }; }); this.aim({ block: p.id, offset: 0 }); }

  paste = async (e: React.ClipboardEvent<HTMLElement>, b: Block, el: HTMLElement) => {
    const c = e.clipboardData, text = c.getData("text/plain"), html = c.getData("text/html"), pics = [...c.files].filter((f) => f.type.startsWith("image/")); e.preventDefault(); e.stopPropagation();
    if (pics.length && !text) { for (const f of pics) await this.picture(f, b.id); return; } if (b.type === "code" || el.dataset.path === "number" || el.dataset.path === "author") { document.execCommand("insertText", false, text); return; }
    const rich = /<(h[1-6]|ul|ol|table|pre|img|blockquote)[\s>]/i.test(html), many = /\n\s*\n|\n\s*([-*•#>|]|\d+[.)])\s|^#{1,4}\s|^\s*[A-Z ]{3,20}:\s*$/m.test(text) || (/\n/.test(text.trim()) && b.type === "paragraph");
    if (!el.dataset.path && (rich || many)) { const r = { assets: [] as Asset[], warnings: [] as string[] }, md = rich && !/^#{1,4}\s|^```|^[A-Z ]{3,20}:\s*$/m.test(text) ? await htmlToMarkdown(html, r) : text, blocks = parseMarkdown(md).blocks; if (blocks.length > 1 || (blocks[0] && blocks[0].type !== "paragraph")) { for (const a of r.assets) { await saveAsset(a); this.h.addAsset(a); } this.h.store.set((d) => { const cur = d.blocks.find((x) => x.id === b.id), empty = cur?.type === "paragraph" && !plain(cur.html).trim(), n = insert(d, b.id, blocks); return empty ? remove(n, [b.id]) : n; }); this.h.focusSoon(blocks.at(-1)!.id); return; } }
    document.execCommand("insertHTML", false, html && !/<table/i.test(html) ? clean(html).replace(/ style="[^"]*"/g, "") || text : text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>"));
  };
  async picture(f: File, after: string | null) { const a = await makeAsset(f, f.name || "Picture"); await saveAsset(a); this.h.addAsset(a); const b: Block = { id: newId(), type: "image", asset: a.id, alt: a.name.replace(/\.\w+$/, "") }; this.h.store.set((d) => insert(d, after ?? d.blocks.at(-1)?.id ?? null, [b])); return b; }
}
export type { ListItem };
