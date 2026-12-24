/** A small calculator for plots. It parses the formula itself, so nothing typed is ever run as code. */
const FN: Record<string, (x: number) => number> = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp, ln: Math.log, log: Math.log10, log2: Math.log2, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign };
export function compile(source: string): (x: number) => number {
  const t = source.toLowerCase().replace(/π/g, "pi").replace(/²/g, "^2").replace(/³/g, "^3").replace(/−/g, "-").match(/\d*\.?\d+(?:e[+-]?\d+)?|[a-z]+\d?|[-+*/^()|]|\S/g) ?? []; let i = 0;
  type F = (x: number) => number;
  const fail = (): never => { throw new Error(`Can't read "${source}"`); };
  const sum = (): F => { let a = product(); while (t[i] === "+" || t[i] === "-") { const op = t[i++], l = a, r = product(); a = op === "+" ? (x) => l(x) + r(x) : (x) => l(x) - r(x); } return a; };
  const product = (): F => {
    let a = unary();
    for (;;) {
      if (t[i] === "*" || t[i] === "/") { const op = t[i++], l = a, r = unary(); a = op === "*" ? (x) => l(x) * r(x) : (x) => l(x) / r(x); }
      // 2x and 3(x+1) mean multiplication
      else if (t[i] !== undefined && /^[\d.a-z(]/.test(t[i])) { const l = a, r = power(); a = (x) => l(x) * r(x); } else return a;
    }
  };
  const unary = (): F => { if (t[i] === "-") { i++; const v = unary(); return (x) => -v(x); } if (t[i] === "+") { i++; return unary(); } return power(); };
  const power = (): F => { const b = atom(); if (t[i] === "^") { i++; const e = unary(); return (x) => { const v = b(x), p = e(x), odd = 1 / p; return v < 0 && Math.abs(odd - Math.round(odd)) < 1e-9 && Math.abs(Math.round(odd)) % 2 === 1 ? -((-v) ** p) : v ** p; }; } return b; };
  const atom = (): F => {
    const k = t[i++]; if (k === undefined) return fail();
    if (/^[\d.]/.test(k)) { const n = Number(k); return Number.isNaN(n) ? fail() : () => n; }
    if (k === "(") { const v = sum(); if (t[i++] !== ")") fail(); return v; }
    if (k === "|") { const v = sum(); if (t[i++] !== "|") fail(); return (x) => Math.abs(v(x)); }
    if (k === "x") return (x) => x; if (k === "pi") return () => Math.PI; if (k === "e") return () => Math.E;
    if (Object.hasOwn(FN, k)) { const f = FN[k], v = t[i] === "(" ? atom() : power(); return (x) => f(v(x)); }
    return fail();
  };
  const f = sum(); if (i < t.length) fail(); return f;
}
