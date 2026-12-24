/** The document format. Stored in the browser and exported as JSON. See docs/document-format.md. */
export const FORMAT_VERSION = 1;
/** Limited inline HTML: b i u s mark code sub sup a br span. Formulas are <span data-tex="..."></span>. */
export type Html = string;
export type Align = "left" | "center" | "right" | "justify";

export interface BlockStyle { font?: string; size?: number; weight?: number; color?: string; align?: Align; lineHeight?: number; letterSpacing?: number; background?: string; borderColor?: string; borderWidth?: number; radius?: number; opacity?: number; spaceBefore?: number; width?: number; indent?: number }
interface Base { id: string; style?: BlockStyle; locked?: boolean }

export const CALLOUTS = { definition: "Definition", important: "Important", example: "Example", note: "Note", warning: "Warning", tip: "Tip", keypoint: "Key point", advantage: "Advantages", disadvantage: "Disadvantages", formula: "Formula", question: "Interview question", summary: "Summary", casestudy: "Case study", keywords: "Keywords", cue: "Cue" } as const;
export type CalloutKind = keyof typeof CALLOUTS;
export interface ListItem { html: Html; level: number; done?: boolean }
export interface Cell { html: Html; colspan?: number; rowspan?: number; background?: string }

export type Shape = "rect" | "rounded" | "pill" | "diamond" | "parallelogram" | "circle" | "ellipse" | "hexagon" | "cylinder" | "note" | "actor" | "class" | "cloud" | "text" | "group";
export interface GraphNode { id: string; text: string; shape: Shape; x: number; y: number; w: number; h: number; fill?: string; stroke?: string; color?: string; parent?: string; level?: number }
export interface GraphEdge { id: string; from: string; to: string; label?: string; dashed?: boolean; arrow?: "end" | "both" | "none"; color?: string }
export interface Graph { kind: "flow" | "mindmap" | "block"; direction: "TB" | "LR"; route: "straight" | "curved" | "elbow"; nodes: GraphNode[]; edges: GraphEdge[]; /** Turned on when nodes were placed by hand */ manual?: boolean }
export interface Chart { type: "bar" | "line" | "area" | "pie" | "donut"; title: string; labels: string[]; series: { name: string; values: number[]; color?: string }[]; yMin?: number; yMax?: number; legend: boolean; showValues: boolean; stacked?: boolean }
export interface Plot { functions: { expression: string; color?: string }[]; xMin: number; xMax: number; yMin?: number; yMax?: number; title: string; numberLine?: boolean; points?: { x: number; y: number; label: string }[] }

export type Block = Base & (
  | { type: "heading"; level: 1 | 2 | 3 | 4; html: Html }
  | { type: "paragraph"; html: Html }
  | { type: "list"; ordered: boolean; start?: number; items: ListItem[] }
  | { type: "quote"; html: Html }
  | { type: "callout"; kind: CalloutKind; title?: string; html: Html }
  | { type: "compare"; left: { title: string; items: Html[] }; right: { title: string; items: Html[] } }
  | { type: "table"; rows: (Cell | null)[][]; header: boolean; align: Align[]; widths?: number[]; caption?: string }
  | { type: "code"; lang: string; text: string; caption?: string }
  | { type: "math"; tex: string }
  | { type: "diagram"; graph: Graph; height?: number; caption?: string }
  | { type: "mermaid"; source: string; caption?: string }
  | { type: "chart"; chart: Chart; height?: number; caption?: string }
  | { type: "plot"; plot: Plot; height?: number; caption?: string }
  | { type: "image"; asset: string; alt: string; caption?: string }
  | { type: "divider" } | { type: "pagebreak" } | { type: "toc" } | { type: "spacer"; height: number }
  | { type: "cover"; title: Html; subtitle: Html; number?: string; author?: string; asset?: string }
  | { type: "footnotes"; items: { id: string; html: Html }[] }
);
export type BlockType = Block["type"];

/** Free elements that sit on top of a page: stickers, arrows, pen strokes, text boxes. */
export type FloatKind = "text" | "sticky" | "rect" | "ellipse" | "star" | "bubble" | "bracket" | "line" | "arrow" | "marker" | "highlight" | "pen" | "image";
export interface Float { id: string; page: number; kind: FloatKind; x: number; y: number; w: number; h: number; rotation: number; html?: Html; asset?: string; /** Pen strokes, relative to the box, 0 to 1 */ points?: number[]; stroke?: string; fill?: string; strokeWidth?: number; dashed?: boolean; color?: string; font?: string; size?: number; opacity?: number; sketch?: boolean; locked?: boolean; group?: string; flip?: boolean }

export type Role = "title" | "subtitle" | "h1" | "h2" | "h3" | "h4" | "body" | "definition" | "example" | "code" | "diagram" | "footnote" | "pageNumber";
export interface TypeStyle { font: string; size: number; weight: number; color: string; lineHeight: number; letterSpacing: number; wordSpacing: number; align: Align; transform: "none" | "uppercase" | "lowercase" | "capitalize"; italic: boolean; underline: boolean }

export type PaperKind = "plain" | "ruled" | "college" | "wide" | "narrow" | "spiral" | "legal" | "grid" | "dots" | "graph" | "coordinate" | "assignment" | "exam" | "cornell" | "stationery" | "image";
export interface Paper { kind: PaperKind; color: string; lineColor: string; /** Distance between lines in px */ gap: number; margin: boolean; marginColor: string; texture: number; asset?: string }
export interface PageSetup { size: "A3" | "A4" | "A5" | "Letter" | "Legal" | "Custom"; width: number; height: number; landscape: boolean; top: number; right: number; bottom: number; left: number; /** Swap left and right margins on even pages */ mirror: boolean; columns: 1 | 2; cue: number; border: "none" | "line" | "double" | "sketch"; borderColor: string }
export interface Running { header: string; footer: string; evenHeader?: string; evenFooter?: string; numbers: "none" | "1" | "1 / 9" | "Page 1" | "- 1 -" | "i"; position: "left" | "center" | "right" | "outside"; start: number; skipFirst: boolean }
export interface Look {
  heading: "plain" | "underline" | "double" | "wavy" | "highlight" | "band" | "bar" | "box" | "number";
  callout: "box" | "bar" | "sticky" | "sketch" | "tab" | "plain";
  bullet: "dot" | "dash" | "arrow" | "star" | "check" | "square";
  table: "lines" | "grid" | "striped" | "header" | "sketch";
  divider: "line" | "dots" | "wavy" | "stars" | "double";
  diagram: "clean" | "sketch"; code: "light" | "dark" | "plain";
}
export interface Hand { on: boolean; level: "neat" | "natural" | "casual"; slant: number; ink: number }
export interface Design { id: string; name: string; category: string; description: string; tags: string[]; page: PageSetup; paper: Paper; type: Record<Role, TypeStyle>; look: Look; hand: Hand; colors: { accent: string; second: string; soft: string; ink: string; muted: string }; callouts: Partial<Record<CalloutKind, string>>; running: Running; /** Whole pixels between paragraphs. Ignored when text sits on paper lines */ spacing: number; snap: boolean }

export interface Doc { format: "notecraft"; version: number; id: string; title: string; createdAt: string; updatedAt: string; design: Design; blocks: Block[]; floats: Float[] }
export interface Asset { id: string; type: string; name: string; data: Blob; width: number; height: number }

let last = 0;
/** Short and unique enough inside one document. */
export const newId = (): string => { last = Math.max(last + 1, Date.now() * 100); return last.toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, "0"); };
