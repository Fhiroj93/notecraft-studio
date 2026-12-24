import { FileInput, Upload } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { blankDoc, listTemplates, saveAsset, saveDoc } from "../io/db";
import { ACCEPT } from "../io/import";
import { TEMPLATE_CATEGORIES, TEMPLATES } from "../design/templates";
import { ImportDialog } from "../editor/dialogs";
import { plain } from "../model/html";
import { parseMarkdown } from "../model/markdown";
import { toMarkdown } from "../model/serialize";
import type { Asset, Block } from "../model/types";
import { SAMPLE, sampleDoc } from "../sample";
import Thumb from "../Thumb";
import { useAssets } from "../useAssets";
import { go, pickFiles, readPref, useLoad } from "../ui";

export default function New({ query }: { query: string }) {
  const mine = useLoad(listTemplates).data ?? [], [text, setText] = useState(""), [style, setStyle] = useState(() => new URLSearchParams(query).get("style") ?? readPref("style", "university")), [files, setFiles] = useState<File[] | null>(null), [cat, setCat] = useState(""), [title, setTitle] = useState(""), [over, setOver] = useState(false), all = [...mine, ...TEMPLATES], design = all.find((t) => t.id === style) ?? TEMPLATES[0], lazy = useDeferredValue(text), blocks = useMemo(() => (lazy.trim() ? parseMarkdown(lazy).blocks : null), [lazy]), doc = useMemo(() => (blocks ? { ...blankDoc("Preview"), blocks } : sampleDoc()), [blocks]), { assets } = useAssets(doc);
  const create = async () => { const p = parseMarkdown(text), h = p.blocks.find((b) => b.type === "heading"), size = readPref("size", "A4"), d = { ...blankDoc(title.trim() || p.title || (h?.type === "heading" ? plain(h.html) : "") || "Untitled notes"), design: { ...structuredClone(design), page: { ...design.page, ...(design.page.landscape || design.page.size !== "A4" ? {} : { size: size as "A4" }) } } }; if (p.blocks.length) d.blocks = p.blocks; await saveDoc(d); go(`editor/${d.id}`); };
  return <main className="page new" onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) setFiles([...e.dataTransfer.files]); }}><div className="split"><h1>New notes</h1><button className="primary big" onClick={create}>{text.trim() ? "Create notes" : "Start with a blank page"}</button></div>
    <div className="new-grid"><section><label htmlFor="content">Your content</label><textarea id="content" autoFocus={innerWidth > 900} className={over ? "over" : ""} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Paste or write your notes. Leave it empty for a blank page.\n\n# Topic\n\nDEFINITION: …\n\n- a point\n- another point"} /><div className="acts"><button onClick={async () => { const f = await pickFiles(ACCEPT, true); if (f.length) setFiles(f); }}><FileInput size={17} />Import files</button><button onClick={() => setText(SAMPLE)}>Use the example</button></div><p className="hint"><Upload size={14} /> You can drop Word, PDF, PowerPoint, Markdown, LaTeX, HTML, CSV and picture files here. <a href="#/elements">How to write boxes, flowcharts and formulas</a></p><div className="row"><label htmlFor="nt">Title</label><input id="nt" value={title} placeholder="Taken from the first heading" onChange={(e) => setTitle(e.target.value)} /></div></section>
      <section className="new-prev"><Thumb doc={doc} design={design} width={Math.min(innerWidth - 40, 400)} assets={assets} limit={40} /><p><b>{design.name}</b><br />{design.description}</p></section></div>
    <div className="split"><h2>Style</h2><select aria-label="Subject" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All subjects</option>{mine.length > 0 && <option value="My templates">My templates</option>}{TEMPLATE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div><div className="gallery">{all.filter((t) => !cat || t.category === cat).map((t) => <button key={t.id} className="tpl" aria-pressed={t.id === design.id} onClick={() => setStyle(t.id)}><Thumb doc={doc} design={t} width={150} assets={assets} limit={12} /><b>{t.name}</b></button>)}</div>
    {files && <ImportDialog files={files} close={() => setFiles(null)} insert={async (b: Block[], list: Asset[], t, mode) => { for (const a of list) await saveAsset(a); const md = toMarkdown(b, true); setText((x) => (mode === "replace" || !x.trim() ? md : x + "\n\n" + md)); if (t && !title) setTitle(t); }} />}</main>;
}
