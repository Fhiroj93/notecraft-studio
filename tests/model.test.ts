import { describe, expect, it } from "vitest";
import { chainToGraph, layout, mermaidToGraph, outlineToGraph } from "../src/model/graph";
import { clean, plain, slice } from "../src/model/html";
import { inline, parseMarkdown } from "../src/model/markdown";
import { toMarkdown, toText } from "../src/model/serialize";
import type { Block } from "../src/model/types";

const BRIEF = `# Large Language Models

## 1. Introduction

LLMs are AI models trained on large amounts of text.

> DEFINITION:
A Large Language Model is a neural network
trained to understand and generate human language.

## 2. Architecture

LLMs commonly use the Transformer architecture.

IMPORTANT:
Attention mechanisms help models identify relationships between tokens.

### Important Components

- Tokenization
- Embeddings
- Positional Encoding

## 3. How LLMs work

FLOW:
Input Text -> Tokenization -> Embeddings
-> Transformer -> Output Generation

EXAMPLE:
Input: Explain artificial intelligence.

Output: A generated natural language response.

## 7. Important Interview Questions

1. What is an LLM?
2. What is a Transformer?
`;
const types = (s: string) => parseMarkdown(s).blocks.map((b) => b.type);
const one = (s: string) => parseMarkdown(s).blocks[0] as Block & Record<string, unknown>;

describe("structured text", () => {
  it("understands the example from the project brief", () => {
    const p = parseMarkdown(BRIEF);
    expect(p.title).toBe("Large Language Models");
    expect(p.blocks.map((b) => b.type)).toEqual(["heading", "heading", "paragraph", "callout", "heading", "paragraph", "callout", "heading", "list", "heading", "diagram", "callout", "paragraph", "heading", "list"]);
    expect(p.blocks[3]).toMatchObject({ kind: "definition", html: "A Large Language Model is a neural network<br>trained to understand and generate human language." });
    const d = p.blocks[10]; if (d.type !== "diagram") throw new Error();
    expect(d.graph.nodes.map((n) => n.text)).toEqual(["Input Text", "Tokenization", "Embeddings", "Transformer", "Output Generation"]);
    expect(d.graph.edges).toHaveLength(4);
  });
  it("reads inline styles, formulas and prices", () => {
    expect(inline("**b** *i* ~~s~~ ==m== ++u++ `a<b` H~2~O x^2^")).toBe("<b>b</b> <i>i</i> <s>s</s> <mark>m</mark> <u>u</u> <code>a&lt;b</code> H<sub>2</sub>O x<sup>2</sup>");
    expect(inline("Energy $E=mc^2$ costs $5 and $10")).toBe('Energy <span data-tex="E=mc^2"></span> costs $5 and $10');
    expect(inline("snake_case_name a->b, x -> y \\*no\\*")).toBe("snake_case_name a-&gt;b, x → y *no*");
    expect(inline("[x](javascript:alert(1)) <img onerror=x>")).not.toMatch(/<(a|img)/);
  });
  it("reads tables, tasks, nested lists, code, math and breaks", () => {
    expect(one("| A | B |\n|:-:|--:|\n| 1 | a\\|b |")).toMatchObject({ type: "table", align: ["center", "right"], rows: [[{ html: "A" }, { html: "B" }], [{ html: "1" }, { html: "a|b" }]] });
    expect(one("- [x] done\n- [ ] open\n   - child")).toMatchObject({ items: [{ html: "done", level: 0, done: true }, { html: "open", done: false }, { html: "child", level: 1 }] });
    expect(one("3. c\n4. d")).toMatchObject({ ordered: true, start: 3 });
    expect(one("```js\nlet a = 1;\n\n// x\n```")).toMatchObject({ type: "code", lang: "js", text: "let a = 1;\n\n// x" });
    expect(one("$$\n\\frac{1}{2}\n$$")).toMatchObject({ type: "math", tex: "\\frac{1}{2}" });
    expect(types("a\n\n\\pagebreak\n\n[TOC]\n\n---\n\nText[^1]\n\n[^1]: Source")).toEqual(["paragraph", "pagebreak", "toc", "divider", "paragraph", "footnotes"]);
  });
  it("reads comparison, chart, plot, mind map and multi-paragraph boxes", () => {
    expect(one("COMPARISON:\nTCP | UDP\nReliable | Fast\nOrdered | No order")).toMatchObject({ type: "compare", left: { title: "TCP", items: ["Reliable", "Ordered"] }, right: { items: ["Fast", "No order"] } });
    expect(one("CHART:\nbar: Marks\nSubject: Mid, Final\nMaths: 70, 82\nPhysics: 61, 75")).toMatchObject({ chart: { type: "bar", title: "Marks", labels: ["Maths", "Physics"], series: [{ name: "Mid", values: [70, 61] }, { name: "Final", values: [82, 75] }] } });
    expect(one("PLOT: y = x^2; sin(x) from -3 to 3")).toMatchObject({ plot: { functions: [{ expression: "x^2" }, { expression: "sin(x)" }], xMin: -3, xMax: 3 } });
    expect(one("MINDMAP:\nBiology\n  Cells\n    Nucleus\n  Genetics")).toMatchObject({ type: "diagram", graph: { kind: "mindmap" } });
    expect(one(':::warning "Careful"\nOne\n\nTwo\n:::')).toMatchObject({ kind: "warning", title: "Careful", html: "One<br><br>Two" });
  });
  it("never invents or loses words", () => { const words = (s: string) => (s.match(/[A-Za-z]{3,}/g) ?? []).filter((w) => !/^(DEFINITION|IMPORTANT|FLOW|EXAMPLE)$/.test(w)); const out = toText(parseMarkdown(BRIEF).blocks); for (const w of words(BRIEF)) expect(out).toContain(w); });
  it("survives a round trip through Markdown", () => {
    const strip = (b: Block[]) => JSON.parse(JSON.stringify(b, (k, v) => (k === "id" || k === "from" || k === "to" || k === "parent" ? undefined : v)));
    const src = BRIEF + "\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```py\nx=1\n```\n\nCHART:\npie: P\nA: 1\nB: 2\n\nText with $x_1$, **bold**<br>and _it_ [l](https://a.b)[^1].\n\n[^1]: Note *x*\n", a = parseMarkdown(src).blocks;
    expect(strip(parseMarkdown(toMarkdown(a, true)).blocks)).toEqual(strip(a));
  });
  it("copes with odd input", () => { for (const s of ["", "\n\n", "```", "$$", ":::note", "|", "FLOW:", "CHART:", "- ", "> ", "#", "a".repeat(100_000), "*".repeat(5000), "[".repeat(5000)]) { const t = Date.now(); expect(() => parseMarkdown(s)).not.toThrow(); expect(Date.now() - t).toBeLessThan(2000); } });
});

