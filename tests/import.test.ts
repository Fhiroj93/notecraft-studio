import { describe, expect, it } from "vitest";
import { importFile, latexToMarkdown, linesToMarkdown } from "../src/io/import";
import { parseRange } from "../src/io/export";
import { parseMarkdown } from "../src/model/markdown";
const o = { ocr: false, language: "eng", progress() {} }, file = (n: string, t: string) => new File([t], n);
describe("import", () => {
  it("reads LaTeX notes and reports what it can't", () => {
    const w: string[] = [], md = latexToMarkdown(String.raw`\documentclass{article}\title{Limits}\author{A. Rao}\begin{document}\maketitle
\section{Basics} % comment
A \textbf{limit} is $\lim_{x\to a} f(x)$.\footnote{See \emph{Apostol}.}
\begin{definition}[Continuity] $f$ is continuous if it has no jumps. \end{definition}
\begin{itemize}\item one \begin{enumerate}\item nested\end{enumerate}\item two\end{itemize}
\begin{equation}\label{e} E = mc^2 \end{equation}
\begin{tabular}{|l|c|}\hline A & B \\ \hline 1 & 2 \\ \end{tabular}
\begin{verbatim}
x = 1 % keep
\end{verbatim}
\mystery{kept words}\end{document}`, w);
    expect(parseMarkdown(md).blocks.map((b) => b.type)).toEqual(["heading", "paragraph", "heading", "paragraph", "callout", "list", "math", "table", "code", "paragraph", "footnotes"]);
    expect(md).toContain("kept words"); expect(w.join()).toContain("mystery"); expect(md).toContain(":::definition \"Continuity\"");
  });
  it("rebuilds paragraphs, lists and headings from PDF lines", () => { const l = (t: string, size = 11, gap = 13, page = 1) => ({ t, size, gap, page }); expect(linesToMarkdown([l("Cell Biology", 20), l("A cell is the basic unit of life and it is sur-"), l("rounded by a membrane that is very thin indeed."), l("A second paragraph starts here after a gap in the text.", 11, 26), l("• one"), l("• two"), l("12")], 1)).toBe("# Cell Biology\n\nA cell is the basic unit of life and it is surrounded by a membrane that is very thin indeed.\n\nA second paragraph starts here after a gap in the text.\n\n- one\n- two\n"); });
  it("reads HTML with nested lists and tables", async () => { const r = await importFile(file("a.html", "<h1>T</h1><p>a <b>b</b></p><ul><li>x<ul><li>y</li></ul></li></ul><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table><script>bad()</script>"), o); expect(r.markdown).toBe("# T\n\na **b**\n\n- x\n   - y\n\n| A | B |\n|---|---|\n| 1 | 2 |\n"); });
  it("reads CSV and refuses unknown files honestly", async () => { expect((await importFile(file("a.csv", 'a,b\n"x, ""y""",2'), o)).markdown).toBe('| a | b |\n|---|---|\n| x, "y" | 2 |'); await expect(importFile(file("a.doc", "x"), o)).rejects.toThrow(/docx/); await expect(importFile(file("a.txt", "  "), o)).rejects.toThrow(/No text/); });
  it("understands page ranges", () => { expect(parseRange("1-3, 5", 9)).toEqual([0, 1, 2, 4]); expect(parseRange("8-", 9)).toEqual([7, 8]); expect(parseRange("", 2)).toEqual([0, 1]); expect(() => parseRange("x", 3)).toThrow(); expect(() => parseRange("20", 3)).toThrow(/3 pages/); });
});
