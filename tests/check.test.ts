import { describe, expect, it } from "vitest";
import { safeBlock, safeDesign, safeFloat } from "../src/model/check";
import { TEMPLATES } from "../src/design/templates";
import { make, makeCallout } from "../src/editor/ops";
import { DIAGRAMS } from "../src/design/diagrams";
describe("opened projects", () => {
  it("keeps every normal block exactly", () => { for (const [k, f] of Object.entries(make)) { const b = f(); expect(JSON.parse(JSON.stringify(safeBlock(b))), k).toEqual(JSON.parse(JSON.stringify(b.type === "plot" ? { ...b, plot: { ...b.plot, points: b.plot.points ?? [] } } : b))); } const c = makeCallout("tip"); expect(safeBlock(c)).toEqual(c); for (const d of DIAGRAMS) if (d.graph) { const g = d.graph(); expect((safeBlock({ id: "a", type: "diagram", graph: g }) as { graph: unknown }).graph, d.name).toEqual(JSON.parse(JSON.stringify(g))); } });
  it("keeps every template exactly", () => { for (const t of TEMPLATES) expect(safeDesign(JSON.parse(JSON.stringify(t)), TEMPLATES[0]), t.name).toEqual(t); });
  it("survives nonsense", () => { for (const type of ["heading", "paragraph", "list", "quote", "callout", "compare", "table", "code", "math", "diagram", "mermaid", "chart", "plot", "image", "cover", "footnotes", "spacer", "nope"]) for (const junk of [{}, { items: 5, rows: [[1, null], "x", [[]]], graph: { nodes: [null, 3], edges: [{ from: 1 }] }, chart: { labels: [1], series: [null] }, plot: { functions: [null] }, html: {}, level: "9", left: 1, style: [] }]) expect(() => JSON.stringify(safeBlock({ type, ...junk }))).not.toThrow(); expect(safeDesign({ page: { size: "Z" }, paper: { gap: 0 }, type: 3 }, TEMPLATES[0]).paper.gap).toBe(8); expect(safeFloat({ kind: "x" })).toBeNull(); });
  it("removes code from text", () => { expect(safeBlock({ id: "a", type: "paragraph", html: "a<img src=x onerror=alert(1)><script>1</script>" })).toEqual({ id: "a", type: "paragraph", html: "a" }); });
});
