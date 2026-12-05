"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { firebaseEnabled, getFirebaseAuth } from "./firebase";

/*
 * Each hotel's data lives under hotels/{uid} in our database:
 *   hotels/{uid}                 { profile, updatedAt }
 *   hotels/{uid}/guests/{email}  Guest
 *   hotels/{uid}/campaigns/{id}  Campaign
 *   hotels/{uid}/photos/{id}     Photo (+ order)
 *   hotels/{uid}/private/brevo   own Brevo connection (optional)
 * The browser never talks to the database directly: every read and write goes through /api/data,
 * which checks the login and only allows the hotel's own tree. Changes from elsewhere (the server,
 * another tab) show up within half a minute, and at once when the tab comes back into view.
 * In demo mode (no accounts) the same hooks fall back to this browser's localStorage.
 */

const localKey = (name: string, uid: string) => `bhcmo-${name}-${uid}`;
const readLocal = <T,>(k: string): T | null => { try { const r = localStorage.getItem(k); return r ? (JSON.parse(r) as T) : null; } catch { return null; } };
const clean = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

async function call<T>(body: object): Promise<T> {
  const idToken = await getFirebaseAuth()?.currentUser?.getIdToken().catch(() => null);
  const r = await fetch("/api/data", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken, ...body }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: string }).error || "Couldn't reach the database.");
  return j as T;
}

/* One shared copy per path: every hook on the same path shares one request and hears every change. */
type Entry = { value: unknown; at: number; subs: Set<(v: unknown) => void>; inflight?: Promise<unknown> };
const cache = new Map<string, Entry>();
const entry = (key: string) => { let e = cache.get(key); if (!e) { e = { value: undefined, at: 0, subs: new Set() }; cache.set(key, e); } return e; };
const publish = (key: string, v: unknown) => { const e = entry(key); e.value = v; e.at = Date.now(); e.subs.forEach((f) => f(v)); };
async function load(key: string, kind: "get" | "list", path: string, maxAge: number) {
  const e = entry(key);
  if (e.value !== undefined && Date.now() - e.at < maxAge) return e.value;
  e.inflight ||= call<{ data?: unknown; docs?: { id: string; data: unknown }[] }>({ op: kind, path })
    .then((r) => { const v = kind === "get" ? r.data ?? null : r.docs || []; publish(key, v); return v; })
    .finally(() => { e.inflight = undefined; });
  return e.inflight;
}
/** Refresh while visible: every 30 seconds, and straight away when the tab comes back. */
function useLive(refresh: (force: boolean) => void, on: boolean, freshOnFocus = false) {
  useEffect(() => {
    if (!on) return;
    const tick = () => { if (document.visibilityState === "visible") refresh(true); };
    const t = setInterval(tick, 30_000);
    const back = () => { if (document.visibilityState === "visible") refresh(freshOnFocus); };
    window.addEventListener("focus", back); document.addEventListener("visibilitychange", back);
    return () => { clearInterval(t); window.removeEventListener("focus", back); document.removeEventListener("visibilitychange", back); };
  }, [refresh, on, freshOnFocus]);
}

type CollOpts<T> = { idOf: (t: T) => string; ordered?: boolean; maxDocBytes?: number; freshOnFocus?: boolean };

/**
 * A per-hotel collection as an array: [items, save(nextItems), state].
 * save() diffs against the current items and writes only what changed.
 */
