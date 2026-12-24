import dagre from "@dagrejs/dagre";
import { newId, type Graph, type GraphEdge, type GraphNode, type Shape } from "./types";

/** Estimates a box size for a label. The picture wraps text to fit, so this only has to be close. */
export function sizeFor(text: string, shape: Shape, max = 190): { w: number; h: number } {
  const lines = text.split("\n"), per = 8.3, raw = Math.max(...lines.map((l) => l.length * per), 24);
  if (shape === "class") return { w: Math.max(130, Math.min(260, raw + 28)), h: lines.length * 21 + 22 };
  const w = Math.min(max, raw), rows = lines.reduce((n, l) => n + Math.max(1, Math.ceil((l.length * per * 1.08) / w)), 0);
  if (shape === "diamond") return { w: Math.max(116, w * 1.45 + 34), h: Math.max(72, rows * 22 * 1.7 + 34) };
  if (shape === "circle") { const d = Math.max(64, Math.min(150, Math.max(w * 0.9, rows * 22) + 34)); return { w: d, h: d }; }
  if (shape === "actor") return { w: Math.max(70, w), h: 92 };
  return { w: Math.max(74, w + (shape === "parallelogram" || shape === "hexagon" ? 52 : 34)), h: Math.max(42, rows * 22 + 20 + (shape === "cylinder" ? 18 : 0)) };
}
export function makeNode(text: string, shape: Shape = "rounded", extra: Partial<GraphNode> = {}): GraphNode { return { id: newId(), text, shape, x: 0, y: 0, ...sizeFor(text, shape), ...extra }; }
export const makeEdge = (from: string, to: string, extra: Partial<GraphEdge> = {}): GraphEdge => ({ id: newId(), from, to, ...extra });

