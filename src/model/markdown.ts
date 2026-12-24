import { safeBlock } from "./check";
import { chainToGraph, outlineToGraph } from "./graph";
import { escapeHtml } from "./html";
import { CALLOUTS, newId, type Align, type Block, type CalloutKind, type Cell, type Chart, type ListItem, type Plot } from "./types";

export interface Parsed { title?: string; blocks: Block[] }
/** Words that start a special block. Add your own language or subject here. */
export const LABELS: Record<string, CalloutKind> = {
  definition: "definition", define: "definition", important: "important", example: "example", note: "note", warning: "warning", caution: "warning", tip: "tip", "key point": "keypoint", "key points": "keypoint", advantage: "advantage", advantages: "advantage", pros: "advantage",
  disadvantage: "disadvantage", disadvantages: "disadvantage", cons: "disadvantage", formula: "formula", "interview question": "question", "interview questions": "question", question: "question", summary: "summary", "case study": "casestudy", keywords: "keywords", cue: "cue",
};
const LABEL = new RegExp(`^\\s*(?:\\*\\*)?(${Object.keys(LABELS).sort((a, b) => b.length - a.length).join("|")})(?:\\*\\*)?\\s*:(?:\\*\\*)?\\s*(.*)$`, "i");

/** Inline Markdown to the document's inline HTML. */
export function inline(src: string): string {
  const held: string[] = [], hold = (h: string) => `\uE000${held.push(h) - 1}\uE001`;
  let s = src
    .replace(/(`+)(.+?)\1/g, (_, _t, c: string) => hold(`<code>${escapeHtml(c.replace(/^ (.*) $/, "$1"))}</code>`))
    .replace(/\\\((.+?)\\\)/g, (_, t: string) => hold(`<span data-tex="${escapeHtml(t.trim())}"></span>`))
    // A price such as "$5 and $10" is not a formula: no space inside the dollars, no digit after.
    .replace(/(?<![\\$\w])\$(?!\s)([^$\n]+?)(?<![\s\\])\$(?![\d$])/g, (_, t: string) => hold(`<span data-tex="${escapeHtml(t)}"></span>`))
    .replace(/\\([\\`*_{}[\]()#+\-.!$~=^|>:])/g, (_, c: string) => hold(escapeHtml(c)))
    .replace(/\[\^([\w-]+)\](?!:)/g, (_, id: string) => hold(`<sup data-note="${escapeHtml(id)}"></sup>`))
    .replace(/<(https?:\/\/[^\s>]+)>/g, (_, u: string) => hold(`<a href="${escapeHtml(u)}">${escapeHtml(u)}</a>`))
    .replace(/<(\/?)(u|b|i|s|sub|sup|mark|em|strong)>|<br\s*\/?>/gi, (m, c: string, t?: string) => hold(t ? `<${c}${{ em: "i", strong: "b" }[t.toLowerCase()] ?? t.toLowerCase()}>` : "<br>"));
  s = escapeHtml(s)
    .replace(/!?\[([^\]]+)\]\((?:&lt;)?((?:https?:|mailto:|#)[^\s)]+?)(?:&gt;)?(?:\s+&quot;.*?&quot;)?\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*\*(?=\S)(.+?)(?<=\S)\*\*\*/g, "<b><i>$1</i></b>").replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, "<b>$1</b>").replace(/(?<!\w)__(?=\S)(.+?)(?<=\S)__(?!\w)/g, "<b>$1</b>")
    .replace(/\+\+(?=\S)(.+?)(?<=\S)\+\+/g, "<u>$1</u>").replace(/~~(?=\S)(.+?)(?<=\S)~~/g, "<s>$1</s>").replace(/==(?=\S)(.+?)(?<=\S)==/g, "<mark>$1</mark>")
    .replace(/(?<![\w*])\*(?=\S)([^*]+?)(?<=\S)\*(?!\*)/g, "<i>$1</i>").replace(/(?<!\w)_(?=\S)([^_]+?)(?<=\S)_(?!\w)/g, "<i>$1</i>")
    .replace(/(?<![\s^])\^([\w+-]{1,12})\^/g, "<sup>$1</sup>").replace(/(?<=\w)~([\w+-]{1,8})~/g, "<sub>$1</sub>")
    .replace(/(^|\s)-&gt;(?=\s|$)/g, "$1\u2192").replace(/(^|\s)&lt;-(?=\s|$)/g, "$1\u2190").replace(/(^|\s)=&gt;(?=\s|$)/g, "$1\u21d2");
  return s.replace(/\uE000(\d+)\uE001/g, (_, i: string) => held[+i]);
}

const splitRow = (l: string) => l.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
const isRule = (l: string) => /\|/.test(l) && /^[\s|:-]+$/.test(l) && /-/.test(l);
const ITEM = /^(\s*)(?:([-*+•▪◦])|(\d{1,4}|[a-z])[.)])\s+(.*)$/;

export function parseMarkdown(source: string): Parsed {
  const lines = source.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n"), out: Block[] = [];
  let title: string | undefined, i = 0;
  const notes: { id: string; html: string }[] = [], add = (b: Omit<Block, "id"> & Record<string, unknown>) => { out.push({ id: newId(), ...b } as unknown as Block); };
  if (lines[0]?.trim() === "---") {
    const end = lines.findIndex((l, k) => k > 0 && l.trim() === "---");
    if (end > 0 && end < 30 && lines.slice(1, end).every((l) => !l.trim() || /^[\w-]+\s*:/.test(l))) {
      const meta = Object.fromEntries(lines.slice(1, end).filter((l) => l.trim()).map((l) => { const k = l.indexOf(":"); return [l.slice(0, k).trim().toLowerCase(), l.slice(k + 1).trim().replace(/^["']|["']$/g, "")]; }));
      title = meta.title; i = end + 1;
      if (meta.cover !== "false" && meta.title && (meta.subtitle || meta.author || meta.chapter)) { add({ type: "cover", title: inline(meta.title), subtitle: inline(meta.subtitle ?? ""), author: meta.author, number: meta.chapter }); }
    }
  }
  const blank = (l?: string) => l === undefined || !l.trim();
  /** Lines up to the next blank one, stopping where another block clearly starts. */
  const until = (stop: (l: string) => boolean = () => false) => { const b: string[] = []; while (i < lines.length && !blank(lines[i]) && !stop(lines[i])) b.push(lines[i++]); return b; };
  const starts = (l: string) => /^\s{0,3}(#{1,6}\s|```|~~~|\$\$|:::|(?:[-*_]\s*){3,}$)/.test(l) || LABEL.test(l) || /^\s*(FLOW|MINDMAP|DIAGRAM|COMPARISON|CHART|PLOT|NUMBER LINE)\s*:/i.test(l);
  const join = (b: string[]) => b.map((l) => l.trimStart()).join("\n").replace(/(?: {2,}|\\)\n/g, "<br>").replace(/\n/g, " ");

  while (i < lines.length) {
    const l = lines[i], t = l.trim();
    if (!t || /^\[TOC\]$/i.test(t) || /^<!--/.test(t) || /^\\(pagebreak|newpage)$/i.test(t) || /^={3,}\s*page\s*={3,}$/i.test(t)) {
      if (/^\[TOC\]$/i.test(t)) add({ type: "toc" });
      else if (/pagebreak|newpage|page break|={3,}/i.test(t)) add({ type: "pagebreak" });
      i++; continue;
    }
    let m: RegExpExecArray | null;
    // Fenced blocks
    if ((m = /^\s*(```+|~~~+)\s*([\w+#.-]*)\s*(.*)$/.exec(l))) {
      const fence = m[1], lang = m[2].toLowerCase(), body: string[] = []; i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) body.push(lines[i++]);
      i++;
      const text = body.join("\n");
      if (lang === "mermaid") add({ type: "mermaid", source: text });
      else if (lang === "math" || lang === "latex" || lang === "katex") add({ type: "math", tex: text.trim() });
      else if (lang === "flow") { const g = chainToGraph(text); if (g) add({ type: "diagram", graph: g }); else add({ type: "code", lang: "", text }); }
      else if (lang === "notecraft") { try { const b = safeBlock(JSON.parse(text)); if (!b) throw new Error("Unknown block"); add(b as never); } catch { add({ type: "code", lang: "json", text }); } }
      else add({ type: "code", lang, text });
      continue;
    }
    if (/^(\$\$|\\\[)/.test(t)) {
      const close = t.startsWith("$$") ? "$$" : "\\]", first = t.slice(2); i++;
      if (first.trimEnd().endsWith(close) && first.trim() !== close) { add({ type: "math", tex: first.trimEnd().slice(0, -2).trim() }); continue; }
      const body = [first]; while (i < lines.length && !lines[i].includes(close)) body.push(lines[i++]);
      if (i < lines.length) body.push(lines[i++].split(close)[0]);
      add({ type: "math", tex: body.join("\n").trim() }); continue;
    }
    if ((m = /^:::\s*([\w -]+?)\s*(?:"(.*)")?$/.exec(t)) && LABELS[m[1].toLowerCase()]) {
      const body: string[] = []; i++; while (i < lines.length && lines[i].trim() !== ":::") body.push(lines[i++]); i++;
      add({ type: "callout", kind: LABELS[m[1].toLowerCase()], ...(m[2] ? { title: m[2] } : {}), html: body.join("\n").trim().split(/\n{2,}/).map((p) => p.split("\n").map(inline).join("<br>")).join("<br><br>") }); continue;
    }
    if ((m = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/.exec(l))) { const level = Math.min(4, m[1].length) as 1 | 2 | 3 | 4; if (level === 1 && !title) title = m[2].replace(/[*_`]/g, ""); add({ type: "heading", level, html: inline(m[2]) }); i++; continue; }
    if (/^\s{0,3}(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/.test(l)) { add({ type: "divider" }); i++; continue; }
    if ((m = /^\[\^([\w-]+)\]:\s*(.*)$/.exec(t))) { i++; notes.push({ id: m[1], html: inline([m[2], ...until((x) => /^\[\^/.test(x))].join(" ")) }); continue; }
    if ((m = /^!\[([^\]]*)\]\(asset:([\w-]+)(?:\s+"(.*?)")?\)(?:\{(\d+)%\})?$/.exec(t))) { add({ type: "image", asset: m[2], alt: m[1], ...(m[3] ? { caption: m[3] } : {}), ...(m[4] ? { style: { width: Number(m[4]) } } : {}) }); i++; continue; }

    // Visual blocks written as text
    if ((m = /^(FLOW|MINDMAP|DIAGRAM|COMPARISON|CHART|PLOT|NUMBER LINE)\s*:\s*(.*)$/i.exec(t))) {
      const word = m[1].toUpperCase(), rest = m[2]; i++;
      if (word === "MINDMAP") { while (blank(lines[i]) && i < lines.length) i++; const body = until(); const g = outlineToGraph((rest ? rest + "\n" + body.map((x) => "  " + x).join("\n") : body.join("\n"))); if (g) add({ type: "diagram", graph: g }); continue; }
      while (!rest && i < lines.length && blank(lines[i])) i++;
      const body = [...(rest ? [rest] : []), ...until((x) => /^\s{0,3}#{1,6}\s/.test(x))];
      if (word === "FLOW" || word === "DIAGRAM") { const g = chainToGraph(body.join("\n")); if (g) add({ type: "diagram", graph: g }); else add({ type: "paragraph", html: inline(body.join(" ")) }); }
      else if (word === "CHART") { const c = parseChart(body); if (c) add({ type: "chart", chart: c }); else add({ type: "paragraph", html: inline(`Chart: ${body.join(" ")}`) }); }
      else if (word === "PLOT" || word === "NUMBER LINE") { const p = parsePlot(body.join(" "), word === "NUMBER LINE"); add({ type: "plot", plot: p }); }
      else {
        const rows = body.filter((x) => !isRule(x)).map((x) => splitRow(x.includes("|") ? x : x.replace(/\s+vs\.?\s+/i, "|"))), [h, ...items] = rows;
        if (h?.length === 2) add({ type: "compare", left: { title: inline(h[0]), items: items.map((r) => inline(r[0] ?? "")).filter(Boolean) }, right: { title: inline(h[1]), items: items.map((r) => inline(r[1] ?? "")).filter(Boolean) } });
        else if (h) add({ type: "table", header: true, align: h.map(() => "left"), rows: rows.map((r) => h.map((_, k): Cell => ({ html: inline(r[k] ?? "") }))) });
      }
      continue;
    }
    // Labels such as DEFINITION: in capitals, or any case inside a quote
    if ((m = LABEL.exec(l)) && (m[1] === m[1].toUpperCase() || /\*\*/.test(l) && /^\s*\*\*/.test(l))) {
      const kind = LABELS[m[1].toLowerCase()]; i++;
      if (!m[2].trim()) while (i < lines.length && blank(lines[i])) i++;
      const body = [...(m[2].trim() ? [m[2]] : []), ...until((x) => starts(x))];
      if (body.length) add({ type: "callout", kind, html: body.map((x) => { const li = ITEM.exec(x); return li && !/^\d/.test(li[3] ?? "") ? "• " + inline(li[4]) : inline(x.trim()); }).join("<br>") });
      continue;
    }
    if (/^\s{0,3}>/.test(l)) {
      const body: string[] = []; while (i < lines.length && /^\s{0,3}>/.test(lines[i])) body.push(lines[i++].replace(/^\s{0,3}>\s?/, ""));
      const q = LABEL.exec(body[0]) ?? /^\s*\[!(\w+)\]\s*(.*)$/.exec(body[0]), kind = q && LABELS[q[1].toLowerCase()];
      if (kind) { if (!q[2].trim() && body.every((x, k) => k === 0 || !x.trim())) body.push(...until((x) => starts(x))); add({ type: "callout", kind, html: [q[2], ...body.slice(1)].map((x) => x.trim()).filter(Boolean).map(inline).join("<br>") }); }
      else add({ type: "quote", html: body.map((x) => inline(x.trim())).join("<br>").replace(/^(<br>)+|(<br>)+$/g, "") });
      continue;
    }
    if (l.includes("|") && lines[i + 1] && isRule(lines[i + 1])) {
      const head = splitRow(l), align = splitRow(lines[i + 1]).map((c): Align => (/^:-+:$/.test(c) ? "center" : /-:$/.test(c) ? "right" : "left")); i += 2;
      const rows = [head]; while (i < lines.length && lines[i].includes("|") && !blank(lines[i])) rows.push(splitRow(lines[i++]));
      const n = Math.max(...rows.map((r) => r.length));
      add({ type: "table", header: true, align: Array.from({ length: n }, (_, k) => align[k] ?? "left"), rows: rows.map((r) => Array.from({ length: n }, (_, k): Cell => ({ html: inline(r[k] ?? "") }))) }); continue;
    }
    if ((m = ITEM.exec(l)) && !(m[3] && /[a-z]/.test(m[3]) && !ITEM.test(lines[i + 1] ?? ""))) {
      const ordered = !!m[3], items: ListItem[] = [], stack: number[] = [], start = Number(m[3]) || 1;
      while (i < lines.length) {
        const k = ITEM.exec(lines[i]);
        if (k) {
          const ind = k[1].length;
          if (ind === stack[0] && !!k[3] !== ordered) break;
          while (stack.length && ind < stack.at(-1)!) stack.pop();
          if (!stack.length || ind > stack.at(-1)!) stack.push(ind);
          const task = /^\[([ xX])\]\s+(.*)$/.exec(k[4]);
          items.push({ html: inline(task ? task[2] : k[4]), level: Math.min(4, stack.length - 1), ...(task ? { done: task[1] !== " " } : {}) }); i++;
        } else if (!blank(lines[i]) && /^\s{2,}/.test(lines[i]) && items.length) { items.at(-1)!.html += " " + inline(lines[i++].trim()); }
        else if (blank(lines[i]) && ITEM.test(lines[i + 1] ?? "") && (ITEM.exec(lines[i + 1])![1].length > (stack[0] ?? 0) || !!ITEM.exec(lines[i + 1])![3] === ordered)) i++;
        else break;
      }
      add({ type: "list", ordered, ...(ordered && start !== 1 ? { start } : {}), items }); continue;
    }
    const body = [lines[i++]];
    while (i < lines.length && !blank(lines[i]) && !starts(lines[i]) && !ITEM.test(lines[i]) && !/^\s{0,3}>/.test(lines[i]) && !(lines[i].includes("|") && isRule(lines[i + 1] ?? ""))) {
      if (/^\s{0,3}(=+|-{2,})\s*$/.test(lines[i])) { const level = lines[i].includes("=") ? 1 : 2; i++; const text = body.join(" ").trim(); if (level === 1 && !title) title = text; add({ type: "heading", level, html: inline(text) }); body.length = 0; break; }
      body.push(lines[i++]);
    }
    if (body.length) add({ type: "paragraph", html: inline(join(body)) });
  }
  if (notes.length) add({ type: "footnotes", items: notes });
  return { title, blocks: out };
}

/** "bar: Marks" then "Maths: 82" or "Maths: 82, 91" with a first line "Subject: Term 1, Term 2". */
export function parseChart(body: string[]): Chart | null {
  const first = /^(bar|line|area|pie|donut|column)\b\s*[:-]?\s*(.*)$/i.exec(body[0]?.trim() ?? ""), type = (first?.[1].toLowerCase().replace("column", "bar") ?? "bar") as Chart["type"], rows = (first ? body.slice(1) : body).map((l) => l.replace(/^\s*[-*]\s*/, "").split(/\s*[:|]\s*/)).filter((r) => r.length >= 2);
  const nums = (s: string) => s.split(/\s*[,;]\s*/).map((x) => Number(x.replace(/[%₹$€£\s]/g, "")));
  let names = [""]; if (rows.length && nums(rows[0].slice(1).join(",")).some(Number.isNaN)) names = rows.shift()!.slice(1).join(",").split(/\s*,\s*/);
  const data = rows.map((r) => ({ label: r[0].trim(), v: nums(r.slice(1).join(",")) })).filter((r) => r.v.length && !r.v.some(Number.isNaN));
  if (!data.length) return null;
  const n = Math.max(...data.map((d) => d.v.length));
  return { type, title: first?.[2] ?? "", labels: data.map((d) => d.label), series: Array.from({ length: n }, (_, k) => ({ name: names[k] ?? `Series ${k + 1}`, values: data.map((d) => d.v[k] ?? 0) })), legend: n > 1 || type === "pie" || type === "donut", showValues: true };
}
export function parsePlot(s: string, numberLine = false): Plot {
  const range = /\bfrom\s+(-?[\d.]+)\s+to\s+(-?[\d.]+)/i.exec(s), body = s.replace(range?.[0] ?? "", "").replace(/[,;\s]+$/, "");
  const [xMin, xMax] = range ? [Number(range[1]), Number(range[2])].sort((a, b) => a - b) : numberLine ? [-5, 5] : [-10, 10];
  if (numberLine) return { functions: [], xMin, xMax, title: "", numberLine: true, points: body.split(/[,;]/).map((p) => /^\s*(?:(\w+)\s*=\s*)?(-?[\d./]+)\s*$/.exec(p)).filter((p) => !!p).map((p) => { const [a, b] = p[2].split("/").map(Number); return { x: b ? a / b : a, y: 0, label: p[1] ?? p[2] }; }) };
  return { functions: body.split(/[;]|,(?![^(]*\))/).map((f) => f.replace(/^\s*(y|f\(x\))\s*=\s*/i, "").trim()).filter(Boolean).map((expression) => ({ expression })), xMin, xMax: xMin === xMax ? xMin + 1 : xMax, title: "" };
}
export const calloutTitle = (kind: CalloutKind) => CALLOUTS[kind];
