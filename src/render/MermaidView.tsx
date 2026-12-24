import DOMPurify from "dompurify";
import { useEffect, useState } from "react";
import { stack } from "../design/fonts";
import type { GraphLook } from "./GraphSvg";

const cache = new Map<string, { svg: string; w: number; h: number } | { error: string }>(); let count = 0, queue: Promise<unknown> = Promise.resolve(); const listeners = new Set<() => void>();
export const pendingDiagrams = () => queue;
export const cleanSvg = (s: string) => DOMPurify.sanitize(s, { USE_PROFILES: { svg: true, svgFilters: true, html: false }, ADD_TAGS: ["style"], FORBID_TAGS: ["script", "foreignObject", "image", "a"], FORBID_ATTR: ["onload", "onclick"] }).replace(/@import[^;]+;|url\(\s*["']?(?!#)[^)]*\)/gi, "");
/** Lets the drawing fill its box. The other root styles stay, because Mermaid keeps its colors there. */
const fill = (tag: string) => { const own = /\sstyle="([^"]*)"/.exec(tag)?.[1].replace(/(max-)?(width|height)\s*:[^;]*;?/g, "") ?? ""; return tag.replace(/\sstyle="[^"]*"/, "").replace(/>$/, ` style="${own.replace(/;?\s*$/, own.trim() ? ";" : "")}width:100%;height:100%">`); };
export async function renderMermaid(source: string, l: GraphLook): Promise<{ svg: string; w: number; h: number } | { error: string }> {
  const key = [source, l.font, l.size, l.accent, l.soft, l.ink, l.paper, l.sketch].join("|"), hit = cache.get(key); if (hit) return hit;
  const job = queue.then(async () => {
    const again = cache.get(key); if (again) return again;
    let out: { svg: string; w: number; h: number } | { error: string };
    try {
      const { default: mermaid } = await import("mermaid");
      mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "base", look: l.sketch ? "handDrawn" : "classic", handDrawnSeed: 3, htmlLabels: false, flowchart: { htmlLabels: false }, fontFamily: stack(l.font), themeVariables: { fontFamily: stack(l.font), fontSize: `${l.size}px`, primaryColor: l.soft, primaryBorderColor: l.accent, primaryTextColor: l.ink, lineColor: l.ink, textColor: l.ink, background: l.paper, mainBkg: l.soft, noteBkgColor: l.soft, noteBorderColor: l.second, noteTextColor: l.ink, actorBkg: l.soft, actorBorder: l.accent, actorTextColor: l.ink, signalColor: l.ink, signalTextColor: l.ink } } as Parameters<typeof mermaid.initialize>[0]);
      const { svg } = await mermaid.render(`nc-m${++count}`, source), box = /viewBox="([-\d.e]+) ([-\d.e]+) ([\d.e]+) ([\d.e]+)"/.exec(svg);
      out = { svg: cleanSvg(svg).replace(/<svg([^>]*?)\swidth="[^"]*"/, "<svg$1").replace(/<svg[^>]*>/, fill), w: Number(box?.[3]) || 400, h: Number(box?.[4]) || 300 };
    } catch (e) { out = { error: (e as Error).message.split("\n").slice(0, 3).join(" ").slice(0, 240) }; document.querySelectorAll(`#dnc-m${count}, #nc-m${count}`).forEach((n) => { if (!n.closest(".nc-page")) n.remove(); }); }
    cache.set(key, out); listeners.forEach((f) => f()); return out;
  });
  queue = job.catch(() => {}); return job;
}
/** Tells the layout that a drawing now has its real size. */
export const onDiagramReady = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export default function MermaidView({ source, look, maxWidth, maxHeight }: { source: string; look: GraphLook; maxWidth: number; maxHeight: number }) {
  const key = [source, look.font, look.size, look.accent, look.soft, look.ink, look.paper, look.sketch].join("|"), [, tick] = useState(0), r = cache.get(key);
  useEffect(() => { let on = true; if (!cache.has(key)) renderMermaid(source, look).then(() => on && tick((n) => n + 1)); return () => { on = false; }; }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!r) return <div className="nc-missing" style={{ height: 160 }}>Drawing the diagram…</div>;
  if ("error" in r) return <div className="nc-missing bad">This Mermaid text can&rsquo;t be drawn. {r.error}</div>;
  const k = Math.min(1, maxWidth / r.w, maxHeight / r.h); return <div className="nc-mermaid" style={{ width: r.w * k, height: r.h * k }} dangerouslySetInnerHTML={{ __html: r.svg }} />;
}
