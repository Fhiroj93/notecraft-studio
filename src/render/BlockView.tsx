import { memo, useEffect, useLayoutEffect, useRef } from "react";
import { calloutColor } from "../design/base";
import type { Metrics } from "../design/css";
import { stack } from "../design/fonts";
import { slice } from "../model/html";
import { CALLOUTS, type Block, type BlockStyle, type Design } from "../model/types";
import { bodyOf, decorate, math } from "./body";
import { ChartSvg, PlotSvg } from "./ChartSvg";
import GraphSvg, { lookOf } from "./GraphSvg";
import MermaidView from "./MermaidView";

export interface AssetInfo { url: string; width: number; height: number; name: string }
export interface TocEntry { id: string; html: string; level: number; page: string; number?: string }
export interface Ctx { d: Design; m: Metrics; assets: Map<string, AssetInfo>; numbers: Map<string, string>; notes: Map<string, number>; toc: TocEntry[]; w: number; maxH: number; edit?: Edit }
/** Given by the editor. Without it, everything is read-only. */
export interface Edit {
  /** Called shortly after typing, with the live element. */
  text(b: Block, el: HTMLElement, from: number, to: number): void;
  field(b: Block, path: string, el: HTMLElement): void;
  key(e: React.KeyboardEvent<HTMLElement>, b: Block, el: HTMLElement, from: number): void;
  paste(e: React.ClipboardEvent<HTMLElement>, b: Block, el: HTMLElement): void;
  /** Puts the caret back after the text was laid out again. */
  restore(b: Block, el: HTMLElement, from: number, to: number, path?: string): void;
  open(b: Block): void;
}
interface Props { b: Block; ctx: Ctx; from?: number; to?: number; rows?: [number, number]; first?: boolean; last?: boolean; fit?: number }

/** Text that can be edited in place. React sets it only when it really changed, so the caret stays put. */
export function Text({ html, b, ctx, from = 0, to = 1e9, path, className, tag: Tag = "div", body = true, style, plain }: { html: string; b: Block; ctx: Ctx; from?: number; to?: number; path?: string; className?: string; tag?: "div" | "ul" | "ol" | "span" | "code"; body?: boolean; style?: React.CSSProperties; plain?: boolean }) {
  const ref = useRef<HTMLElement>(null), timer = useRef(0), dirty = useRef(false), composing = useRef(false), e = ctx.edit;
  const latest = useRef({ b, from, to }); latest.current = { b, from, to };
  useLayoutEffect(() => { const el = ref.current!; if (dirty.current) return; if (el.dataset.html !== String(html.length) || el.innerHTML !== html) { el.innerHTML = html; el.dataset.html = String(html.length); } e?.restore(b, el, from, to, path); });
  useEffect(() => () => clearTimeout(timer.current), []);
  const send = () => { clearTimeout(timer.current); if (!dirty.current || composing.current) return; dirty.current = false; const l = latest.current; if (path) e?.field(l.b, path, ref.current!); else e?.text(l.b, ref.current!, l.from, l.to); };
  const T = Tag as "div";
  if (!e || b.locked) return <T ref={ref as React.RefObject<HTMLDivElement>} className={className} style={style} {...(body ? { "data-body": "" } : {})} />;
  return <T ref={ref as React.RefObject<HTMLDivElement>} className={className} style={style} {...(body ? { "data-body": "" } : {})} data-path={path} contentEditable={plain ? "plaintext-only" : true} suppressContentEditableWarning spellCheck={b.type !== "code"} role="textbox" aria-multiline="true" aria-label={b.type === "callout" ? CALLOUTS[b.kind] : b.type}
    onInput={() => { dirty.current = true; clearTimeout(timer.current); timer.current = window.setTimeout(send, 320); }} onBlur={send} onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; dirty.current = true; timer.current = window.setTimeout(send, 320); }}
    onKeyDown={(ev) => { if (!composing.current) { if (["Enter", "Tab", "Backspace", "Delete"].includes(ev.key) || ev.ctrlKey || ev.metaKey) send(); e.key(ev, latest.current.b, ref.current!, latest.current.from); } }} onPaste={(ev) => { send(); e.paste(ev, latest.current.b, ref.current!); }} />;
}

export const styleOf = (s?: BlockStyle): React.CSSProperties => s ? { ...(s.font ? { fontFamily: stack(s.font) } : {}), ...(s.size ? { fontSize: s.size } : {}), ...(s.weight ? { fontWeight: s.weight } : {}), ...(s.color ? { color: s.color } : {}), ...(s.align ? { textAlign: s.align } : {}), ...(s.letterSpacing !== undefined ? { letterSpacing: s.letterSpacing } : {}) } : {};
const boxOf = (s?: BlockStyle): React.CSSProperties => s ? { ...(s.background ? { background: s.background } : {}), ...(s.borderWidth ? { border: `${s.borderWidth}px solid ${s.borderColor ?? "currentColor"}` } : {}), ...(s.radius ? { borderRadius: s.radius } : {}), ...(s.background || s.borderWidth ? { padding: "8px 12px" } : {}), ...(s.opacity !== undefined ? { opacity: s.opacity } : {}), ...(s.indent ? { marginLeft: s.indent } : {}) } : {};

