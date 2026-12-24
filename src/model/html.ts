import type { Html } from "./types";

export const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const parser = () => new DOMParser();
export function fragment(html: string): HTMLElement { return parser().parseFromString(`<body><div>${html}</div></body>`, "text/html").body.firstElementChild as HTMLElement; }

/** Something that can't be split: a formula, a line break or a picture. It counts as one character. */
export const isAtom = (n: Node): boolean => n.nodeType === 1 && ((n as HTMLElement).tagName === "BR" || (n as HTMLElement).dataset.tex !== undefined || (n as HTMLElement).dataset.note !== undefined);
export interface Leaf { node: Node; start: number; length: number }
/** The text of an element as a flat list, so a position is one number. Used for caret, search and page breaks. */
export function leaves(root: Node): Leaf[] {
  const out: Leaf[] = []; let at = 0;
  const walk = (n: Node) => {
    if (n.nodeType === 3) { const length = (n as Text).data.length; if (length) { out.push({ node: n, start: at, length }); at += length; } }
    else if (isAtom(n)) { out.push({ node: n, start: at, length: 1 }); at++; }
    else if (!(n as HTMLElement).dataset?.skip) n.childNodes.forEach(walk);
  };
  walk(root);
  return out;
}
export const lengthOf = (root: Node) => { const l = leaves(root).at(-1); return l ? l.start + l.length : 0; };
export const plain = (html: Html) => leaves(fragment(html)).map((l) => (l.node.nodeType === 3 ? (l.node as Text).data : (l.node as HTMLElement).tagName === "BR" ? "\n" : `$${(l.node as HTMLElement).dataset.tex ?? ""}$`)).join("");

/** Copies the part of an HTML string between two positions, keeping the tags around it. */
export function slice(html: string, from: number, to: number): string {
  const root = fragment(html), all = leaves(root), end = all.at(-1) ? all.at(-1)!.start + all.at(-1)!.length : 0;
  if (from <= 0 && to >= end) return html;
  const keep = new Set<Node>();
  for (const l of all) {
    const a = Math.max(from, l.start), b = Math.min(to, l.start + l.length);
    if (a >= b) continue;
    if (l.node.nodeType === 3) (l.node as Text).data = (l.node as Text).data.slice(a - l.start, b - l.start);
    for (let n: Node | null = l.node; n && n !== root; n = n.parentNode) keep.add(n);
  }
  const cut = new Set<Node>();
  // Mark a list item that began earlier, so it doesn't get a second bullet.
  root.querySelectorAll("li").forEach((li) => { const first = all.find((l) => li.contains(l.node)); if (first && keep.has(li) && first.start < from) li.setAttribute("data-cont", ""); });
  const prune = (n: Node) => [...n.childNodes].forEach((c) => { if (!keep.has(c)) cut.add(c); else if (!isAtom(c)) prune(c); });
  prune(root); cut.forEach((n) => n.parentNode?.removeChild(n));
  return root.innerHTML;
}

const COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%/]+\)|[a-z]{3,20})$/i;
const hex = (c: string) => { const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(c); if (/^(transparent|inherit|initial|unset|currentcolor)$/i.test(c)) return ""; return m ? (m[4] === "0" ? "" : "#" + [m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, "0")).join("")) : c; };
const RENAME: Record<string, string> = { STRONG: "b", B: "b", EM: "i", I: "i", CITE: "i", DFN: "i", U: "u", INS: "u", S: "s", STRIKE: "s", DEL: "s", MARK: "mark", CODE: "code", KBD: "code", TT: "code", SUB: "sub", SUP: "sup", A: "a", SPAN: "span", FONT: "span" };
const DROP = new Set(["SCRIPT", "STYLE", "TEMPLATE", "IFRAME", "OBJECT", "EMBED", "NOSCRIPT", "TITLE", "HEAD", "SVG", "MATH"]);

/**
 * Reduces any HTML to the small set the document format allows. Used for pasted text, imports,
 * opened projects and everything typed in the editor. Nothing else ever reaches the page.
 */
export function clean(source: string | Node): Html {
  const root = typeof source === "string" ? fragment(source) : source;
  const walk = (n: Node): string => {
    if (n.nodeType === 3) return escapeHtml((n as Text).data.replace(/\u200b/g, ""));
    if (n.nodeType !== 1) return "";
    const el = n as HTMLElement, tag = el.tagName.toUpperCase();
    if (el.dataset?.tex !== undefined) return `<span data-tex="${escapeHtml(el.dataset.tex)}"></span>`;
    if (el.dataset?.note !== undefined) return `<sup data-note="${escapeHtml(el.dataset.note)}"></sup>`;
    if (DROP.has(tag) || el.dataset?.skip) return "";
    if (tag === "BR") return "<br>";
    const inner = [...el.childNodes].map(walk).join("");
    if (/^(P|DIV|LI|TR|H[1-6])$/.test(tag)) return inner && el.nextSibling ? inner + "<br>" : inner;
    let name = RENAME[tag];
    if (!name) return inner;
    const s = el.style, css: string[] = [], color = hex(s?.color || el.getAttribute("color") || ""), bg = hex(s?.backgroundColor || "");
    const wrap: string[] = [];
    if (/^(bold|[6-9]00)$/.test(s?.fontWeight) && name !== "b") wrap.push("b");
    if (s?.fontStyle === "italic" && name !== "i") wrap.push("i");
    if (/underline/.test(s?.textDecorationLine || s?.textDecoration || "") && name !== "u") wrap.push("u");
    if (/line-through/.test(s?.textDecorationLine || s?.textDecoration || "") && name !== "s") wrap.push("s");
    if (color && COLOR.test(color) && name !== "mark") css.push(`color:${color}`);
    if (s?.fontFamily && /^[\w\s"',-]{1,120}$/.test(s.fontFamily)) css.push(`font-family:${s.fontFamily.split(",")[0].replace(/"/g, "'")}`);
    if (/^\d+(\.\d+)?(em|px|%)$/.test(s?.fontSize)) css.push(`font-size:${s.fontSize}`);
    let attrs = "";
    if (name === "mark" || (bg && COLOR.test(bg))) { name = name === "span" ? "mark" : name; if (name === "mark" && bg && COLOR.test(bg)) css.push(`background-color:${bg}`); }
    if (bg && COLOR.test(bg) && name !== "mark" && name !== "code") wrap.push(`mark style="background-color:${bg}"`);
    if (name === "a") { const href = el.getAttribute("href") ?? ""; if (!/^(https?:|mailto:|#)/i.test(href)) return inner; attrs = ` href="${escapeHtml(href)}"`; }
    if (css.length) attrs += ` style="${escapeHtml(css.join(";"))}"`;
    if (!inner) return "";
    let out = name === "span" && !css.length ? inner : `<${name}${attrs}>${inner}</${name}>`;
    for (const w of wrap) out = `<${w}>${out}</${w.split(" ")[0]}>`;
    return out;
  };
  return [...root.childNodes].map(walk).join("").replace(/<\/(b|i|u|s|code)><\1>/g, "").replace(/(<br>)+$/, "");
}
