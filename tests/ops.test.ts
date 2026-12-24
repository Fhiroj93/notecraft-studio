import { describe, expect, it } from "vitest";
import { blankDoc } from "../src/io/db";
import { pageAction, paragraph, tables } from "../src/editor/ops";
import type { Block } from "../src/model/types";
type T = Extract<Block, { type: "table" }>;
const t = (): T => ({ id: "t", type: "table", header: true, align: ["left", "left", "left"], rows: [["A", "B", "C"], ["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"]].map((r) => r.map((html) => ({ html }))) });
/** Every grid position must belong to exactly one cell. */
const whole = (x: T) => { const seen = x.rows.map((r) => r.map(() => 0)); x.rows.forEach((r, i) => { expect(r.length).toBe(x.align.length); r.forEach((c, j) => { if (c) for (let a = i; a < i + (c.rowspan ?? 1); a++) for (let b = j; b < j + (c.colspan ?? 1); b++) seen[a][b]++; }); }); expect(seen.flat().every((n) => n === 1)).toBe(true); };
describe("tables", () => {
  it("merges and splits without losing the grid", () => { let x = tables.merge(t(), 1, 0, "right"); expect(x.rows[1][0]).toEqual({ html: "1<br>2", colspan: 2 }); whole(x); x = tables.merge(x, 1, 0, "right"); expect(x.rows[1][0]!.colspan).toBe(3); whole(x); whole(tables.split(x, 1, 0)); });
  it("refuses merges that don't line up", () => { const x = tables.merge(t(), 1, 0, "down"); whole(x); expect(tables.merge(x, 1, 0, "right")).toBe(x); expect(tables.merge(t(), 0, 0, "down").rows).toEqual(t().rows); });
  it("keeps merged cells whole when rows and columns come and go", () => { const x = tables.merge(tables.merge(t(), 1, 0, "down"), 1, 1, "right"); whole(x); for (let i = 0; i <= 4; i++) whole(tables.addRow(x, i)); for (let i = 0; i <= 3; i++) whole(tables.addColumn(x, i)); for (let i = 0; i < 4; i++) whole(tables.removeRow(x, i)); for (let i = 0; i < 3; i++) whole(tables.removeColumn(x, i)); whole(tables.moveRow(x, 2, 1)); whole(tables.moveColumn(x, 0, 1)); });
});
describe("pages", () => {
  const doc = { ...blankDoc(), blocks: ["a", "b", "c"].map((x) => ({ ...paragraph(x), id: x })) }, where = new Map([["a", 0], ["b", 1], ["c", 2]]), text = (d: typeof doc) => d.blocks.map((b) => (b.type === "pagebreak" ? "|" : (b as { html: string }).html)).join("");
  it("moves, copies and deletes pages", () => { expect(text(pageAction(doc, where, 3, 2, "up") as typeof doc)).toBe("a|c|b"); expect(text(pageAction(doc, where, 3, 0, "copy") as typeof doc)).toBe("a|a|b|c"); expect(text(pageAction(doc, where, 3, 1, "delete") as typeof doc)).toBe("a|c"); expect(text(pageAction(doc, where, 3, 0, "blank") as typeof doc)).toBe("a||b|c"); });
});
