import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import katexCss from "katex/dist/katex.min.css?inline";
import { fontsIn } from "../design/base";
import { customFonts, SCRIPTS } from "../design/fonts";
import { toText } from "../model/serialize";
import type { Doc } from "../model/types";
import docCss from "../render/doc.css?inline";
import type { AssetInfo } from "../render/BlockView";
import { pendingDiagrams } from "../render/MermaidView";
import PageView from "../render/PageView";
import { useLayout, type Layout } from "../render/useLayout";

export interface Stage { root: HTMLElement; pages: HTMLElement[]; layout: Layout; destroy(): void }
function Pages({ doc, assets, done, marks }: { doc: Doc; assets: Map<string, AssetInfo>; done(l: Layout): void; marks: boolean }) {
  const l = useLayout(doc, assets); useEffect(() => { if (l.ready) done(l); });
  return <><style>{l.css}</style>{l.measurer}{l.pages.map((p) => (marks ? <div key={p.index} className="nc-sheet" style={{ width: l.size.w + 60, height: l.size.h + 60 }}><svg width={l.size.w + 60} height={l.size.h + 60}><path d={[[30, 30, -1, -1], [l.size.w + 30, 30, 1, -1], [30, l.size.h + 30, -1, 1], [l.size.w + 30, l.size.h + 30, 1, 1]].map(([x, y, a, b]) => `M${x + a * 8} ${y}h${a * 18}M${x} ${y + b * 8}v${b * 18}`).join("")} stroke="#000" strokeWidth={0.6} /></svg><div className="nc-trim"><PageView doc={doc} layout={l} page={p} /></div></div> : <PageView key={p.index} doc={doc} layout={l} page={p} />))}</>;
}
/** Renders the finished pages away from the editor, using the same components, and waits until everything has loaded. */
export async function openStage(doc: Doc, assets: Map<string, AssetInfo>, o: { print?: boolean; marks?: boolean } = {}): Promise<Stage> {
  const root = document.createElement("div"); root.id = "nc-stage"; root.className = o.print ? "print" : "away"; document.body.append(root); const r = createRoot(root), destroy = () => { r.unmount(); root.remove(); };
  try {
    let latest: Layout | null = null, last = 0; r.render(<Pages doc={doc} assets={assets} marks={!!o.marks} done={(l) => { if (l !== latest) last = performance.now(); latest = l; }} />);
    const end = performance.now() + 60_000; for (;;) { await new Promise((f) => setTimeout(f, 60)); await pendingDiagrams(); if (latest && performance.now() - last > 160) break; if (performance.now() > end) throw new Error("Preparing the pages took too long. Close other tabs and try again."); }
    await document.fonts.ready; await Promise.all([...root.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
    return { root, pages: [...root.querySelectorAll<HTMLElement>(".nc-page")], layout: latest!, destroy };
  } catch (e) { destroy(); throw e; }
}

const b64 = async (b: Blob): Promise<string> => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(b); }), fontData = new Map<string, Promise<string>>();
const inRange = (range: string, codes: number[]) => !range || range.split(",").some((r) => { const m = /U\+([0-9A-F?]+)(?:-([0-9A-F]+))?/i.exec(r); if (!m) return true; const a = parseInt(m[1].replace(/\?/g, "0"), 16), z = parseInt(m[2] ?? m[1].replace(/\?/g, "F"), 16); return codes.some((c) => c >= a && c <= z); });
/** The font files a document really uses, as CSS with the data inside. */
async function fontCss(doc: Doc, root: HTMLElement): Promise<string> {
  const text = toText(doc.blocks) + root.textContent, codes = [...new Set([...text].map((c) => c.codePointAt(0)!))], used = new Set([...fontsIn(doc.design), ...Object.values(SCRIPTS).filter((s) => s.test.test(text)).map((s) => s.fallback), "JetBrains Mono", ...[...root.innerHTML.matchAll(/font-family:\s*(?:&quot;|["'])([^"'&]+)/g)].map((m) => m[1])]), math = !!root.querySelector(".katex"), jobs: Promise<string>[] = [];
  for (const sheet of document.styleSheets) { let rules: CSSRuleList; try { rules = sheet.cssRules; } catch { continue; } for (const r of rules) { if (!(r instanceof CSSFontFaceRule)) continue; const fam = r.style.getPropertyValue("font-family").replace(/["']/g, ""); if (!(used.has(fam) || (math && fam.startsWith("KaTeX")))) continue; if (!inRange(r.style.getPropertyValue("unicode-range"), codes)) continue; const src = /url\("?([^")]+)"?\)/.exec(r.style.getPropertyValue("src"))?.[1]; if (!src) continue; const url = new URL(src, sheet.href ?? location.href).href; let p = fontData.get(url); if (!p) { p = fetch(url).then((x) => x.blob()).then(b64); fontData.set(url, p); } jobs.push(p.then((d) => `@font-face{font-family:"${fam}";font-weight:${r.style.getPropertyValue("font-weight") || 400};font-style:${r.style.getPropertyValue("font-style") || "normal"};src:url(${d})}`).catch(() => "")); } }
  for (const f of customFonts()) if (used.has(f.family)) jobs.push(b64(new Blob([f.data])).then((d) => `@font-face{font-family:"${f.family}";src:url(${d})}`)); return (await Promise.all(jobs)).join("\n");
}
export interface Shooter { shoot(el: HTMLElement, scale: number, background?: string): Promise<HTMLCanvasElement> }
/** Draws parts of the stage as pictures. The browser does the drawing, so it looks the same as the preview. */
export async function shooter(doc: Doc, s: Stage): Promise<Shooter> {
  const css = [katexCss.replace(/@font-face\s*{[^}]*}/g, ""), docCss, s.layout.css, await fontCss(doc, s.root)].join("\n").replace(/&/g, "&amp;").replace(/</g, "&lt;"), urls = new Map<string, string>(); await Promise.all([...new Set([...s.root.querySelectorAll("img")].map((i) => i.src).concat([...s.root.querySelectorAll("image")].map((i) => i.getAttribute("href") ?? "")))].filter((u) => u.startsWith("blob:")).map(async (u) => { urls.set(u, await b64(await (await fetch(u)).blob())); }));
  return { async shoot(el, scale, background) {
    const box = el.getBoundingClientRect(), w = Math.ceil(box.width), h = Math.ceil(box.height), copy = el.cloneNode(true) as HTMLElement; copy.querySelectorAll("img").forEach((i) => { const d = urls.get(i.src); if (d) i.src = d; }); copy.querySelectorAll("image").forEach((i) => { const d = urls.get(i.getAttribute("href") ?? ""); if (d) i.setAttribute("href", d); }); copy.style.margin = "0";
    const html = new XMLSerializer().serializeToString(copy), wrapper = el.classList.contains("nc-page") ? "" : `nc-page ${s.layout.scope}`, svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}"><foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml"><style>${css}</style>${wrapper ? `<div class="${wrapper}" style="width:${w}px;height:${h}px;background:transparent;overflow:visible">${html}</div>` : html}</div></foreignObject></svg>`, img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await img.decode().catch(() => { throw new Error("This page couldn't be turned into a picture. Try the print option instead."); });
    // Some browsers need a moment before embedded fonts are used.
    await new Promise((f) => setTimeout(f, 40)); const c = document.createElement("canvas"); c.width = Math.round(w * scale); c.height = Math.round(h * scale); const x = c.getContext("2d")!; if (background) { x.fillStyle = background; x.fillRect(0, 0, c.width, c.height); } x.drawImage(img, 0, 0, c.width, c.height); return c;
  } };
}
export const canvasBlob = (c: HTMLCanvasElement, type: string, q = 0.92) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("The picture is too large for this browser. Choose a lower quality."))), type, q));
