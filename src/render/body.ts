import hljs from "highlight.js/lib/common";
import katex from "katex";
import "katex/contrib/mhchem";
import { escapeHtml, fragment, isAtom } from "../model/html";
import type { Block, Design, Hand, ListItem } from "../model/types";
import { random, seedOf } from "./rough";

const mathCache = new Map<string, string>();
export function math(tex: string, display = false): string {
  const k = (display ? "D" : "I") + tex; let h = mathCache.get(k);
  if (h === undefined) { try { h = katex.renderToString(tex || "\\square", { displayMode: display, throwOnError: true, trust: false, strict: false, output: "html" }); } catch (e) { h = `<span class="tex-bad" title="${escapeHtml((e as Error).message)}">${escapeHtml(tex)}</span>`; } if (mathCache.size > 3000) mathCache.clear(); mathCache.set(k, h); }
  return h;
}
export function mathError(tex: string): string { try { katex.renderToString(tex, { throwOnError: true, strict: false }); return ""; } catch (e) { return (e as Error).message.replace(/^KaTeX parse error:\s*/, ""); } }

const AMOUNT = { neat: [0.5, 0.12, 0.05], natural: [1.05, 0.28, 0.1], casual: [1.9, 0.5, 0.18] } as const;
/** Fills in formulas and, for handwriting, moves each word a little. Only the look changes, never the text. */
export function decorate(html: string, hand: Hand | null, seed: string, notes?: Map<string, number>): string {
  const active = hand?.on; if (!active && !/data-(tex|note)/.test(html)) return html || "<br>";
  const root = fragment(html), r = random(seedOf(seed)), [dy, ls, fade] = AMOUNT[hand?.level ?? "neat"];
  const walk = (n: Node) => {
    if (n.nodeType === 3) {
      if (!active) return;
      const box = document.createElement("template"); let out = "";
      for (const part of (n as Text).data.split(/(\s+)/)) { if (!part) continue; if (/^\s/.test(part)) { out += escapeHtml(part); continue; } out += `<span class="w" style="top:${((r() - 0.5) * 2 * dy).toFixed(2)}px;letter-spacing:${((r() - 0.5) * 2 * ls).toFixed(2)}px;opacity:${(1 - r() * fade * (hand!.ink > 0 ? 1 : 0)).toFixed(2)}">${escapeHtml(part)}</span>`; }
      box.innerHTML = out; (n as ChildNode).replaceWith(box.content); return;
    }
    const el = n as HTMLElement;
    if (isAtom(el)) { if (el.dataset?.tex !== undefined) { el.innerHTML = math(el.dataset.tex); el.contentEditable = "false"; el.className = "tex"; } else if (el.dataset?.note !== undefined) { el.textContent = String(notes?.get(el.dataset.note) ?? el.dataset.note); el.contentEditable = "false"; } return; }
    [...el.childNodes].forEach(walk);
  };
  [...root.childNodes].forEach(walk);
  return root.innerHTML || "<br>";
}
export function listBody(b: { items: ListItem[]; ordered: boolean; start?: number }, hand: Hand | null, id: string, notes?: Map<string, number>): string {
  const n: number[] = [];
  return b.items.map((it, i) => {
    n.length = it.level + 1; n[it.level] = (n[it.level] ?? (it.level ? 0 : (b.start ?? 1) - 1)) + 1;
    const k = n[it.level], mark = !b.ordered ? "" : it.level === 0 ? `${k}.` : it.level === 1 ? `${String.fromCharCode(96 + ((k - 1) % 26) + 1)}.` : `${["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"][k - 1] ?? k}.`;
    return `<li data-i="${i}" data-l="${it.level}"${mark ? ` data-m="${mark}"` : ""}${it.done !== undefined ? ` data-done="${it.done}"` : ""}>${decorate(it.html, hand, id + i, notes)}</li>`;
  }).join("");
}
const ALIAS: Record<string, string> = { js: "javascript", ts: "typescript", py: "python", sh: "bash", shell: "bash", console: "bash", terminal: "bash", "c++": "cpp", cs: "csharp", yml: "yaml", html: "xml", tsx: "typescript", jsx: "javascript", rs: "rust", kt: "kotlin", golang: "go" };
export const LANGUAGES = ["", ...hljs.listLanguages().sort()];
export function codeBody(text: string, lang: string): string { const l = ALIAS[lang] ?? lang; try { return (l && hljs.getLanguage(l) ? hljs.highlight(text, { language: l, ignoreIllegals: true }).value : escapeHtml(text)) || "<br>"; } catch { return escapeHtml(text); } }

/** The flowing text of a block as HTML, or null for blocks without any. This is what gets split across pages. */
export function bodyOf(b: Block, d: Design, notes?: Map<string, number>): string | null {
  const h = d.hand.on ? d.hand : null;
  switch (b.type) {
    case "heading": case "paragraph": case "quote": case "callout": return decorate(b.html, h, b.id, notes);
    case "list": return listBody(b, h, b.id, notes);
    case "code": return codeBody(b.text, b.lang);
    case "footnotes": return b.items.map((i, k) => `<li data-i="${k}" data-l="0" data-m="${notes?.get(i.id) ?? k + 1}.">${decorate(i.html, h, b.id + k)}</li>`).join("");
    default: return null;
  }
}