export default memo(function BlockView({ b, ctx, from = 0, to = 1e9, rows, first = true, last = true, fit = 1e9 }: Props) {
  const { d, m } = ctx, top = Math.min(ctx.maxH * 0.93, fit - 2), lk = d.look, st = b.style, ts = styleOf(st), lh = (role: keyof typeof m.line) => { const size = st?.size ?? 0; return st?.lineHeight ? { lineHeight: st.lineHeight } : size > d.type[role].size ? { lineHeight: d.snap ? `${m.gap * Math.ceil((size * 1.05) / m.gap)}px` : 1.35 } : {}; };
  let html = bodyOf(b, d, ctx.notes); if (html !== null && (from > 0 || to < 1e8)) html = slice(html, from, to) || "<br>";
  const text = (className: string, tag?: "div" | "ul" | "ol", extra?: React.CSSProperties) => <Text key={b.type} html={html!} b={b} ctx={ctx} from={from} to={to} className={className} tag={tag} style={{ ...ts, ...extra }} />;
  const caption = (t?: string) => t ? <figcaption className="r-footnote">{t}</figcaption> : null, cap = (t?: string) => (t ? m.line.footnote + 6 : 0), share = (st?.width ?? 100) / 100, box = boxOf(st), openIt = ctx.edit ? { onDoubleClick: () => ctx.edit!.open(b) } : {};
  const figure = (kids: React.ReactNode, c?: string) => <figure className="nc-figure" style={{ justifyItems: st?.align === "left" ? "start" : st?.align === "right" ? "end" : "center", ...box }} {...openIt}>{kids}{caption(c)}</figure>;
  switch (b.type) {
    case "heading": { const no = ctx.numbers.get(b.id); return <div className={`nc-h look-${lk.heading} lv${b.level} ${last ? "" : "open"}`} style={box} role={ctx.edit ? undefined : "heading"} aria-level={ctx.edit ? undefined : b.level}>{no && first && <span className={`nc-no r-h${b.level}`} contentEditable={false}>{no}</span>}{text(`r-h${b.level}`, undefined, lh(`h${b.level}`))}</div>; }
    case "paragraph": return <div style={box}>{text(`r-body${last ? "" : " cut"}`, undefined, lh("body"))}</div>;
    case "quote": return <blockquote className="nc-quote" data-frame style={box}>{text("r-body", undefined, lh("body"))}</blockquote>;
    case "list": return <div style={box}>{text(`r-body nc-list ${b.ordered ? "ordered" : `b-${lk.bullet}`}`, "ul", lh("body"))}</div>;
    case "footnotes": return <div className="nc-notes" style={box}>{text("r-footnote nc-list ordered", "ul")}</div>;
    case "callout": { const c = st?.borderColor ?? calloutColor(d, b.kind), role = b.kind === "definition" ? "definition" : b.kind === "example" ? "example" : "body"; return <aside className={`nc-callout look-${lk.callout} k-${b.kind} ${first ? "" : "cont"} ${last ? "" : "open"}`} data-frame style={{ ["--c" as string]: c, ...(st?.background ? { background: st.background } : {}), ...(st?.opacity !== undefined ? { opacity: st.opacity } : {}), ...(st?.radius !== undefined ? { borderRadius: st.radius } : {}) }}>{first && <Text html={decorate(b.title ?? CALLOUTS[b.kind], d.hand.on ? d.hand : null, b.id + "t")} b={b} ctx={ctx} path="title" body={false} className="nc-label r-body" />}{text(`r-${role}`, undefined, lh(role))}</aside>; }
    case "code": return <figure className={`nc-code ${lk.code} ${/^(bash|sh|shell|console|terminal|powershell)$/.test(b.lang) ? "term" : ""} ${first ? "" : "cont"} ${last ? "" : "open"}`} data-frame style={box}>{first && (b.caption || b.lang) && <div className="nc-lang" contentEditable={false}>{b.caption || b.lang}</div>}<Text html={html!} b={b} ctx={ctx} from={from} to={to} className="r-code" style={ts} plain /></figure>;
    case "math": return <div className="nc-math" style={{ ...box, ...ts, textAlign: st?.align ?? "center" }} {...openIt}><div dangerouslySetInnerHTML={{ __html: math(b.tex, true) }} /></div>;
    case "divider": return <div className={`nc-divider ${lk.divider}`} style={box} aria-hidden="true">{lk.divider === "stars" ? "✦  ✦  ✦" : lk.divider === "dots" ? "•  •  •" : null}</div>;
    case "spacer": return <div style={{ height: b.height }} />;
    case "diagram": { const max = Math.min(b.height ?? ctx.maxH * 0.62, top - cap(b.caption)); return figure(<GraphSvg graph={b.graph} look={lookOf(d)} maxWidth={ctx.w * share} maxHeight={max} title={b.caption} />, b.caption); }
    case "mermaid": return figure(<MermaidView source={b.source} look={lookOf(d)} maxWidth={ctx.w * share} maxHeight={Math.min(b.style?.lineHeight ? 0 : ctx.maxH * 0.62, top - cap(b.caption))} />, b.caption);
    case "chart": return figure(<ChartSvg chart={b.chart} look={lookOf(d)} width={Math.min(ctx.w * share, 620)} height={Math.min(b.height ?? 270, top - cap(b.caption))} />, b.caption);
    case "plot": return figure(<PlotSvg plot={b.plot} look={lookOf(d)} width={Math.min(ctx.w * share, 560)} height={Math.min(b.height ?? 290, top - cap(b.caption))} />, b.caption);
    case "image": { const a = ctx.assets.get(b.asset); if (!a) return figure(<div className="nc-missing">Picture missing: {b.alt || "no description"}</div>, b.caption); const w = Math.min(ctx.w * ((st?.width ?? Math.min(100, (a.width / ctx.w) * 100)) / 100), ctx.w), h = (w * a.height) / a.width, k = Math.min(1, (top - cap(b.caption)) / h); return figure(<img src={a.url} alt={b.alt} width={w * k} height={h * k} draggable={false} style={{ borderRadius: st?.radius }} />, b.caption); }
    case "toc": return <nav className="nc-toc" style={box}>{ctx.toc.length ? ctx.toc.map((t) => <a key={t.id} href={`#${t.id}`} className="r-body" data-lv={t.level} onClick={(e) => { e.preventDefault(); document.querySelector(`.nc-live [data-block="${t.id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }); }}><span dangerouslySetInnerHTML={{ __html: (t.number ? t.number + " " : "") + decorate(t.html, d.hand.on ? d.hand : null, t.id + "toc") }} /><i /><span>{t.page}</span></a>) : <p className="r-footnote">Headings will be listed here.</p>}</nav>;
    case "compare": return <div className={`nc-compare look-${lk.callout}`} style={box}>{(["left", "right"] as const).map((k) => <div key={k} style={{ ["--c" as string]: k === "left" ? d.colors.accent : d.colors.second }}><Text html={decorate(b[k].title, d.hand.on ? d.hand : null, b.id + k)} b={b} ctx={ctx} path={`${k}.title`} body={false} className="nc-label r-body" /><Text html={b[k].items.map((h, i) => `<li data-i="${i}" data-l="0">${decorate(h, d.hand.on ? d.hand : null, b.id + k + i)}</li>`).join("")} b={b} ctx={ctx} path={`${k}.items`} body={false} tag="ul" className={`r-body nc-list b-${lk.bullet}`} /></div>)}</div>;
    case "table": {
      const [a, z] = rows ?? [0, 1e9], start = b.header ? 1 : 0, cell = (r: number, Tag: "td" | "th") => b.rows[r]?.map((c, i) => c && <Tag key={i} colSpan={c.colspan} rowSpan={c.rowspan} style={{ textAlign: b.align[i], background: c.background, ...(c.background && !st?.color ? {} : {}) }}><Text html={decorate(c.html, d.hand.on ? d.hand : null, `${b.id}${r}-${i}`, ctx.notes)} b={b} ctx={ctx} path={`rows.${r}.${i}`} body={false} /></Tag>);
      const total = b.widths?.reduce((x, y) => x + y, 0) ?? 0;
      return <figure className={`nc-table look-${lk.table}`} style={{ width: `${share * 100}%`, marginLeft: st?.align === "center" ? "auto" : undefined, marginRight: st?.align === "center" ? "auto" : undefined, ...(st?.opacity !== undefined ? { opacity: st.opacity } : {}) }}><table className="r-body" style={{ ...(st?.size ? { fontSize: st.size, lineHeight: 1.4 } : {}), ...(st?.font ? { fontFamily: stack(st.font) } : {}), ...(st?.color ? { color: st.color } : {}) }}>{b.widths && <colgroup>{b.widths.map((w, i) => <col key={i} style={{ width: `${(w / total) * 100}%` }} />)}</colgroup>}{b.header && <thead><tr>{cell(0, "th")}</tr></thead>}<tbody>{b.rows.slice(start).map((_, i) => (i >= a && i < z ? <tr key={i} className={i % 2 ? "even" : ""}>{cell(i + start, "td")}</tr> : null))}</tbody></table>{last && caption(b.caption)}</figure>;
    }
    default: return null;
  }
});
