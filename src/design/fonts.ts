import { useSyncExternalStore } from "react";
import { BUILT_IN, type BuiltInFont, type FontCategory } from "./fonts.data";

export type { FontCategory };
export interface CustomFont { family: string; name: string; data: ArrayBuffer; codes: [number, number][]; addedAt: string }
export const CATEGORY_NAMES: Record<FontCategory | "custom", string> = { handwriting: "Handwriting", cursive: "Cursive", marker: "Marker", serif: "Serif", academic: "Academic", sans: "Sans serif", mono: "Monospace", display: "Display", decorative: "Decorative", custom: "Your fonts" };

export const SCRIPTS: Record<string, { name: string; test: RegExp; fallback: string; sample: string }> = {
  devanagari: { name: "Hindi (Devanagari)", test: /[\u0900-\u097f]/, fallback: "Noto Sans Devanagari", sample: "ज्ञान ही शक्ति है" },
  telugu: { name: "Telugu", test: /[\u0c00-\u0c7f]/, fallback: "Noto Sans Telugu", sample: "జ్ఞానమే బలం" },
  tamil: { name: "Tamil", test: /[\u0b80-\u0bff]/, fallback: "Noto Sans Tamil", sample: "அறிவே ஆற்றல்" },
  bengali: { name: "Bengali", test: /[\u0980-\u09ff]/, fallback: "Noto Sans Bengali", sample: "জ্ঞানই শক্তি" },
  arabic: { name: "Arabic", test: /[\u0600-\u06ff]/, fallback: "Noto Naskh Arabic", sample: "العلم قوة" },
  cyrillic: { name: "Cyrillic", test: /[\u0400-\u04ff]/, fallback: "Inter", sample: "Знание сила" },
  greek: { name: "Greek", test: /[\u0370-\u03ff]{3}/, fallback: "Inter", sample: "Η γνώση" },
};
const byName = new Map<string, BuiltInFont>(BUILT_IN.map((f) => [f.family, f])), custom = new Map<string, CustomFont>(), loading = new Map<string, Promise<unknown>>(), subs = new Set<() => void>();
let version = 0;
const changed = () => { version++; subs.forEach((f) => f()); };
export const useFontVersion = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version);
export const builtIn = () => BUILT_IN;
export const customFonts = () => [...custom.values()];
export const findFont = (family: string) => byName.get(family);
export const categoryOf = (family: string): FontCategory | "custom" => byName.get(family)?.category ?? "custom";

/** Text can always be shown, even when the chosen font has no letters for its script. */
export function stack(family: string): string {
  const c = categoryOf(family), generic = c === "mono" ? "monospace" : c === "serif" || c === "academic" ? "serif" : c === "handwriting" || c === "cursive" || c === "marker" ? "cursive" : "sans-serif";
  return [`"${family.replace(/["\\]/g, "")}"`, ...Object.values(SCRIPTS).map((s) => s.fallback).filter((f, i, a) => a.indexOf(f) === i && f !== family && f !== "Inter").map((f) => `"${f}"`), generic].join(", ");
}
/** Downloads a family once. Resolves when it can be measured. */
export function loadFont(family: string): Promise<unknown> {
  let p = loading.get(family);
  if (!p) {
    const f = byName.get(family);
    p = f ? f.load().then(() => Promise.all(f.weights.map((w) => document.fonts.load(`${w} 20px "${family}"`, "Aa1")))).then(changed).catch((e) => { loading.delete(family); console.error(`Font ${family}:`, e); }) : Promise.resolve();
    loading.set(family, p);
  }
  return p;
}
export async function loadFor(families: string[], text: string): Promise<void> {
  const need = Object.values(SCRIPTS).filter((s) => s.test.test(text));
  await Promise.all([...new Set([...families, ...need.map((s) => s.fallback)])].map(loadFont));
  // Letters beyond basic Latin live in separate files, which load only when asked for.
  await Promise.all(need.flatMap((s) => [...families, s.fallback].map((f) => document.fonts.load(`20px "${f}"`, s.sample).catch(() => []))));
}
export function covers(family: string, script: string): boolean {
  const f = byName.get(family); if (f) return f.scripts.includes(script);
  const c = custom.get(family); if (!c) return false;
  return [...SCRIPTS[script].sample.replace(/\s/g, "")].every((ch) => { const n = ch.codePointAt(0)!; return c.codes.some(([a, b]) => n >= a && n <= b); });
}

