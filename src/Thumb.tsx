import { memo, useEffect, useMemo, useRef, useState } from "react";
import { pageSize } from "./design/base";
import type { Block, Design, Doc } from "./model/types";
import type { AssetInfo } from "./render/BlockView";
import PageView from "./render/PageView";
import { useLayout } from "./render/useLayout";

/** Two pages side by side on phones, the given width elsewhere. */
export const fitWidth = (w: number) => (innerWidth < 560 ? Math.min(w, Math.floor((innerWidth - 84) / 2)) : w);
export const NO_ASSETS = new Map<string, AssetInfo>();
/** True once the element has come near the screen. Pages are only laid out when someone could see them. */
export function useSeen<T extends Element>(margin = "400px") { const ref = useRef<T>(null), [seen, set] = useState(false); useEffect(() => { const el = ref.current; if (!el || seen) return; const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) set(true); }, { rootMargin: margin }); o.observe(el); return () => o.disconnect(); }, [seen, margin]); return [ref, seen] as const; }
const Live = memo(function Live({ doc, width, page, assets }: { doc: Doc; width: number; page: number; assets: Map<string, AssetInfo> }) {
  const l = useLayout(doc, assets), p = l.pages[Math.min(page, l.pages.length - 1)], k = width / l.size.w;
  return <><style>{l.css}</style>{l.measurer}{p && <div className={`thumb-in ${l.ready ? "" : "wait"}`} style={{ transform: `scale(${k})`, width: l.size.w, height: l.size.h }}><PageView doc={doc} layout={l} page={p} /></div>}</>;
});
/** A real page at a small size, drawn by the same engine as the editor and the exports. */
export default memo(function Thumb({ doc, design, width, page = 0, assets = NO_ASSETS, limit = 14 }: { doc: Doc; design?: Design; width: number; page?: number; assets?: Map<string, AssetInfo>; limit?: number }) {
  const [ref, seen] = useSeen<HTMLDivElement>(), d = useMemo(() => ({ ...doc, design: design ?? doc.design, blocks: head(doc.blocks, limit), floats: design ? [] : doc.floats.filter((f) => f.page <= page) }), [doc, design, limit, page]), s = pageSize(d.design.page);
  return <div ref={ref} className="thumb" style={{ width, height: (width * s.h) / s.w, background: d.design.paper.color }} inert>{seen && <Live doc={d} width={width} page={page} assets={assets} />}</div>;
});
const head = (b: Block[], n: number) => { const first = b[0]?.type === "cover" ? 1 : n; return b.slice(0, first); };
