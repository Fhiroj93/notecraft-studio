import { place, selectionIn } from "./caret";
/** Character formatting on the live selection. The bridge picks up the change like any other typing. */
let kept: { host: HTMLElement; block?: string; path?: string; from: number; to: number } | null = null;
export const liveHost = (n: Node | null): HTMLElement | null => ((n?.nodeType === 1 ? (n as HTMLElement) : n?.parentElement)?.closest<HTMLElement>(".nc-live [contenteditable=true], .nc-live [contenteditable=plaintext-only]") ?? null);
/** Kept as positions in the text, because the elements inside can be drawn again at any time. */
export function remember() { const s = getSelection(), host = s?.rangeCount ? liveHost(s.anchorNode) : null, at = host && selectionIn(host); if (host && at) kept = { host, block: host.closest<HTMLElement>("[data-block]")?.dataset.block, path: host.dataset.path, ...at }; }
const hostOf = (): HTMLElement | null => { if (!kept) return null; if (kept.host.isConnected) return kept.host; const k = kept; return [...document.querySelectorAll<HTMLElement>(`.nc-live [data-block="${CSS.escape(k.block ?? "")}"] [contenteditable]`)].find((e) => e.dataset.path === k.path && e.isContentEditable) ?? null; };
/** Menus take the focus away, so the last selection on the page is put back first. */
export function recall(): Range | null { const h = hostOf(); if (!kept || !h) return null; const now = document.activeElement === h ? selectionIn(h) : null; if (!now || now.from !== kept.from || now.to !== kept.to) { h.focus({ preventScroll: true }); place(h, kept.from, kept.to); } const s = getSelection(); return s?.rangeCount ? s.getRangeAt(0) : null; }
export const forget = () => { kept = null; };
export const hasText = () => !!kept && kept.from !== kept.to && !!hostOf();
export function command(name: string, value?: string, css = false): boolean { if (!recall()) return false; document.execCommand("styleWithCSS", false, String(css)); document.execCommand(name, false, value); remember(); return true; }
const changed = (h: HTMLElement) => h.dispatchEvent(new InputEvent("input", { bubbles: true }));
export function wrap(tag: "span" | "code", css: Partial<Record<"fontFamily" | "fontSize", string>> = {}): boolean {
  const r = recall(), h = r && liveHost(r.startContainer); if (!r || !h || r.collapsed) return false; const inside = (r.commonAncestorContainer.nodeType === 1 ? (r.commonAncestorContainer as HTMLElement) : r.commonAncestorContainer.parentElement!).closest("code");
  if (tag === "code" && inside && h.contains(inside)) { inside.replaceWith(...inside.childNodes); changed(h); return true; }
  const parts = [...h.querySelectorAll("li")].filter((li) => r.intersectsNode(li)), made: HTMLElement[] = [];
  for (const p of parts.length ? parts : [h]) { const x = document.createRange(); x.selectNodeContents(p); if (x.compareBoundaryPoints(Range.START_TO_START, r) < 0) x.setStart(r.startContainer, r.startOffset); if (x.compareBoundaryPoints(Range.END_TO_END, r) > 0) x.setEnd(r.endContainer, r.endOffset); if (x.collapsed) continue; const e = document.createElement(tag); e.append(x.extractContents()); Object.assign(e.style, css); for (const k of Object.keys(css) as (keyof typeof css)[]) e.querySelectorAll<HTMLElement>("span").forEach((s) => { s.style[k] = ""; }); if (tag === "code") e.querySelectorAll("code").forEach((c) => c.replaceWith(...c.childNodes)); x.insertNode(e); made.push(e); }
  if (made.length) { const s = document.createRange(); s.setStartBefore(made[0]); s.setEndAfter(made.at(-1)!); const g = getSelection()!; g.removeAllRanges(); g.addRange(s); remember(); changed(h); } return true;
}
export function insertAtom(data: { tex?: string; note?: string }): boolean { const r = recall(), h = r && liveHost(r.startContainer); if (!r || !h) return false; r.deleteContents(); const e = document.createElement(data.note ? "sup" : "span"); if (data.tex !== undefined) e.dataset.tex = data.tex; if (data.note !== undefined) e.dataset.note = data.note; e.contentEditable = "false"; r.insertNode(e); r.setStartAfter(e); r.collapse(true); const s = getSelection()!; s.removeAllRanges(); s.addRange(r); remember(); changed(h); return true; }
export function changeAtom(e: HTMLElement, tex: string) { const h = liveHost(e.parentElement); if (tex) e.dataset.tex = tex; else e.remove(); if (h) { h.focus({ preventScroll: true }); changed(h); h.blur(); } }
export const states = () => { try { return ["bold", "italic", "underline", "strikeThrough"].map((c) => document.queryCommandState(c)).join(); } catch { return ""; } };
