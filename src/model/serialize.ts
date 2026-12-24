import { graphToOutline as outline } from "./graph";
import { fragment, isAtom, plain } from "./html";
import type { Block, Html } from "./types";

const MARKS: Record<string, [string, string]> = { B: ["**", "**"], I: ["*", "*"], S: ["~~", "~~"], U: ["++", "++"], MARK: ["==", "=="], CODE: ["`", "`"], SUB: ["<sub>", "</sub>"], SUP: ["<sup>", "</sup>"] };
export function toInline(html: Html): string {
  const walk = (n: Node): string => {
    if (n.nodeType === 3) return (n as Text).data.replace(/([\\`*_[\]$])/g, "\\$1").replace(/(~~|==|\+\+)/g, "\\$1");
    const el = n as HTMLElement;
    if (isAtom(el)) return el.tagName === "BR" ? "<br>" : el.dataset.note !== undefined ? `[^${el.dataset.note}]` : `$${el.dataset.tex}$`;
    if (el.tagName === "CODE") { const t = el.textContent ?? ""; return t.includes("`") ? `\`\` ${t} \`\`` : `\`${t}\``; }
    const inner = [...el.childNodes].map(walk).join("");
    if (el.tagName === "A") return `[${inner}](${el.getAttribute("href")})`;
    const m = MARKS[el.tagName]; if (!m || !inner.trim()) return inner;
    const lead = /^\s*/.exec(inner)![0], tail = /\s*$/.exec(inner)![0];
    return lead + m[0] + inner.trim() + m[1] + tail;
  };
  return [...fragment(html).childNodes].map(walk).join("");
}
const breaks = (s: string) => s.replace(/<br>/g, "  \n");
/** Things Markdown can't say. They are kept as JSON in a fenced block, so nothing is lost on the way back. */
const raw = (b: Block) => { const { id: _id, ...rest } = b; return "```notecraft\n" + JSON.stringify(rest) + "\n```"; };

/** With `keep`, everything survives a round trip. Without it, the text reads well in any Markdown app. */
export function toMarkdown(blocks: Block[], keep = false): string {
  return blocks.map((b): string => {
    if (keep && b.style && Object.keys(b.style).length && !(b.type === "image")) return raw(b);
    switch (b.type) {
      case "heading": return "#".repeat(b.level) + " " + toInline(b.html).replace(/<br>/g, " ");
      case "paragraph": { const s = breaks(toInline(b.html)); return /^(\s*[-*+]\s|\s*\d+[.)]\s|#{1,6}\s|>|[A-Z ]{3,20}:)/.test(s) && keep ? raw(b) : s; }
      case "list": { const n: number[] = []; return b.items.map((i) => { n.length = i.level + 1; n[i.level] = (n[i.level] ?? (i.level === 0 ? (b.start ?? 1) - 1 : 0)) + 1; return "   ".repeat(i.level) + (b.ordered && i.level === 0 ? `${n[i.level]}. ` : "- ") + (i.done === undefined ? "" : i.done ? "[x] " : "[ ] ") + toInline(i.html); }).join("\n"); }
      case "quote": return toInline(b.html).split("<br>").map((l) => "> " + l).join("\n");
      case "callout": { const label = { keypoint: "KEY POINT", question: "INTERVIEW QUESTION", casestudy: "CASE STUDY" }[b.kind as string] ?? b.kind.toUpperCase(), body = toInline(b.html); return b.title || /<br><br>/.test(body) ? `:::${label.toLowerCase()}${b.title ? ` "${b.title}"` : ""}\n${body.replace(/<br>/g, "\n")}\n:::` : `${label}:\n${body.replace(/<br>/g, "\n")}`; }
      case "compare": return ["COMPARISON:", `${toInline(b.left.title)} | ${toInline(b.right.title)}`, ...Array.from({ length: Math.max(b.left.items.length, b.right.items.length) }, (_, i) => `${toInline(b.left.items[i] ?? "")} | ${toInline(b.right.items[i] ?? "")}`)].join("\n");
      case "table": {
        if (keep && (b.caption || b.widths || !b.header || b.rows.some((r) => r.some((c) => !c || c.colspan || c.rowspan || c.background)))) return raw(b);
        const row = (r: (typeof b.rows)[number]) => "| " + r.map((c) => toInline(c?.html ?? "").replace(/\|/g, "\\|")).join(" | ") + " |", sep = "| " + b.align.map((a) => (a === "center" ? ":---:" : a === "right" ? "---:" : "---")).join(" | ") + " |";
        return b.header ? [row(b.rows[0]), sep, ...b.rows.slice(1).map(row)].join("\n") : ["| " + b.align.map(() => " ").join(" | ") + " |", sep, ...b.rows.map(row)].join("\n");
      }
      case "code": return "```" + b.lang + "\n" + b.text + "\n```";
      case "math": return `$$\n${b.tex}\n$$`;
      case "mermaid": return "```mermaid\n" + b.source + "\n```";
      case "diagram": if (keep) return raw(b); return b.graph.kind === "mindmap" ? "MINDMAP:\n" + outline(b.graph) : "FLOW:\n" + b.graph.edges.map((e) => { const t = (id: string) => b.graph.nodes.find((n) => n.id === id)?.text.replace(/\n/g, " ") ?? ""; return `${t(e.from)} -> ${e.label ? `[${e.label}] ` : ""}${t(e.to)}`; }).join("\n");
      case "chart": return keep ? raw(b) : ["CHART:", `${b.chart.type}: ${b.chart.title}`, ...(b.chart.series.length > 1 ? [`Label: ${b.chart.series.map((s) => s.name).join(", ")}`] : []), ...b.chart.labels.map((l, i) => `${l}: ${b.chart.series.map((s) => s.values[i]).join(", ")}`)].join("\n");
      case "plot": return keep ? raw(b) : b.plot.numberLine ? `NUMBER LINE: ${(b.plot.points ?? []).map((p) => p.label).join(", ")} from ${b.plot.xMin} to ${b.plot.xMax}` : `PLOT: ${b.plot.functions.map((f) => f.expression).join("; ")} from ${b.plot.xMin} to ${b.plot.xMax}`;
      case "image": return `![${b.alt.replace(/[[\]]/g, "")}](asset:${b.asset}${b.caption ? ` "${b.caption.replace(/"/g, "'")}"` : ""})${b.style?.width ? `{${Math.round(b.style.width)}%}` : ""}`;
      case "divider": return "---";
      case "pagebreak": return "\\pagebreak";
      case "toc": return "[TOC]";
      case "footnotes": return b.items.map((i) => `[^${i.id}]: ${toInline(i.html)}`).join("\n");
      case "cover": return keep ? raw(b) : `# ${toInline(b.title)}\n\n${toInline(b.subtitle)}`;
      case "spacer": return keep ? raw(b) : "";
    }
  }).filter(Boolean).join("\n\n") + "\n";
}

export function toText(blocks: Block[]): string {
  return blocks.map((b): string => {
    switch (b.type) {
      case "heading": { const t = plain(b.html); return b.level < 3 ? `${t}\n${(b.level === 1 ? "=" : "-").repeat(Math.min(70, t.length))}` : t; }
      case "paragraph": case "quote": return plain(b.html);
      case "list": return b.items.map((i, k) => "  ".repeat(i.level) + (b.ordered && !i.level ? `${b.items.slice(0, k + 1).filter((x) => !x.level).length + (b.start ?? 1) - 1}. ` : "- ") + plain(i.html)).join("\n");
      case "callout": return `${b.title || b.kind.toUpperCase()}: ${plain(b.html)}`;
      case "code": return b.text; case "math": return b.tex;
      case "table": return b.rows.map((r) => r.map((c) => plain(c?.html ?? "")).join("\t")).join("\n");
      case "cover": return `${plain(b.title)}\n${plain(b.subtitle)}`;
      case "footnotes": return b.items.map((i) => `[${i.id}] ${plain(i.html)}`).join("\n");
      case "image": return b.caption ?? b.alt;
      default: return ["divider", "pagebreak", "toc", "spacer"].includes(b.type) ? "" : toMarkdown([b]).trim();
    }
  }).filter(Boolean).join("\n\n") + "\n";
}