describe("inline HTML", () => {
  it("cuts text between two positions and keeps its styling", () => {
    const h = 'Hello <b>big <i>blue</i></b> <span data-tex="x"></span> end';
    expect(slice(h, 0, 9)).toBe("Hello <b>big</b>"); expect(slice(h, 10, 99)).toBe('<b><i>blue</i></b> <span data-tex="x"></span> end');
    for (let k = 0; k <= plain(h).length; k++) expect(plain(slice(h, 0, k)) + plain(slice(h, k, 999))).toBe(plain(h));
    expect(slice("<ul><li>one</li><li>two</li></ul>", 4, 6)).toBe('<ul><li data-cont="">wo</li></ul>');
  });
  it("removes everything unsafe", () => {
    expect(clean('<p onclick="x()">a<script>x()</script><img src=x onerror=x()><a href="javascript:x()">b</a> <a href="https://a.b">c</a></p>')).toBe('ab <a href="https://a.b">c</a>');
    expect(clean('<strong>a</strong><span style="color: rgb(255, 0, 0); position:fixed; background:url(x)">r</span><font color="#00f">f</font>')).toBe('<b>a</b><span style="color:#ff0000">r</span><span style="color:#00f">f</span>');
    expect(clean('<span style="font-weight:700">x</span><span style="background-color: yellow">y</span>')).toBe('<b>x</b><mark style="background-color:yellow">y</mark>');
  });
});

describe("diagrams", () => {
  it("draws decisions with labels and never overlaps boxes", () => {
    const g = chainToGraph("Start -> Valid? -> [Yes] Save -> End\nValid? -> [No] Show error -> Start")!;
    expect(g.nodes.map((n) => n.shape)).toEqual(["pill", "diamond", "rounded", "pill", "rounded"]);
    expect(g.edges.map((e) => e.label)).toEqual([undefined, "Yes", undefined, "No", undefined]);
    g.nodes.forEach((a, i) => g.nodes.slice(i + 1).forEach((b) => expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true)));
  });
  it("turns Mermaid flowcharts into editable boxes", () => {
    const g = mermaidToGraph('flowchart LR\n  A[Client] -->|HTTP| B(Server)\n  subgraph data [Data layer]\n    B --> C[(Database)] & D{Cache?}\n  end\n  D -.->|miss| C\n  A -- "retry" --> A2((x))\n style A fill:#f00')!;
    expect(g.nodes.filter((n) => n.shape !== "group").map((n) => [n.text, n.shape])).toEqual([["Client", "rect"], ["Server", "rounded"], ["Database", "cylinder"], ["Cache?", "diamond"], ["x", "circle"]]);
    expect(g.edges.map((e) => [e.label, e.dashed])).toEqual([["HTTP", undefined], [undefined, undefined], [undefined, undefined], ["miss", true], ["retry", undefined]]);
    const box = g.nodes.find((n) => n.shape === "group")!, db = g.nodes.find((n) => n.text === "Database")!; expect(box.x < db.x && box.y < db.y && box.x + box.w > db.x + db.w).toBe(true);
    expect(mermaidToGraph("sequenceDiagram\nA->>B: hi")).toBeNull();
  });
  it("lays out mind maps on both sides", () => { const g = outlineToGraph("Root\n A\n  A1\n  A2\n B\n C\n D")!, r = g.nodes[0]; expect(g.nodes.some((n) => n.x > r.x + r.w)).toBe(true); expect(g.nodes.some((n) => n.x + n.w < r.x)).toBe(true); expect(layout(layout(g)).nodes).toEqual(layout(g).nodes); });
});