/** Reads which characters a TTF, OTF or WOFF-less font contains. Also proves that the file really is a font. */
export function readCoverage(data: ArrayBuffer): [number, number][] {
  const v = new DataView(data), bad = () => new Error("This isn't a TTF or OTF font we can read.");
  if (v.byteLength < 100) throw bad();
  const sig = v.getUint32(0); if (![0x00010000, 0x4f54544f, 0x74727565].includes(sig)) throw bad();
  let cmap = 0; const tables = v.getUint16(4), names = new Set<string>();
  for (let i = 0; i < tables; i++) { const o = 12 + i * 16, tag = String.fromCharCode(...[0, 1, 2, 3].map((k) => v.getUint8(o + k))); names.add(tag); if (tag === "cmap") cmap = v.getUint32(o + 8); }
  if (!cmap || !names.has("head") || !names.has("hmtx")) throw bad();
  let best = 0, score = -1;
  for (let i = 0; i < v.getUint16(cmap + 2); i++) { const o = cmap + 4 + i * 8, at = cmap + v.getUint32(o + 4), fmt = v.getUint16(at), s = fmt === 12 ? 2 : fmt === 4 ? 1 : -1; if (s > score) { score = s; best = at; } }
  if (score < 0) throw bad();
  const out: [number, number][] = [];
  if (v.getUint16(best) === 12) { for (let i = 0; i < Math.min(v.getUint32(best + 12), 60000); i++) out.push([v.getUint32(best + 16 + i * 12), v.getUint32(best + 20 + i * 12)]); }
  else { const n = v.getUint16(best + 6) / 2; for (let i = 0; i < n; i++) { const end = v.getUint16(best + 14 + i * 2), start = v.getUint16(best + 16 + n * 2 + i * 2); if (start !== 0xffff) out.push([start, end]); } }
  return out;
}
export async function registerCustom(f: CustomFont): Promise<void> {
  const face = new FontFace(f.family, f.data.slice(0)); await face.load(); document.fonts.add(face); custom.set(f.family, f); loading.set(f.family, Promise.resolve()); changed();
}
export function forgetCustom(family: string) { custom.delete(family); document.fonts.forEach((x) => { if (x.family.replace(/"/g, "") === family) document.fonts.delete(x); }); changed(); }
export async function makeCustom(file: File): Promise<CustomFont> {
  if (file.size > 25e6) throw new Error("That font is over 25 MB.");
  const data = await file.arrayBuffer(), codes = readCoverage(data);
  let family = file.name.replace(/\.(ttf|otf)$/i, "").replace(/[^\p{L}\p{N} _-]/gu, " ").replace(/[_-]+/g, " ").trim().slice(0, 50) || "My font";
  if (byName.has(family)) family += " (yours)";
  return { family, name: file.name, data, codes, addedAt: new Date().toISOString() };
}

export const PAIRINGS: { name: string; heading: string; body: string; code: string }[] = [
  { name: "Neat notebook", heading: "Caveat", body: "Kalam", code: "JetBrains Mono" }, { name: "Quick pen", heading: "Gochi Hand", body: "Patrick Hand", code: "JetBrains Mono" }, { name: "Marker and pen", heading: "Permanent Marker", body: "Architects Daughter", code: "Fira Code" },
  { name: "Textbook", heading: "Source Serif 4", body: "Source Serif 4", code: "IBM Plex Mono" }, { name: "Journal", heading: "Playfair Display", body: "Crimson Pro", code: "IBM Plex Mono" }, { name: "Classic", heading: "Libre Baskerville", body: "EB Garamond", code: "IBM Plex Mono" }, { name: "Maths paper", heading: "STIX Two Text", body: "STIX Two Text", code: "IBM Plex Mono" },
  { name: "Clean", heading: "Work Sans", body: "Source Sans 3", code: "JetBrains Mono" }, { name: "Engineer", heading: "IBM Plex Sans", body: "IBM Plex Sans", code: "IBM Plex Mono" }, { name: "Friendly", heading: "Nunito", body: "Nunito", code: "Fira Code" }, { name: "Poster", heading: "Bebas Neue", body: "Work Sans", code: "JetBrains Mono" }, { name: "Editorial", heading: "Fraunces", body: "Source Sans 3", code: "JetBrains Mono" },
  { name: "Telugu and English", heading: "Timmana", body: "Noto Sans Telugu", code: "JetBrains Mono" }, { name: "Hindi and English", heading: "Tillana", body: "Kalam", code: "JetBrains Mono" },
];
