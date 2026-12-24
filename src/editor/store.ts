import { useSyncExternalStore } from "react";
import type { Doc } from "../model/types";

interface Step { doc: Doc; key: string; at: number }
/** The open document with undo. Quick repeated edits of one thing count as a single step. */
export class DocStore {
  private past: Step[] = []; private future: Doc[] = []; private subs = new Set<() => void>(); private snap: { doc: Doc; canUndo: boolean; canRedo: boolean };
  constructor(public doc: Doc) { this.snap = { doc, canUndo: false, canRedo: false }; }
  private emit() { this.snap = { doc: this.doc, canUndo: this.past.length > 0, canRedo: this.future.length > 0 }; this.subs.forEach((f) => f()); }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  get = () => this.snap;
  set(change: (d: Doc) => Doc, key = "") {
    const next = change(this.doc); if (next === this.doc) return; const last = this.past.at(-1), now = Date.now();
    if (!(key && last?.key === key && now - last.at < 1200)) { this.past.push({ doc: this.doc, key, at: now }); if (this.past.length > 300) this.past.shift(); } else last.at = now;
    this.future = []; this.doc = { ...next, updatedAt: new Date().toISOString() }; this.emit();
  }
  undo() { const p = this.past.pop(); if (!p) return; this.future.push(this.doc); this.doc = p.doc; this.emit(); }
  redo() { const n = this.future.pop(); if (!n) return; this.past.push({ doc: this.doc, key: "", at: 0 }); this.doc = n; this.emit(); }
}
export const useDoc = (s: DocStore) => useSyncExternalStore(s.subscribe, s.get);
export interface Selection { blocks: string[]; floats: string[]; page: number }
export const NONE: Selection = { blocks: [], floats: [], page: 0 };
