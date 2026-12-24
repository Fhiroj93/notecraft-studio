import { memo } from "react";
import { plain } from "../model/html";
import type { Block, Doc } from "../model/types";
import { decorate } from "./body";
import BlockView, { Text, type Ctx } from "./BlockView";
import FloatView from "./FloatView";
import Paper from "./Paper";
import type { Fragment, PageBox } from "./paginate";
import { framesOf, isCornell, pageLabel, SUMMARY, type Layout } from "./useLayout";

export interface PageHooks { block?: (f: Fragment, el: React.ReactNode, page: PageBox) => React.ReactNode; overlay?: (page: PageBox) => React.ReactNode; floats?: boolean }
const Item = memo(function Item({ f, ctx }: { f: Fragment; ctx: Ctx }) { return <BlockView b={f.block} ctx={ctx} from={f.from} to={f.last && f.from === 0 ? undefined : f.to} rows={f.rowFrom === undefined ? undefined : [f.rowFrom, f.rowTo!]} first={f.first} last={f.last} fit={f.fit} />; }, (a, b) => a.ctx === b.ctx && a.f.fit === b.f.fit && (Object.keys(b.f) as (keyof Fragment)[]).every((k) => k === "y" || k === "space" || a.f[k] === b.f[k]));
const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k.toLowerCase()] ?? m);

/** One finished page. The editor, thumbnails and every export show this same component. */
export default memo(function PageView({ doc, layout: l, page: p, hooks }: { doc: Doc; layout: Layout; page: PageBox; hooks?: PageHooks }) {
  const d = doc.design, { w, h } = l.size, even = p.index % 2 === 1, flip = d.page.mirror && even, left = flip ? d.page.right : d.page.left, right = flip ? d.page.left : d.page.right, frames = framesOf(d, p.index), total = l.pages.length, r = d.running, quiet = !!p.cover || (r.skipFirst && p.index === 0);
  const section = (() => { for (let i = p.index; i >= 0; i--) for (const f of [...l.pages[i].frames].reverse()) for (const it of i === p.index ? f.items : [...f.items].reverse()) if (it.block.type === "heading" && it.block.level <= 2) return plain(it.block.html); return ""; })(), values = { title: doc.title, section, page: String(p.index + r.start), pages: String(total + r.start - 1), date: new Date(doc.updatedAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) };
  const head = quiet ? "" : fill(even && r.evenHeader !== undefined ? r.evenHeader : r.header, values), foot = quiet ? "" : fill(even && r.evenFooter !== undefined ? r.evenFooter : r.footer, values), no = quiet ? "" : pageLabel(d, p.index, total), pos = r.position === "outside" ? (even ? "left" : "right") : r.position, wrap = (f: Fragment, el: React.ReactNode) => (hooks?.block ? hooks.block(f, el, p) : <div key={f.block.id + f.from} data-block={f.block.id} style={{ marginTop: f.space, minHeight: f.height }}>{el}</div>);
  const hand = d.hand.on ? d.hand : null, edit = l.ctx.edit;
  return <section className={`nc-page ${l.scope} ${edit ? "nc-live" : ""}`} data-page={p.index} style={{ width: w, height: h }} aria-label={`Page ${p.index + 1}`}>
    <Paper d={d} m={l.ctx.m} w={w} h={h} index={p.index} image={d.paper.asset ? l.ctx.assets.get(d.paper.asset)?.url : undefined} />
    {head && <div className="nc-run r-pageNumber" style={{ left, right, top: Math.max(14, d.page.top * 0.42) }}><span>{head}</span></div>}
    {(foot || no) && <div className="nc-run r-pageNumber" style={{ left, right, bottom: Math.max(12, d.page.bottom * 0.36), justifyContent: foot ? "space-between" : pos === "left" ? "flex-start" : pos === "right" ? "flex-end" : "center", flexDirection: foot && pos === "left" ? "row-reverse" : "row" }}>{foot && <span>{foot}</span>}{no && <span>{no}</span>}</div>}
    {p.cover && <Cover b={p.cover} ctx={l.ctx} box={{ left, top: d.page.top, width: w - left - right, height: h - d.page.top - d.page.bottom }} hand={hand} />}
    {!p.cover && frames.map((f, i) => <div key={i} className="nc-frame" style={{ left: f.x, top: f.y, width: f.w, height: f.h }}>{p.frames[i]?.items.map((it) => wrap(it, <Item f={it} ctx={l.ctx} />))}</div>)}
    {p.cues.map((c) => <div key={c.block.id} className="nc-cue" style={{ left, top: frames[0].y + c.y, width: d.page.cue - 12 }}>{wrap({ ...c, space: 0 }, <Item f={c} ctx={l.ctx} />)}</div>)}
    {isCornell(d) && p.summary && <div className="nc-sum" style={{ left: left + 70, top: h - d.page.bottom - 112, width: w - left - right - 70, height: SUMMARY }}>{wrap(p.summary, <Item f={p.summary} ctx={l.ctx} />)}</div>}
    {hooks?.floats !== false && doc.floats.filter((f) => f.page === p.index).map((f) => <FloatView key={f.id} f={f} d={d} url={f.asset ? l.ctx.assets.get(f.asset)?.url : undefined} />)}
    {hooks?.overlay?.(p)}
  </section>;
});
function Cover({ b, ctx, box, hand }: { b: Block; ctx: Ctx; box: React.CSSProperties; hand: Doc["design"]["hand"] | null }) {
  if (b.type !== "cover") return null; const a = b.asset ? ctx.assets.get(b.asset) : undefined, field = (path: string, html: string, cls: string) => (html || ctx.edit ? <Text html={decorate(html, hand, b.id + path).replace(/^<br>$/, "")} b={b} ctx={ctx} path={path} body={false} className={cls} /> : null);
  return <div className="nc-cover" style={box} data-block={b.id} onDoubleClick={() => ctx.edit?.open(b)}>{a && <img src={a.url} alt="" />}{(b.number || ctx.edit) && field("number", b.number ?? "", "r-subtitle no")}<div className="nc-bar" />{field("title", b.title, "r-title")}{field("subtitle", b.subtitle, "r-subtitle")}{field("author", b.author ?? "", "r-body")}</div>;
}
