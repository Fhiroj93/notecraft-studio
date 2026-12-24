import katex from "katex";
import type { MathComponent } from "docx";
type Docx = typeof import("docx");
class Unsupported extends Error {}
/** Turns a formula into a native Word equation. Returns null for the few things Word's format can't take from us, such as matrices. */
export function wordMath(X: Docx, tex: string): MathComponent[] | null {
  let root: Element | null; try { root = new DOMParser().parseFromString(katex.renderToString(tex, { output: "mathml", throwOnError: true, strict: false }), "text/html").querySelector("semantics > :first-child"); } catch { return null; }
  const run = (t: string) => new X.MathRun(t), kids = (e: Element): MathComponent[] => [...e.children].flatMap(walk), big = /^[∑∏∫∮⋃⋂]$/;
  const walk = (e: Element): MathComponent[] => {
    const c = [...e.children], t = (e.textContent ?? "").replace(/[\u2061-\u2064]/g, "");
    switch (e.tagName.toLowerCase()) {
      case "mrow": case "mstyle": case "mpadded": case "math": case "mphantom": return nary(c); case "mi": case "mn": case "mo": case "mtext": case "ms": return t ? [run(t)] : []; case "mspace": return [run(" ")];
      case "mfrac": return [new X.MathFraction({ numerator: walk(c[0]), denominator: walk(c[1]) })]; case "msqrt": return [new X.MathRadical({ children: kids(e) })]; case "mroot": return [new X.MathRadical({ children: walk(c[0]), degree: walk(c[1]) })];
      case "msup": return [new X.MathSuperScript({ children: walk(c[0]), superScript: walk(c[1]) })]; case "msub": return [new X.MathSubScript({ children: walk(c[0]), subScript: walk(c[1]) })]; case "msubsup": return [new X.MathSubSuperScript({ children: walk(c[0]), subScript: walk(c[1]), superScript: walk(c[2]) })];
      case "munder": return [new X.MathLimitLower({ children: walk(c[0]), limit: walk(c[1]) })]; case "mover": return [new X.MathLimitUpper({ children: walk(c[0]), limit: walk(c[1]) })]; case "munderover": return [new X.MathLimitUpper({ children: [new X.MathLimitLower({ children: walk(c[0]), limit: walk(c[1]) })], limit: walk(c[2]) })];
      default: throw new Unsupported(e.tagName);
    }
  };
  /** Sums and integrals own what follows them. */
  const nary = (c: Element[]): MathComponent[] => c.flatMap((e, i): MathComponent[] => { const sign = e.children[0]?.textContent ?? ""; if (i < c.length - 1 && big.test(sign) && /^(msubsup|munderover|msub|munder)$/i.test(e.tagName)) { const sub = walk(e.children[1]), sup = e.children[2] ? walk(e.children[2]) : undefined, rest = nary(c.splice(i + 1)); return [sign === "∑" ? new X.MathSum({ children: rest, subScript: sub, superScript: sup }) : sign === "∫" ? new X.MathIntegral({ children: rest, subScript: sub, superScript: sup }) : new X.MathSubSuperScript({ children: [run(sign)], subScript: sub, superScript: sup ?? [] }), ...(sign === "∑" || sign === "∫" ? [] : rest)]; } return walk(e); });
  try { return root ? walk(root) : null; } catch (e) { if (e instanceof Unsupported) return null; throw e; }
}