/** Places every node. Groups grow to surround their members. */
export function layout(g: Graph): Graph {
  if (g.kind === "mindmap") return mindmap(g);
  const d = new dagre.graphlib.Graph({ compound: true });
  d.setGraph({ rankdir: g.direction, nodesep: 34, ranksep: g.edges.some((e) => e.label) ? 62 : 46, marginx: 12, marginy: 12 }); d.setDefaultEdgeLabel(() => ({}));
  const solid = g.nodes.filter((n) => n.shape !== "group"), groups = g.nodes.filter((n) => n.shape === "group"), known = new Set(solid.map((n) => n.id));
  groups.forEach((n) => d.setNode(n.id, { width: 10, height: 10 }));
  solid.forEach((n) => { d.setNode(n.id, { width: n.w, height: n.h }); if (n.parent && d.hasNode(n.parent)) d.setParent(n.id, n.parent); });
  g.edges.forEach((e) => { if (known.has(e.from) && known.has(e.to) && e.from !== e.to) d.setEdge(e.from, e.to, { width: e.label ? e.label.length * 7 + 14 : 0, height: e.label ? 20 : 0 }); });
  dagre.layout(d);
  const at = new Map(solid.map((n) => { const p = d.node(n.id); return [n.id, { ...n, x: p.x - n.w / 2, y: p.y - n.h / 2 }]; }));
  straighten(g, at);
  return { ...g, manual: false, nodes: g.nodes.map((n) => at.get(n.id) ?? surround(n, [...at.values()].filter((m) => m.parent === n.id))) };
}
/** Boxes that simply follow each other are lined up, so their arrows run straight. */
function straighten(g: Graph, at: Map<string, GraphNode>) {
  const tb = g.direction === "TB", mid = (n: GraphNode) => (tb ? n.x + n.w / 2 : n.y + n.h / 2), rank = (n: GraphNode) => (tb ? n.y + n.h / 2 : n.x + n.w / 2), ahead = g.edges.filter((e) => { const a = at.get(e.from), b = at.get(e.to); return a && b && rank(b) > rank(a) + 1; }), out = (id: string) => ahead.filter((e) => e.from === id), into = (id: string) => ahead.filter((e) => e.to === id), done = new Set<string>();
  for (const n of [...at.values()].sort((a, b) => rank(a) - rank(b))) {
    if (done.has(n.id)) continue; const chain = [n]; done.add(n.id); for (;;) { const o = out(chain.at(-1)!.id); if (o.length !== 1 || into(o[0].to).length !== 1) break; const m = at.get(o[0].to)!; if (done.has(m.id) || m.parent !== n.parent) break; done.add(m.id); chain.push(m); }
    if (chain.length < 2) continue; const anchor = chain.length > 2 ? chain.map(mid).sort((a, b) => a - b)[chain.length >> 1] : mid(out(chain[1].id).length > 1 ? chain[1] : chain[0]);
    for (const m of chain) { const moved = tb ? { ...m, x: anchor - m.w / 2 } : { ...m, y: anchor - m.h / 2 }; if (![...at.values()].some((o) => o.id !== m.id && !chain.some((c) => c.id === o.id) && moved.x < o.x + o.w + 14 && moved.x + m.w > o.x - 14 && moved.y < o.y + o.h && moved.y + m.h > o.y)) at.set(m.id, moved); }
  }
}
export function surround(group: GraphNode, members: GraphNode[]): GraphNode {
  if (!members.length) return group;
  const x = Math.min(...members.map((m) => m.x)) - 18, y = Math.min(...members.map((m) => m.y)) - 38;
  return { ...group, x, y, w: Math.max(...members.map((m) => m.x + m.w)) + 18 - x, h: Math.max(...members.map((m) => m.y + m.h)) + 18 - y };
}
function mindmap(g: Graph): Graph {
  const kids = new Map<string, string[]>(), child = new Set(g.edges.map((e) => e.to)), root = g.nodes.find((n) => !child.has(n.id)) ?? g.nodes[0];
  if (!root) return g;
  g.edges.forEach((e) => kids.set(e.from, [...(kids.get(e.from) ?? []), e.to]));
  const by = new Map(g.nodes.map((n) => [n.id, { ...n }])), GAP = 16, seen = new Set<string>();
  const tall = (id: string, trail: string[] = []): number => { const n = by.get(id)!, k = trail.includes(id) ? [] : (kids.get(id) ?? []); return Math.max(n.h, k.reduce((s, c) => s + tall(c, [...trail, id]) + GAP, -GAP)); };
  const place = (id: string, x: number, mid: number, side: 1 | -1, level: number) => {
    if (seen.has(id)) return; seen.add(id);
    const n = by.get(id)!; n.x = side > 0 ? x : x - n.w; n.y = mid - n.h / 2; n.level = level;
    const k = (kids.get(id) ?? []).filter((c) => !seen.has(c)), total = k.reduce((s, c) => s + tall(c) + GAP, -GAP); let y = mid - total / 2;
    for (const c of k) { const h = tall(c); place(c, side > 0 ? n.x + n.w + 44 : n.x - 44, y + h / 2, side, level + 1); y += h + GAP; }
  };
  const r = by.get(root.id)!, tops = kids.get(root.id) ?? [], right: string[] = [], left: string[] = []; r.x = -r.w / 2; r.y = -r.h / 2; r.level = 0; seen.add(r.id);
  // Fill the right side first and keep both sides about equally tall.
  const total = tops.reduce((s, c) => s + tall(c) + GAP, 0); let acc = 0;
  tops.forEach((c) => { if (tops.length < 3 || acc < total / 2) { right.push(c); acc += tall(c) + GAP; } else left.push(c); });
  ([[right, 1], [left, -1]] as const).forEach(([list, side]) => { let y = -list.reduce((s, c) => s + tall(c) + GAP, -GAP) / 2; list.forEach((c) => { const h = tall(c); place(c, side * (r.w / 2 + 54), y + h / 2, side, 1); y += h + GAP; }); });
  const all = [...by.values()], dx = 12 - Math.min(...all.map((n) => n.x)), dy = 12 - Math.min(...all.map((n) => n.y));
  return { ...g, manual: false, nodes: all.map((n) => ({ ...n, x: n.x + dx, y: n.y + dy })) };
}

const clean = (s: string) => s.trim().replace(/^\[|\]$/g, "").trim();
/**
 * "Input -> Parse -> Valid? -> [Yes] Save" on one or more lines. The same words mean the same box.
 * A label ending in a question mark becomes a decision.
 */
