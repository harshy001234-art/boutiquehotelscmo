"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  collection, doc, getFirestore, initializeFirestore, onSnapshot, persistentLocalCache, persistentMultipleTabManager,
  deleteDoc, setDoc, writeBatch, type Firestore,
} from "firebase/firestore";
import { firebaseEnabled, getFirebaseApp } from "./firebase";

/*
 * Data lives in Firestore under hotels/{uid}:
 *   hotels/{uid}                 { profile, updatedAt }
 *   hotels/{uid}/guests/{email}  Guest
 *   hotels/{uid}/campaigns/{id}  Campaign
 *   hotels/{uid}/photos/{id}     Photo (+ order)
 *   hotels/{uid}/private/brevo   own Brevo connection (optional)
 * Security rules allow each signed-in hotel to touch only its own hotels/{uid} tree.
 * In demo mode (no accounts) the same hooks fall back to this browser's localStorage.
 */

let db: Firestore | null = null;
export function getDb(): Firestore | null {
  if (!firebaseEnabled || typeof window === "undefined") return null;
  if (!db) {
    const app = getFirebaseApp()!;
    try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
    catch { db = getFirestore(app); }
  }
  return db;
}

/** Firestore rejects undefined values and arrays inside arrays: drop the first, wrap the second. */
const encode = (v: unknown, inArray = false): unknown => {
  if (Array.isArray(v)) { const a = v.map((x) => encode(x, true)); return inArray ? { __a: a } : a; }
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, encode(x)]));
  return v;
};
const decode = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(decode);
  if (v && typeof v === "object") { const o = v as Record<string, unknown>; if (Array.isArray(o.__a) && Object.keys(o).length === 1) return (o.__a as unknown[]).map(decode); return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, decode(x)])); }
  return v;
};
const clean = <T,>(v: T): T => encode(JSON.parse(JSON.stringify(v))) as T;
const localKey = (name: string, uid: string) => `bhcmo-${name}-${uid}`;
const readLocal = <T,>(k: string): T | null => { try { const r = localStorage.getItem(k); return r ? (JSON.parse(r) as T) : null; } catch { return null; } };

type CollOpts<T> = { idOf: (t: T) => string; ordered?: boolean; maxDocBytes?: number };

/**
 * A per-hotel collection as an array: [items, save(nextItems), state].
 * save() diffs against the current items and writes only what changed, in batches.
 */
export function useHotelCollection<T extends object>(uid: string | undefined, name: string, opts: CollOpts<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<T[]>([]);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const safeId = (t: T) => optsRef.current.idOf(t).replace(/\//g, "_").slice(0, 700);

  useEffect(() => {
    if (!uid) return;
    const fs = getDb();
    if (!fs) {
      const v = readLocal<T[]>(localKey(name, uid)) ?? [];
      current.current = v; setItems(v); setReady(true);
      return;
    }
    let migrated = false;
    return onSnapshot(collection(fs, "hotels", uid, name), (snap) => {
      let list = snap.docs.map((d) => decode(d.data()) as T & { _order?: number });
      if (optsRef.current.ordered) list = list.sort((a, b) => (a._order ?? 0) - (b._order ?? 0));
      const out = list.map(({ _order, ...rest }) => rest as unknown as T); // eslint-disable-line @typescript-eslint/no-unused-vars
      // One-time move of anything saved in this browser before the database existed.
      if (!migrated && snap.empty && !snap.metadata.fromCache) {
        migrated = true;
        const old = readLocal<T[]>(localKey(name, uid));
        if (old?.length) { save(old).then(() => { try { localStorage.removeItem(localKey(name, uid)); } catch {} }); }
      }
      current.current = out; setItems(out); setReady(true);
    }, (e) => { setError(e.message); setReady(true); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, name]);

  const save = useCallback(async (next: T[]) => {
    if (!uid) return false;
    const prev = current.current;
    current.current = next; setItems(next);
    const fs = getDb();
    if (!fs) { try { localStorage.setItem(localKey(name, uid), JSON.stringify(next)); return true; } catch { return false; } }
    const before = new Map(prev.map((t) => [safeId(t), JSON.stringify(t)]));
    const after = new Map(next.map((t, i) => [safeId(t), { t, i }]));
    const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = [];
    for (const [id, { t, i }] of after) {
      const data = clean(optsRef.current.ordered ? { ...t, _order: i } : t);
      const changed = before.get(id) !== JSON.stringify(t) || (optsRef.current.ordered && prev.findIndex((p) => safeId(p) === id) !== i);
      if (!changed) continue;
      if (optsRef.current.maxDocBytes && JSON.stringify(data).length > optsRef.current.maxDocBytes) { setError("That item is too large to save."); return false; }
      ops.push((b) => b.set(doc(fs, "hotels", uid, name, id), data));
    }
    for (const id of before.keys()) if (!after.has(id)) ops.push((b) => b.delete(doc(fs, "hotels", uid, name, id)));
    try {
      for (let i = 0; i < ops.length; i += 400) {
        const b = writeBatch(fs);
        ops.slice(i, i + 400).forEach((op) => op(b));
        await b.commit();
      }
      setError(""); return true;
    } catch (e) {
      setError((e as Error).message); current.current = prev; setItems(prev); return false;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, name]);

  return [items, save, { ready, error }] as const;
}

/** A single per-hotel document (or a field of the hotel document). */
export function useHotelDoc<T extends object>(uid: string | undefined, path: { sub?: [string, string]; field?: string; localName: string }) {
  const [value, setValue] = useState<T | null>(null);
  const [ready, setReady] = useState(false);
  const pathRef = useRef(path);
  pathRef.current = path;

  useEffect(() => {
    if (!uid) return;
    setReady(false);
    const fs = getDb();
    const p = pathRef.current;
    if (!fs) { setValue(readLocal<T>(localKey(p.localName, uid))); setReady(true); return; }
    const ref = p.sub ? doc(fs, "hotels", uid, ...p.sub) : doc(fs, "hotels", uid);
    let migrated = false;
    return onSnapshot(ref, (snap) => {
      const data = decode(snap.data()) as Record<string, unknown> | undefined;
      const v = (p.field ? data?.[p.field] : data) as T | undefined;
      if (!v && !migrated && !snap.metadata.fromCache) {
        migrated = true;
        const old = readLocal<T>(localKey(p.localName, uid));
        if (old) { save(old).then(() => { try { localStorage.removeItem(localKey(p.localName, uid)); } catch {} }); }
      }
      setValue(v ?? null); setReady(true);
    }, () => setReady(true));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, path.localName]);

  const save = useCallback(async (v: T | null) => {
    if (!uid) return;
    setValue(v);
    const fs = getDb();
    const p = pathRef.current;
    if (!fs) { try { if (v) localStorage.setItem(localKey(p.localName, uid), JSON.stringify(v)); else localStorage.removeItem(localKey(p.localName, uid)); } catch {} return; }
    const ref = p.sub ? doc(fs, "hotels", uid, ...p.sub) : doc(fs, "hotels", uid);
    if (!v && !p.field) { await deleteDoc(ref); return; }
    const body = p.field ? { [p.field]: v ? clean(v) : null, updatedAt: new Date().toISOString() } : v ? clean(v) : {};
    await setDoc(ref, body, { merge: !!p.field });
  }, [uid]);

  return { value, ready, save };
}
