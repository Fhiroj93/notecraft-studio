import { leaves } from "../model/html";
import type { Block } from "../model/types";

export interface Caret { block: string; path?: string; item?: number; offset: number; /** End of a selection, when it isn't just a caret */ end?: number }
/** Position inside an element as a number of characters. */
export function offsetIn(el: Node, node: Node, offset: number): number {
  const all = leaves(el); let at = 0;
  if (node.nodeType === 3) { const l = all.find((x) => x.node === node); if (l) return l.start + offset; }
  for (const l of all) { const before = node.nodeType === 1 && node.childNodes[offset] ? !!(node.childNodes[offset].compareDocumentPosition(l.node) & Node.DOCUMENT_POSITION_PRECEDING) && !node.childNodes[offset].contains(l.node) : !!(node.compareDocumentPosition(l.node) & (Node.DOCUMENT_POSITION_PRECEDING | Node.DOCUMENT_POSITION_CONTAINED_BY)); if (before) at = l.start + l.length; }
  return at;
}
export function selectionIn(el: HTMLElement): { from: number; to: number } | null { const s = getSelection(); if (!s?.rangeCount) return null; const r = s.getRangeAt(0); if (!el.contains(r.startContainer) || !el.contains(r.endContainer)) return null; return { from: offsetIn(el, r.startContainer, r.startOffset), to: r.collapsed ? offsetIn(el, r.startContainer, r.startOffset) : offsetIn(el, r.endContainer, r.endOffset) }; }
export function place(el: HTMLElement, from: number, to = from) {
  const all = leaves(el), r = document.createRange(), find = (o: number): [Node, number] => { for (const l of all) if (o <= l.start + l.length && (o > l.start || l.start === 0 || l.node.nodeType === 3)) { if (l.node.nodeType === 3) return [l.node, Math.max(0, o - l.start)]; const p = l.node.parentNode!, k = [...p.childNodes].indexOf(l.node as ChildNode); return [p, o > l.start && (l.node as HTMLElement).tagName !== "BR" ? k + 1 : k + (o > l.start && l !== all.at(-1) ? 1 : 0)]; } return [el, el.childNodes.length]; };
  const a = find(from), b = find(to); r.setStart(...a); r.setEnd(...b);
  el.focus({ preventScroll: true }); const s = getSelection()!; s.removeAllRanges(); s.addRange(r);
}
/** For lists the position is counted inside one item, because items can be empty. */
export function currentCaret(b: Block, el: HTMLElement, from: number, path?: string): Caret | null {
  const s = getSelection(); if (!s?.rangeCount || !el.contains(s.anchorNode)) return null; const r = s.getRangeAt(0);
  if (el.tagName === "UL") { const li = (r.startContainer.nodeType === 1 ? (r.startContainer as HTMLElement) : r.startContainer.parentElement)?.closest("li"); if (!li || !el.contains(li)) return null; const i = [...el.children].indexOf(li), first = Number((el.children[0] as HTMLElement).dataset.i ?? 0), cont = li.dataset.cont !== undefined ? Number(li.dataset.o ?? 0) : 0; return { block: b.id, path, item: first + i, offset: offsetIn(li, r.startContainer, r.startOffset) + cont, ...(!r.collapsed && li.contains(r.endContainer) ? { end: offsetIn(li, r.endContainer, r.endOffset) + cont } : {}) }; }
  return { block: b.id, path, offset: offsetIn(el, r.startContainer, r.startOffset) + from, ...(!r.collapsed && el.contains(r.endContainer) ? { end: offsetIn(el, r.endContainer, r.endOffset) + from } : {}) };
}
export function caretRect(): DOMRect | null { const s = getSelection(); if (!s?.rangeCount) return null; const r = s.getRangeAt(0).cloneRange(); r.collapse(true); const c = r.getClientRects()[0]; if (c) return c; const n = r.startContainer; return n.nodeType === 1 ? ((n.childNodes[r.startOffset] as HTMLElement)?.getBoundingClientRect?.() ?? (n as HTMLElement).getBoundingClientRect()) : null; }