export function chainToGraph(src: string): Graph | null {
  const text = src.trim().replace(/\n\s*(?=(?:->|→|=>|↓))/g, " "), nodes = new Map<string, GraphNode>(), edges: GraphEdge[] = [];
  if (!/->|→|=>|↓/.test(text)) return null;
  const get = (raw: string, first: boolean): GraphNode => {
    const m = /^\((.+)\)$/.exec(raw), d = /^\{(.+)\}$/.exec(raw), io = /^\/(.+)\/$/.exec(raw), label = (m ?? d ?? io)?.[1].trim() ?? raw, k = label.toLowerCase(); let n = nodes.get(k);
    if (!n) { n = makeNode(label, d || /\?$/.test(label) ? "diamond" : io ? "parallelogram" : m || (first && !nodes.size) || /^(start|end|stop|begin|finish)$/i.test(label) ? "pill" : "rounded"); nodes.set(k, n); }
    return n;
  };
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    let prev: GraphNode | null = null;
    for (const [k, part] of line.split(/\s*(?:->|→|=>|↓)\s*/).entries()) {
      if (!part.trim()) continue;
      const m: RegExpExecArray | null = k ? /^\[([^\]]{1,30})\]\s*(\S.*)$/.exec(part.trim()) : null, n = get(clean(m ? m[2] : part), k === 0);
      if (prev && !edges.some((e) => e.from === prev!.id && e.to === n.id)) edges.push(makeEdge(prev.id, n.id, m ? { label: m[1].trim() } : {}));
      prev = n;
    }
  }
  if (nodes.size < 2) return null;
  const list = [...nodes.values()], out = new Set(edges.map((e) => e.from));
  list.forEach((n) => { if (!out.has(n.id) && n.shape === "rounded" && list.length > 2) n.shape = "pill"; });
  const branch = list.some((n) => edges.filter((e) => e.from === n.id).length > 1), wide = list.reduce((s, n) => s + n.w + 46, 0);
  return layout({ kind: "flow", direction: branch || wide > 680 ? "TB" : "LR", route: "elbow", nodes: list, edges });
}
/** An indented outline becomes a mind map. */
export function outlineToGraph(src: string): Graph | null {
  const rows = src.split("\n").filter((l) => l.trim()).map((l) => ({ ind: /^\s*/.exec(l)![0].length + (/^\s*[-*+•]/.test(l) ? 0.5 : 0), text: l.trim().replace(/^[-*+•]\s+|^\d+[.)]\s+/, "") }));
  if (rows.length < 2) return null;
  const nodes: GraphNode[] = [], edges: GraphEdge[] = [], stack: { ind: number; id: string }[] = [];
  for (const r of rows) {
    while (stack.length > 1 && stack.at(-1)!.ind >= r.ind) stack.pop();
    const n = makeNode(r.text, "rounded", { level: stack.length }); nodes.push(n);
    if (stack.length) edges.push(makeEdge(stack.at(-1)!.id, n.id, { arrow: "none" }));
    stack.push({ ind: r.ind, id: n.id });
  }
  return layout({ kind: "mindmap", direction: "LR", route: "curved", nodes, edges });
}
export function graphToOutline(g: Graph): string {
  const child = new Set(g.edges.map((e) => e.to)), by = new Map(g.nodes.map((n) => [n.id, n])), out: string[] = [], seen = new Set<string>();
  const walk = (id: string, d: number) => { if (seen.has(id)) return; seen.add(id); out.push("  ".repeat(d) + by.get(id)!.text.replace(/\n/g, " ")); g.edges.filter((e) => e.from === id && by.has(e.to)).forEach((e) => walk(e.to, d + 1)); };
  g.nodes.filter((n) => !child.has(n.id)).forEach((n) => walk(n.id, 0));
  return out.join("\n");
}

