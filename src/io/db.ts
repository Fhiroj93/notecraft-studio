import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { CustomFont } from "../design/fonts";
import { FORMAT_VERSION, newId, type Asset, type Design, type Doc } from "../model/types";
import { template } from "../design/templates";

interface Schema extends DBSchema {
  docs: { key: string; value: Doc; indexes: { updated: string } }; assets: { key: string; value: Asset }; fonts: { key: string; value: CustomFont };
  templates: { key: string; value: Design }; versions: { key: number; value: { id?: number; doc: string; at: string; note: string; data: Doc }; indexes: { doc: string } };
}
let db: Promise<IDBPDatabase<Schema>> | undefined;
const open = () => (db ??= openDB<Schema>("notecraft-studio", 1, { upgrade(d) { d.createObjectStore("docs", { keyPath: "id" }).createIndex("updated", "updatedAt"); d.createObjectStore("assets", { keyPath: "id" }); d.createObjectStore("fonts", { keyPath: "family" }); d.createObjectStore("templates", { keyPath: "id" }); d.createObjectStore("versions", { keyPath: "id", autoIncrement: true }).createIndex("doc", "doc"); } }).catch((e) => { db = undefined; throw e; }));

export const listDocs = async () => (await (await open()).getAllFromIndex("docs", "updated")).reverse();
export const getDoc = async (id: string) => (await open()).get("docs", id);
export const saveDoc = async (d: Doc) => { await (await open()).put("docs", d); };
export async function deleteDoc(id: string) { const d = await open(); await d.delete("docs", id); for (const k of await d.getAllKeysFromIndex("versions", "doc", id)) await d.delete("versions", k); await sweep(); }
export const getAsset = async (id: string) => (await open()).get("assets", id);
export const saveAsset = async (a: Asset) => { await (await open()).put("assets", a); };
export const assetIds = (d: Doc): string[] => [...new Set([...d.blocks.flatMap((b) => (b.type === "image" ? [b.asset] : b.type === "cover" && b.asset ? [b.asset] : [])), ...d.floats.flatMap((f) => (f.asset ? [f.asset] : [])), ...(d.design.paper.asset ? [d.design.paper.asset] : [])])];
/** Removes pictures that no document or saved version uses any more. */
async function sweep() { const d = await open(), used = new Set([...(await d.getAll("docs")), ...(await d.getAll("versions")).map((v) => v.data)].flatMap(assetIds)); for (const k of await d.getAllKeys("assets")) if (!used.has(k)) await d.delete("assets", k); }
export const listFonts = async () => (await open()).getAll("fonts"); export const saveFont = async (f: CustomFont) => { await (await open()).put("fonts", f); }; export const deleteFont = async (n: string) => (await open()).delete("fonts", n);
export const listTemplates = async () => (await open()).getAll("templates"); export const saveTemplate = async (t: Design) => { await (await open()).put("templates", t); }; export const deleteTemplate = async (id: string) => (await open()).delete("templates", id);
export const listVersions = async (id: string) => (await (await open()).getAllFromIndex("versions", "doc", id)).reverse();
export async function addVersion(data: Doc, note: string) { const d = await open(), t = d.transaction("versions", "readwrite"), keys = await t.store.index("doc").getAllKeys(data.id); await t.store.add({ doc: data.id, at: new Date().toISOString(), note, data }); for (const k of keys.slice(0, Math.max(0, keys.length - 29))) await t.store.delete(k); await t.done; }

export function blankDoc(title = "Untitled notes", templateId = "university"): Doc { const now = new Date().toISOString(); return { format: "notecraft", version: FORMAT_VERSION, id: newId(), title, createdAt: now, updatedAt: now, design: template(templateId), blocks: [{ id: newId(), type: "paragraph", html: "" }], floats: [] }; }
export async function makeAsset(file: Blob, name: string): Promise<Asset> {
  if (file.size > 40e6) throw new Error("That picture is over 40 MB. Use a smaller one.");
  const url = URL.createObjectURL(file);
  try { const img = new Image(); img.src = url; await img.decode().catch(() => { throw new Error("That file isn't a picture we can open."); }); const w = img.naturalWidth || 600, h = img.naturalHeight || 400; let data = file, type = file.type;
    // Very large photos slow everything down and print no better.
    if (file.type !== "image/svg+xml" && Math.max(w, h) > 2600) { const k = 2600 / Math.max(w, h), c = document.createElement("canvas"); c.width = w * k; c.height = h * k; c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height); type = file.type === "image/png" ? "image/png" : "image/jpeg"; data = await new Promise<Blob>((r) => c.toBlob((b) => r(b ?? file), type, 0.9)); return { id: newId(), type, name, data, width: c.width, height: c.height }; }
    return { id: newId(), type, name, data, width: w, height: h };
  } finally { URL.revokeObjectURL(url); }
}
export const keepStorage = () => navigator.storage?.persist?.().catch(() => false);
