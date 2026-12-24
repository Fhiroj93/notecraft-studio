import { useEffect, useMemo, useRef, useState } from "react";
import { assetIds, getAsset } from "./io/db";
import type { Asset, Doc } from "./model/types";
import type { AssetInfo } from "./render/BlockView";
/** Keeps an address for each picture a document uses, and gives the memory back afterwards. */
export function useAssets(doc: Doc | null): { assets: Map<string, AssetInfo>; add(a: Asset): void } {
  const [map, set] = useState<Map<string, AssetInfo>>(new Map()), urls = useRef(new Map<string, string>()), key = useMemo(() => (doc ? assetIds(doc).sort().join() : ""), [doc]);
  const info = (a: Asset): AssetInfo => { let url = urls.current.get(a.id); if (!url) { url = URL.createObjectURL(a.data); urls.current.set(a.id, url); } return { url, width: a.width, height: a.height, name: a.name }; };
  useEffect(() => { let on = true; const need = key.split(",").filter((k) => k && !urls.current.has(k)); if (need.length) Promise.all(need.map(getAsset)).then((list) => { if (on) set((m) => { const n = new Map(m); list.forEach((a) => { if (a) n.set(a.id, info(a)); }); return n; }); }).catch(console.error); return () => { on = false; }; }, [key]);
  useEffect(() => { const u = urls.current; return () => { u.forEach((x) => URL.revokeObjectURL(x)); u.clear(); }; }, []);
  return { assets: map, add: (a) => { const i = info(a); set((m) => new Map(m).set(a.id, i)); } };
}