export function useHotelCollection<T extends object>(uid: string | undefined, name: string, opts: CollOpts<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<T[]>([]);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const safeId = (t: T) => optsRef.current.idOf(t).replace(/\//g, "_").slice(0, 700);
  const path = uid ? `hotels/${uid}/${name}` : "";
  const key = `list:${path}`;

  const show = useCallback((docs: unknown) => {
    let list = ((docs as { id: string; data: T & { _order?: number } }[]) || []).map((d) => d.data);
    if (optsRef.current.ordered) list = list.sort((a, b) => (a._order ?? 0) - (b._order ?? 0));
    const out = list.map(({ _order, ...rest }) => rest as unknown as T); // eslint-disable-line @typescript-eslint/no-unused-vars
    current.current = out; setItems(out); setReady(true);
  }, []);

  const refresh = useCallback((force: boolean) => {
    if (!path) return;
    load(key, "list", path, force ? 0 : 10_000).then((v) => { setError(""); show(v); }).catch((e) => { setError((e as Error).message); setReady(true); });
  }, [key, path, show]);

  useEffect(() => {
    if (!uid) return;
    if (!firebaseEnabled) {
      const v = readLocal<T[]>(localKey(name, uid)) ?? [];
      current.current = v; setItems(v); setReady(true);
      return;
    }
    const e = entry(key);
    e.subs.add(show);
    if (e.value !== undefined) show(e.value);
    refresh(false);
    return () => { e.subs.delete(show); };
  }, [uid, name, key, show, refresh]);
  useLive(refresh, !!uid && firebaseEnabled, opts.freshOnFocus);

  const save = useCallback(async (next: T[]) => {
    if (!uid) return false;
    const prev = current.current;
    current.current = next; setItems(next);
    if (!firebaseEnabled) { try { localStorage.setItem(localKey(name, uid), JSON.stringify(next)); return true; } catch { return false; } }
    const before = new Map(prev.map((t) => [safeId(t), JSON.stringify(t)]));
    const after = new Map(next.map((t, i) => [safeId(t), { t, i }]));
    const writes: { path: string; data?: object; del?: boolean }[] = [];
    for (const [id, { t, i }] of after) {
      const data = clean(optsRef.current.ordered ? { ...t, _order: i } : t);
      const changed = before.get(id) !== JSON.stringify(t) || (optsRef.current.ordered && prev.findIndex((p) => safeId(p) === id) !== i);
      if (!changed) continue;
      if (optsRef.current.maxDocBytes && JSON.stringify(data).length > optsRef.current.maxDocBytes) { setError("That item is too large to save."); return false; }
      writes.push({ path: `${path}/${id}`, data });
    }
    for (const id of before.keys()) if (!after.has(id)) writes.push({ path: `${path}/${id}`, del: true });
    try {
      for (let i = 0; i < writes.length; i += 400) await call({ op: "write", writes: writes.slice(i, i + 400) });
      // Every other hook on this list sees the change at once.
      publish(key, next.map((t, i) => ({ id: safeId(t), data: optsRef.current.ordered ? { ...t, _order: i } : t })));
      setError(""); return true;
    } catch (e) {
      setError((e as Error).message); current.current = prev; setItems(prev); return false;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, name, path, key]);

  return [items, save, { ready, error }] as const;
}

/** A single per-hotel document (or a field of the hotel document). */
export function useHotelDoc<T extends object>(uid: string | undefined, where: { sub?: [string, string]; field?: string; localName: string }) {
  const [value, setValue] = useState<T | null>(null);
  const [ready, setReady] = useState(false);
  const whereRef = useRef(where);
  whereRef.current = where;
  const path = uid ? (where.sub ? `hotels/${uid}/${where.sub.join("/")}` : `hotels/${uid}`) : "";
  const key = `get:${path}`;

  const show = useCallback((data: unknown) => {
    const d = data as Record<string, unknown> | null;
    const f = whereRef.current.field;
    setValue(((f ? d?.[f] : d) as T | undefined) ?? null); setReady(true);
  }, []);
  const refresh = useCallback((force: boolean) => {
    if (!path) return;
    load(key, "get", path, force ? 0 : 10_000).then(show).catch(() => setReady(true));
  }, [key, path, show]);

  useEffect(() => {
    if (!uid) return;
    setReady(false);
    if (!firebaseEnabled) { setValue(readLocal<T>(localKey(whereRef.current.localName, uid))); setReady(true); return; }
    const e = entry(key);
    e.subs.add(show);
    if (e.value !== undefined) show(e.value);
    refresh(false);
    return () => { e.subs.delete(show); };
  }, [uid, key, show, refresh]);
  useLive(refresh, !!uid && firebaseEnabled);

  const save = useCallback(async (v: T | null) => {
    if (!uid) return;
    setValue(v);
    const w = whereRef.current;
    if (!firebaseEnabled) { try { if (v) localStorage.setItem(localKey(w.localName, uid), JSON.stringify(v)); else localStorage.removeItem(localKey(w.localName, uid)); } catch {} return; }
    if (!v && !w.field) { await call({ op: "write", writes: [{ path, del: true }] }); publish(key, null); return; }
    const body = w.field ? { [w.field]: v ? clean(v) : null, updatedAt: new Date().toISOString() } : v ? clean(v) : {};
    await call({ op: "write", writes: [{ path, data: body, merge: !!w.field }] });
    const prev = (entry(key).value as Record<string, unknown> | null) || {};
    publish(key, w.field ? { ...prev, ...body } : body);
  }, [uid, path, key]);

  return { value, ready, save };
}
