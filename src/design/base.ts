import type { Design, Hand, Look, PageSetup, Paper, Role, Running, TypeStyle } from "../model/types";

export const PAGE_SIZES: Record<Exclude<PageSetup["size"], "Custom">, [number, number]> = { A3: [1122.5, 1587.4], A4: [793.7, 1122.5], A5: [559.4, 793.7], Letter: [816, 1056], Legal: [816, 1344] };
export const MM = 3.7795;
export const pageSize = (p: PageSetup) => { const [w, h] = p.size === "Custom" ? [p.width, p.height] : PAGE_SIZES[p.size]; return p.landscape ? { w: Math.max(w, h), h: Math.min(w, h) } : { w, h }; };

export const ROLE_NAMES: Record<Role, string> = { title: "Main title", subtitle: "Subtitle", h1: "Chapter title", h2: "Section heading", h3: "Subheading", h4: "Small heading", body: "Body text", definition: "Definition", example: "Example", code: "Code", diagram: "Diagram labels", footnote: "Footnotes and captions", pageNumber: "Page numbers" };
export interface Fonts { heading: string; body: string; code: string }
export interface Colors { accent: string; second: string; soft: string; ink: string; muted: string }

export function typography(f: Fonts, c: Colors, size = 16, o: { heading?: number; weight?: number; align?: TypeStyle["align"]; scale?: number; lh?: number } = {}): Record<Role, TypeStyle> {
  const t = (font: string, s: number, weight: number, color: string, lineHeight: number, x: Partial<TypeStyle> = {}): TypeStyle => ({ font, size: Math.round(s * 10) / 10, weight, color, lineHeight, letterSpacing: 0, wordSpacing: 0, align: "left", transform: "none", italic: false, underline: false, ...x });
  const k = o.scale ?? 1.27, w = o.weight ?? 700, lh = o.lh ?? 1.6, up = o.heading ?? 1, h = (n: number) => size * k ** n * up;
  return { title: t(f.heading, h(5), w, c.ink, 1.12), subtitle: t(f.body, size * 1.25, 400, c.muted, 1.45), h1: t(f.heading, h(3), w, c.accent, 1.2), h2: t(f.heading, h(2), w, c.accent, 1.25), h3: t(f.heading, h(1), w, c.second, 1.3), h4: t(f.heading, h(0) * 1.05, w, c.ink, 1.4), body: t(f.body, size, 400, c.ink, lh, { align: o.align ?? "left" }), definition: t(f.body, size, 400, c.ink, lh), example: t(f.body, size, 400, c.ink, lh), code: t(f.code, size * 0.84, 400, c.ink, 1.55), diagram: t(f.body, size * 0.94, 400, c.ink, 1.3), footnote: t(f.body, size * 0.82, 400, c.muted, 1.45), pageNumber: t(f.body, size * 0.8, 400, c.muted, 1.4) };
}
export const page = (o: Partial<PageSetup> = {}): PageSetup => ({ size: "A4", width: 793.7, height: 1122.5, landscape: false, top: 76, right: 68, bottom: 80, left: 68, mirror: false, columns: 1, cue: 0, border: "none", borderColor: "#333333", ...o });
export const paper = (o: Partial<Paper> = {}): Paper => ({ kind: "plain", color: "#ffffff", lineColor: "#c3d4ea", gap: 30, margin: false, marginColor: "#e5828f", texture: 0, ...o });
export const running = (o: Partial<Running> = {}): Running => ({ header: "", footer: "", numbers: "1", position: "center", start: 1, skipFirst: false, ...o });
export const look = (o: Partial<Look> = {}): Look => ({ heading: "plain", callout: "bar", bullet: "dot", table: "lines", divider: "line", diagram: "clean", code: "light", ...o });
export const hand = (o: Partial<Hand> = {}): Hand => ({ on: false, level: "natural", slant: 0, ink: 0.08, ...o });

export interface Recipe { id: string; name: string; category: string; description: string; tags: string[]; fonts: Fonts; colors: Colors; size?: number; type?: Parameters<typeof typography>[3]; page?: Partial<PageSetup>; paper?: Partial<Paper>; running?: Partial<Running>; look?: Partial<Look>; hand?: Partial<Hand>; callouts?: Design["callouts"]; spacing?: number; snap?: boolean; roles?: Partial<Record<Role, Partial<TypeStyle>>> }
export function build(r: Recipe): Design {
  const type = typography(r.fonts, r.colors, r.size, r.type);
  for (const [k, v] of Object.entries(r.roles ?? {})) Object.assign(type[k as Role], v);
  return { id: r.id, name: r.name, category: r.category, description: r.description, tags: r.tags, page: page(r.page), paper: paper(r.paper), type, look: look(r.look), hand: hand(r.hand), colors: r.colors, callouts: r.callouts ?? {}, running: running(r.running), spacing: r.spacing ?? 14, snap: r.snap ?? false };
}
/** Default colors for each kind of box. A design can replace any of them. */
export const CALLOUT_COLORS: Record<string, string> = { definition: "", important: "#c2410c", example: "#0f766e", note: "#475569", warning: "#b91c1c", tip: "#15803d", keypoint: "#a16207", advantage: "#15803d", disadvantage: "#b91c1c", formula: "", question: "#6d28d9", summary: "", casestudy: "#0369a1", keywords: "#a16207", cue: "" };
export const calloutColor = (d: Design, kind: string) => d.callouts[kind as keyof typeof d.callouts] || CALLOUT_COLORS[kind] || d.colors.accent;
export const fontsIn = (d: Design): string[] => [...new Set(Object.values(d.type).map((t) => t.font))];
