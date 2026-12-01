"use client";
import { useEffect, useRef, useState } from "react";
import { compressImage, filterCss, newPhoto, presets, type Photo } from "@/lib/photos";

type Props = { photos: Photo[]; onChange: (p: Photo[]) => void; max?: number; hint?: string };

export function PhotoEditor({ photos, onChange, max = 4, hint }: Props) {
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number; w: number; h: number } | null>(null);
  const base = photos[Math.min(sel, photos.length - 1)];
  const i = photos.indexOf(base);
  // Slider and drag moves show at once from local state; the photos are saved once the hand stops,
  // because saving rewrites every photo (large images) and doing that on each move made the sliders stick.
  const [live, setLive] = useState<{ id: string; v: Partial<Photo> } | null>(null);
  const cur = base && live && live.id === base.id ? { ...base, ...live.v } : base;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ photos, onChange, live });
  latest.current = { photos, onChange, live };
  /** The photos with any unsaved slider or drag change applied; clears the pending change. */
  const take = () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const { photos: ps, live: lv } = latest.current;
    if (!lv) return null;
    latest.current.live = null; setLive(null);
    return ps.map((p) => (p.id === lv.id ? { ...p, ...lv.v } : p));
  };
  const flush = () => { const ps = take(); if (ps) latest.current.onChange(ps); };
  useEffect(() => () => flush(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setErr(""); setBusy(true);
    try {
      const room = max - photos.length;
      const list = Array.from(files).filter((f) => f.type.startsWith("image/")).slice(0, Math.max(room, 1));
      if (!list.length) throw new Error("Please choose a JPG, PNG or WebP image.");
      const added = await Promise.all(list.map(async (f) => newPhoto(await compressImage(f))));
      const next = room > 0 ? [...photos, ...added] : [...photos.slice(0, -1), added[0]];
      onChange(next); setSel(next.length - 1);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const set = (patch: Partial<Photo>) => { const ps = take() || photos; onChange(ps.map((p, k) => (k === i ? { ...p, ...patch } : p))); };
  const nudge = (patch: Partial<Photo>) => {
    if (!base) return;
    setLive((l) => {
      const next = { id: base.id, v: { ...(l && l.id === base.id ? l.v : {}), ...patch } };
      latest.current.live = next;
      return next;
    });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 350);
  };
  const slider = (label: string, k: "zoom" | "brightness" | "contrast" | "saturate" | "warmth", min: number, mx: number, step = 0.01) => (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13, color: "var(--slate)" }}>
      <span style={{ display: "flex", justifyContent: "space-between" }}>{label}<span style={{ color: "var(--ink)", fontVariantNumeric: "tabular-nums" }}>{k === "zoom" ? `${cur[k].toFixed(1)}×` : `${Math.round(((cur[k] as number) - (k === "warmth" ? 0 : 1)) * 100)}`}</span></span>
      <input type="range" min={min} max={mx} step={step} value={cur[k] as number} onChange={(e) => nudge({ [k]: Number(e.target.value), ...(k !== "zoom" ? { preset: "custom" } : {}) })} onPointerUp={flush} onKeyUp={flush} onBlur={flush} style={{ accentColor: "#001f1f", width: "100%" }} />
    </label>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      {!cur ? (
        <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
          style={{ border: `1.5px dashed ${over ? "var(--ink)" : "#cfcabe"}`, background: over ? "var(--meadow)" : "#fbfaf6", borderRadius: 18, padding: "26px 18px", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 8, font: "15px var(--sans)", color: "var(--ink)", transition: "background .2s" }}>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="1.8" /><path d="M21 16l-5-5-8 8" /></svg>
          <b style={{ fontWeight: 500 }}>{busy ? "Adding…" : "Add your hotel photo"}</b>
          <span className="muted" style={{ fontSize: 13 }}>{hint ?? "The outside, a room or the view. Drag a file here or tap to choose."}</span>
        </button>
      ) : (
        <>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {photos.map((p, k) => (
              <span key={p.id} style={{ position: "relative" }}>
                <button type="button" onClick={() => { flush(); setSel(k); }} aria-label={`Edit photo ${k + 1}`} aria-pressed={k === i} style={{ width: 58, height: 58, borderRadius: 12, overflow: "hidden", padding: 0, border: 0, cursor: "pointer", boxShadow: k === i ? "0 0 0 2px #fff, 0 0 0 4px var(--ink)" : "none" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", filter: filterCss(p) }} />
                </button>
                <span style={{ position: "absolute", left: 4, bottom: 4, background: "rgba(0,31,31,.78)", color: "#fff", fontSize: 10, borderRadius: 6, padding: "1px 5px" }}>{k === 0 ? "Main" : k + 1}</span>
                <button type="button" aria-label={`Remove photo ${k + 1}`} onClick={() => { const ps = take() || photos; onChange(ps.filter((_, j) => j !== k)); setSel(0); }} style={{ position: "absolute", top: -7, right: -7, width: 22, height: 22, borderRadius: "50%", border: 0, background: "var(--ink)", color: "#fff", fontSize: 13, lineHeight: "22px", cursor: "pointer" }}>×</button>
              </span>
            ))}
            {photos.length < max && <button type="button" onClick={() => input.current?.click()} aria-label="Add another photo" style={{ width: 58, height: 58, borderRadius: 12, border: "1.5px dashed #cfcabe", background: "#fbfaf6", cursor: "pointer", fontSize: 22, color: "var(--lichen)" }}>{busy ? "…" : "+"}</button>}
          </div>
          <div
            onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); drag.current = { x: e.clientX, y: e.clientY, px: cur.x, py: cur.y, w: r.width, h: r.height }; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={(e) => { const d = drag.current; if (!d) return; const k = 100 / cur.zoom; nudge({ x: Math.max(0, Math.min(100, d.px - ((e.clientX - d.x) / d.w) * k * 1.4)), y: Math.max(0, Math.min(100, d.py - ((e.clientY - d.y) / d.h) * k * 1.4)) }); }}
            onPointerUp={() => { drag.current = null; flush(); }} onPointerCancel={() => { drag.current = null; flush(); }}
            style={{ position: "relative", width: "100%", paddingTop: "66.6%", overflow: "hidden", borderRadius: 14, cursor: "grab", touchAction: "none", background: "#eee" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cur.src} alt="Photo being edited" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: `${cur.x}% ${cur.y}%`, transform: `scale(${cur.zoom})`, transformOrigin: `${cur.x}% ${cur.y}%`, filter: filterCss(cur), userSelect: "none" }} />
            <span style={{ position: "absolute", left: 10, bottom: 10, background: "rgba(0,0,0,.55)", color: "#fff", fontSize: 12, borderRadius: 20, padding: "4px 10px", pointerEvents: "none" }}>✥ Drag to reposition</span>
          </div>
          <div className="chips" role="group" aria-label="Filters">
            {presets.map((pr) => (
              <button key={pr.id} type="button" aria-pressed={cur.preset === pr.id} onClick={() => set({ ...pr.v, preset: pr.id })} style={{ border: 0, background: "none", padding: 0, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, font: "12px var(--sans)", color: cur.preset === pr.id ? "var(--ink)" : "var(--lichen)", fontWeight: cur.preset === pr.id ? 600 : 400 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cur.src} alt="" style={{ width: 52, height: 52, borderRadius: 10, objectFit: "cover", filter: filterCss({ ...cur, ...pr.v }), boxShadow: cur.preset === pr.id ? "0 0 0 2px var(--ink)" : "none" }} />
                {pr.name}
              </button>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px 16px" }}>
            {slider("Zoom", "zoom", 1, 3)}
            {slider("Brightness", "brightness", 0.6, 1.4)}
            {slider("Contrast", "contrast", 0.6, 1.4)}
            {slider("Saturation", "saturate", 0, 1.6)}
            {slider("Warmth", "warmth", 0, 1)}
            <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
              <button type="button" className="btn btn-o btn-sm" onClick={() => set({ ...presets[0].v, preset: "original", zoom: 1, x: 50, y: 50 })} style={{ padding: "0 14px" }}>Reset</button>
              {i > 0 && <button type="button" className="btn btn-o btn-sm" onClick={() => { const ps = take() || photos; const m = ps.find((p) => p.id === base.id)!; onChange([m, ...ps.filter((p) => p.id !== base.id)]); setSel(0); }} style={{ padding: "0 14px" }}>Make main</button>}
            </div>
          </div>
        </>
      )}
      {err && <p className="error" role="alert">{err}</p>}
    </div>
  );
}