const WRAP: [RegExp, Shape][] = [[/^\(\[(.*)\]\)$/s, "pill"], [/^\[\((.*)\)\]$/s, "cylinder"], [/^\(\((.*)\)\)$/s, "circle"], [/^\{\{(.*)\}\}$/s, "hexagon"], [/^\{(.*)\}$/s, "diamond"], [/^\[\/(.*)[/\\]\]$/s, "parallelogram"], [/^\[\[(.*)\]\]$/s, "rect"], [/^\((.*)\)$/s, "rounded"], [/^\[(.*)\]$/s, "rect"], [/^>(.*)\]$/s, "note"]];
/** Turns a Mermaid flowchart into boxes that can be moved. Returns null for other Mermaid diagrams. */
export function mermaidToGraph(src: string): Graph | null {
  const lines = src.replace(/%%.*$/gm, "").split(/[\n;]/).map((l) => l.trim()).filter(Boolean), head = /^(?:flowchart|graph)\s+(TB|TD|BT|LR|RL)?/i.exec(lines[0] ?? "");
  if (!head) return null;
  const nodes = new Map<string, GraphNode>(), edges: GraphEdge[] = [], groups: string[] = [], label = (s: string) => s.trim().replace(/^"|"$/g, "").replace(/<br\s*\/?>/gi, "\n").replace(/&quot;|#quot;/g, '"');
  const NODE = /^([\w.-]+?)(?=\s*(?:[[({>]|$|:::|&|-->|---|-\.|==|--|<-|~~~))\s*(\(\[.*?\]\)|\[\(.*?\)\]|\(\(.*?\)\)|\{\{.*?\}\}|\[\[.*?\]\]|\[\/.*?[/\\]\]|\{.*?\}|\(.*?\)|\[.*?\]|>.*?\])?(?::::\w+)?\s*/s;
  const LINK = /^(<)?(?:(--|==|-\.)\s*(?:"([^"]*)"|([^-=.>|][^>|]*?))\s*(-->|---|==>|===|\.->|\.-|--)|(-{2,}>|-{3,}|={2,}>|={3,}|-\.+->|-\.+-|--[ox]))\s*(?:\|"?([^|]*?)"?\|)?\s*/;
  const read = (s: string): [GraphNode, string] | null => {
    const m = NODE.exec(s); if (!m) return null;
    let n = nodes.get(m[1]);
    if (!n) { n = { ...makeNode(m[1], "rect"), ...(groups.length ? { parent: groups.at(-1) } : {}) }; nodes.set(m[1], n); }
    if (m[2]) for (const [re, shape] of WRAP) { const w = re.exec(m[2]); if (w) { n.text = label(w[1]); n.shape = shape; Object.assign(n, sizeFor(n.text, shape)); break; } }
    return [n, s.slice(m[0].length)];
  };
  for (const line of lines.slice(1)) {
    const sub = /^subgraph\s+(?:([\w-]+)\s*\[(.+)\]|(.+))$/i.exec(line);
    if (sub) { const g = makeNode(label(sub[2] ?? sub[3]), "group"); nodes.set("\0" + (sub[1] ?? sub[3]), g); groups.push(g.id); continue; }
    if (/^end$/i.test(line)) { groups.pop(); continue; }
    if (/^(classDef|class|style|linkStyle|click|direction|accTitle|accDescr)\b/i.test(line)) continue;
    const many = (s: string): [GraphNode[], string] | null => { const list: GraphNode[] = []; let rest = s; for (;;) { const r = read(rest); if (!r) return list.length ? [list, rest] : null; list.push(r[0]); rest = r[1]; if (!rest.startsWith("&")) return [list, rest]; rest = rest.slice(1).trim(); } };
    let cur = many(line);
    while (cur && cur[1]) {
      const k = LINK.exec(cur[1]); if (!k) break;
      const next = many(cur[1].slice(k[0].length)); if (!next) break;
      const kind = k[5] ?? k[6] ?? "", text = label(k[3] ?? k[4] ?? k[7] ?? "");
      for (const a of cur[0]) for (const b of next[0]) edges.push(makeEdge(a.id, b.id, { ...(text ? { label: text } : {}), ...(/\./.test(k[2] ?? kind) ? { dashed: true } : {}), arrow: k[1] ? "both" : />/.test(kind) ? "end" : "none" }));
      cur = next;
    }
  }
  if (!nodes.size) return null;
  return layout({ kind: "flow", direction: /LR|RL/i.test(head[1] ?? "") ? "LR" : "TB", route: "elbow", nodes: [...nodes.values()], edges });
}
/** Size of the drawing including labels that stick out. */
export function bounds(g: Graph) {
  if (!g.nodes.length) return { x: 0, y: 0, w: 200, h: 80 };
  const x = Math.min(...g.nodes.map((n) => n.x)) - 8, y = Math.min(...g.nodes.map((n) => n.y)) - 8;
  return { x, y, w: Math.max(...g.nodes.map((n) => n.x + n.w)) + 8 - x, h: Math.max(...g.nodes.map((n) => n.y + n.h)) + 8 - y };
}
