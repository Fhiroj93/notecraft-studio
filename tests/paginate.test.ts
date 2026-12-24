import { describe, expect, it } from "vitest";
import { paginate, type LayoutSettings, type Measured } from "../src/render/paginate";
import { compile } from "../src/model/expression";
import type { Block } from "../src/model/types";

const S: LayoutSettings = { frames: [{ x: 0, y: 0, w: 500, h: 1000 }], gap: 20, snap: false, spacing: 10, cornell: false, summaryHeight: 0 };
let n = 0; const sizes = new Map<string, Measured>();
/** Text made of 20px lines, ten characters each. */
const text = (lines: number, type = "paragraph", extra: Partial<Measured> = {}): Block => { const id = `b${n++}`, len = lines * 10, m: Measured = { height: lines * 20, topPad: 0, bottomPad: 0, lineHeight: 20, length: len, rest: (f) => (lines - f / 10) * 20, cut: (f, sp) => { const k = Math.floor(sp / 20), left = lines - f / 10, take = Math.min(k, left - (left - k < 2 ? 2 : 0)); return take < 2 ? null : { to: f + take * 10, height: take * 20 }; }, ...extra }; sizes.set(id, m); return { id, type, html: "", level: 2, kind: "note" } as unknown as Block; };
const solid = (h: number, type = "diagram"): Block => { const id = `b${n++}`; sizes.set(id, { height: h, topPad: 0, bottomPad: 0, lineHeight: 20, length: 0 }); return { id, type } as unknown as Block; };
const run = (b: Block[], s = S) => paginate(b, (x) => sizes.get(x.id), s), ids = (r: ReturnType<typeof run>) => r.pages.map((p) => p.frames.flatMap((f) => f.items.map((i) => i.block.id)));

describe("page breaks", () => {
  it("never overflows or loses text, for many random documents", () => {
    let seed = 5; const rnd = (k: number) => (seed = (seed * 16807) % 2147483647) % k;
    for (let t = 0; t < 300; t++) {
      const blocks = Array.from({ length: 5 + rnd(40) }, () => [() => text(1 + rnd(70)), () => text(1, "heading"), () => solid(50 + rnd(800)), () => text(3 + rnd(20), "callout", { topPad: 8, bottomPad: 8, height: 0 })][rnd(4)]()); blocks.forEach((b) => { const m = sizes.get(b.id)!; if (!m.height) m.height = m.rest!(0) + 36; });
      const snap = !!rnd(2), r = run(blocks, { ...S, snap }), seen = new Map<string, number>(); let order = "";
      for (const p of r.pages) for (const f of p.frames) { let bottom = 0; for (const i of f.items) { expect(i.y).toBeGreaterThanOrEqual(bottom - 0.01); bottom = i.y + i.height; expect(bottom).toBeLessThanOrEqual(1001); expect(i.from).toBe(seen.get(i.block.id) ?? 0); seen.set(i.block.id, i.to); if (i.first) order += i.block.id + ","; } }
      expect(order).toBe(blocks.map((b) => b.id + ",").join("")); for (const b of blocks) expect(seen.get(b.id)).toBe(sizes.get(b.id)!.length);
      for (const p of r.pages) { const last = p.frames.at(-1)!.items.at(-1); if (last && p !== r.pages.at(-1)) expect(last.block.type).not.toBe("heading"); }
    }
  });
  it("keeps a heading with the text after it", () => { const a = text(47), h = text(1, "heading"), b = text(10); expect(ids(run([a, h, b]))[1][0]).toBe(h.id); });
  it("leaves at least two lines on both sides", () => { const a = text(48), b = text(3), r = run([a, b]); expect(r.pages[1].frames[0].items[0].from).toBe(0); });
  it("moves short boxes whole and splits long ones", () => { const a = text(45), box = text(8, "callout"); expect(run([a, box]).pages[1].frames[0].items[0]).toMatchObject({ first: true, last: true }); expect(run([text(120, "callout")]).pages).toHaveLength(3); });
  it("continues tables by row, repeats the header and respects merged cells", () => {
    const id = "tbl", rows = Array.from({ length: 40 }, () => 40); sizes.set(id, { height: 1640, topPad: 0, bottomPad: 0, lineHeight: 20, length: 0, rows, headRow: 40, glued: rows.map((_, i) => i === 24) });
    const f = run([{ id, type: "table" } as unknown as Block]).pages.map((p) => p.frames[0].items[0]); expect(f.map((x) => [x.rowFrom, x.rowTo])).toEqual([[0, 23], [23, 40]]); expect(f[0].height).toBeLessThanOrEqual(1000);
  });
  it("fills columns before pages, and obeys manual breaks", () => { const two = { ...S, frames: [S.frames[0], { ...S.frames[0], x: 510 }] }; expect(run([solid(800), solid(800), solid(800)], two).pages.map((p) => p.frames.map((f) => f.items.length))).toEqual([[1, 1], [1, 0]]); const br = { id: "x", type: "pagebreak" } as Block; const r = run([text(2), br, br, text(2)]); expect(r.pages).toHaveLength(3); expect(r.issues.map((i) => i.kind)).toEqual(["empty"]); });
  it("suggests a fix when a figure leaves a hole", () => { const r = run([text(18), solid(860)]); expect(r.issues[0]).toMatchObject({ kind: "gap", fix: "shrink:626" }); });
  it("draws a figure slightly smaller when that saves a page", () => { const r = run([text(18), solid(760)]); expect(r.pages.length).toBe(1); expect(r.pages[0].frames[0].items[1].fit).toBeGreaterThan(760 * 0.74); });
  it("is fast on a long book", () => { const b = Array.from({ length: 4000 }, (_, i) => (i % 9 ? text(6) : text(1, "heading"))); const t = Date.now(); expect(run(b).pages.length).toBeGreaterThan(400); expect(Date.now() - t).toBeLessThan(1500); });
});
describe("plots", () => {
  it("calculates without running code", () => {
    for (const [e, x, y] of [["2x+1", 3, 7], ["x^2 - 4", 3, 5], ["-x^2", 2, -4], ["sin(pi/2)", 0, 1], ["3(x+1)(x-1)", 2, 9], ["|x|", -4, 4], ["e^0 + ln e", 0, 2], ["2^3^2", 0, 512], ["1/2x", 4, 2], ["x^(1/3)", -8, -2], ["sqrt x", 9, 3]] as const) expect(compile(e)(x), e).toBeCloseTo(y);
    for (const bad of ["", "2+", "alert(1)", "x;y", "constructor(1)", "(x"]) expect(() => compile(bad), bad).toThrow();
  });
});
