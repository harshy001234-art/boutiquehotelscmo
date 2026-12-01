"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { HotelBrand } from "@/components/EmailLetter";
import type { Photo } from "@/lib/photos";
import { sampleFor } from "@/lib/templateSamples";
import type { LetterContent } from "@/components/EmailLetter";
import { categories, fonts, photoSlots, templateById, templates, type Template } from "@/lib/templates";
import { TextEditor } from "./TextEditor";
import { PhotoEditor } from "./PhotoEditor";
import { TemplateEmail } from "./TemplateEmail";

export function TemplateThumb({ t, photos, fontId, brand, active, inUse, onClick, width = 150, hideName }: { t: Template; photos?: Photo[]; fontId?: string; brand?: HotelBrand; active?: boolean; inUse?: boolean; onClick?: () => void; width?: number; hideName?: boolean }) {
  const s = sampleFor(t, brand);
  const scale = width / 600;
  return (
    <button type="button" onClick={onClick} aria-pressed={active} aria-label={`${t.name} design${inUse ? ", in use" : ""}`} data-template={t.id} className="tpl-thumb"
      style={{ flex: "none", width, border: 0, background: "none", padding: 0, cursor: "pointer", display: "flex", flexDirection: "column", gap: 8, textAlign: "left", font: "inherit", color: "var(--ink)" }}>
      <span style={{ display: "block", width, height: width * 1.42, borderRadius: 14, overflow: "hidden", background: t.p.page, boxShadow: active ? "0 0 0 2px #f7f6f2, 0 0 0 4px #001f1f" : "0 1px 2px rgba(0,0,0,.06), 0 6px 18px rgba(0,31,31,.08)", transition: "box-shadow .2s, transform .25s", transform: active ? "translateY(-3px)" : "none", position: "relative" }}>
        <span style={{ position: "absolute", top: 0, left: 0, width: 600, transform: `scale(${scale})`, transformOrigin: "top left", pointerEvents: "none" }} aria-hidden>
          <TemplateEmail t={t} c={s.content} brand={s.brand} photos={photos} fontId={fontId} uid={`th-${t.id}`} />
        </span>
      </span>
      {inUse && <span className="tpl-inuse" aria-hidden>In use</span>}
      {!hideName && <span style={{ fontSize: 13, fontWeight: active ? 600 : 500, paddingLeft: 2 }}>{t.name}</span>}
    </button>
  );
}

type StudioProps = {
  variant: "landing" | "app";
  brand?: HotelBrand;
  photos?: Photo[];
  onPhotos?: (p: Photo[]) => void;
  initialId?: string;
  initialFont?: string;
  /** The design the hotel uses now: marked "In use", and its button says so. */
  currentId?: string;
  currentFont?: string;
  onUse: (t: Template, fontId?: string, content?: LetterContent) => void | Promise<unknown>;
  useLabel?: string;
  onClose?: () => void;
};

export function TemplateStudio({ variant, brand, photos: extPhotos, onPhotos, initialId, initialFont, currentId, currentFont, onUse, useLabel, onClose }: StudioProps) {
  const [cat, setCat] = useState<(typeof categories)[number]>("All");
  const [id, setId] = useState(initialId && templateById(initialId)?.id === initialId ? initialId : templates[0].id);
  const [fontId, setFontId] = useState<string | undefined>(initialFont);
  const [using, setUsing] = useState<"" | "busy" | "error">("");
  const [view, setView] = useState<"desktop" | "mobile">("desktop");
  const [localPhotos, setLocalPhotos] = useState<Photo[]>([]);
  const photos = extPhotos ?? localPhotos;
  const setPhotos = onPhotos ?? setLocalPhotos;
  const strip = useRef<HTMLDivElement>(null);
  const previewTop = useRef<HTMLDivElement>(null);

  const list = useMemo(() => (cat === "All" ? templates : templates.filter((t) => t.category === cat)), [cat]);
  const t = templateById(id);
  const [edits, setEdits] = useState<Record<string, LetterContent>>({});
  const [editOpen, setEditOpen] = useState(false);
  const base = sampleFor(t, brand);
  const s = { ...base, content: edits[t.id] ?? base.content };
  const idx = templates.indexOf(t);
  const go = (d: number) => { const n = templates[(idx + d + templates.length) % templates.length]; setId(n.id); setFontId(undefined); };

  useEffect(() => {
    const el = strip.current?.querySelector(`[data-template="${id}"]`) as HTMLElement | null;
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    const top = previewTop.current?.parentElement?.getBoundingClientRect().top ?? 0;
    if (top < 0) previewTop.current?.parentElement?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [id]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      // Arrow keys belong to the field you're typing in, not the design picker.
      if ((e.target as HTMLElement)?.closest?.("input,textarea,select,[contenteditable=true]")) return;
      if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end", justifyContent: "space-between" }}>
        {variant === "landing" ? <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span className="badge">{templates.length} designs<span className="dot">✦</span></span>
          <h2 style={{ fontSize: "clamp(30px,4vw,46px)", lineHeight: 1.02, letterSpacing: "-0.02em" }}>{variant === "landing" ? "Emails your guests will actually open" : "Choose a design"}</h2>
          <p className="muted" style={{ maxWidth: 560 }}>{variant === "landing" ? "Ten layouts, thirty looks. Add your own photo and pick a font to see it as yours. Sample hotels shown." : "Every design uses your hotel name, address and photos. Change the font any time."}</p>
        </div> : <span className="muted" style={{ fontSize: 14 }}>{templates.length} designs · your name, address and photos in every one</span>}
        <div className="chips" role="group" aria-label="Filter designs">
          {categories.map((c) => <button key={c} type="button" className="chip-btn chip-dark" aria-pressed={cat === c} onClick={() => setCat(c)}>{c} <span style={{ opacity: 0.55 }}>{c === "All" ? templates.length : templates.filter((x) => x.category === c).length}</span></button>)}
        </div>
      </div>

      <div ref={strip} className="thumb-strip" style={{ display: "flex", gap: 16, overflowX: "auto", padding: "8px 4px 12px", scrollSnapType: "x proximity" }}>
        {list.map((x) => <div key={x.id} style={{ scrollSnapAlign: "center", flex: "none" }}><TemplateThumb t={x} photos={photos} brand={brand} active={x.id === id} inUse={x.id === currentId} onClick={() => { setId(x.id); setFontId(x.id === currentId ? currentFont : undefined); }} /></div>)}
      </div>

      <div className="studio-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0,1.5fr) minmax(300px,1fr)", gap: 24, alignItems: "start" }}>
        <section style={{ background: "#fff", borderRadius: 24, boxShadow: "0 1px 2px rgba(0,0,0,.05), 0 20px 50px rgba(0,31,31,.10)", overflow: "hidden" }} aria-label="Preview">
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderBottom: "1px solid #eeebe4", flexWrap: "wrap" }}>
            <span style={{ display: "flex", gap: 6 }} aria-hidden>{["#ff5f57", "#febc2e", "#28c840"].map((c) => <i key={c} style={{ width: 11, height: 11, borderRadius: "50%", background: c }} />)}</span>
            <span style={{ flex: 1, minWidth: 160, fontSize: 13, lineHeight: 1.35 }}><b style={{ fontWeight: 600 }}>{s.brand.name}</b> <span className="muted">· {s.content.subject}</span></span>
            <div className="chips" role="group" aria-label="Preview size">
              {(["desktop", "mobile"] as const).map((v) => <button key={v} type="button" className="chip-btn chip-dark" aria-pressed={view === v} onClick={() => setView(v)} style={{ fontSize: 12, textTransform: "capitalize" }}>{v}</button>)}
            </div>
          </div>
          <div ref={previewTop} style={{ background: t.p.page }}>
            <div key={`${id}-${fontId}`} className="fade-up" style={{ maxWidth: view === "mobile" ? 380 : 640, margin: "0 auto", transition: "max-width .35s ease" }}>
              <TemplateEmail t={t} c={s.content} brand={s.brand} photos={photos} fontId={fontId} uid={`pv-${t.id}`} />
            </div>
          </div>
        </section>

        <aside className="studio-aside" style={{ display: "flex", flexDirection: "column", gap: 16, position: "sticky", top: 84 }}>
          <div className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <span className="label">{t.category} · {idx + 1} of {templates.length}</span>
              <span style={{ display: "flex", gap: 6 }}>
                <button type="button" className="icon-btn" aria-label="Previous design" onClick={() => go(-1)} style={{ border: "1px solid #e6e2d8", borderRadius: "50%", width: 36, height: 36 }}>←</button>
                <button type="button" className="icon-btn" aria-label="Next design" onClick={() => go(1)} style={{ border: "1px solid #e6e2d8", borderRadius: "50%", width: 36, height: 36 }}>→</button>
              </span>
            </div>
            <h3 style={{ fontSize: 26, lineHeight: 1.1, fontWeight: 500, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>{t.name}{t.id === currentId && <span className="tpl-inuse static">In use</span>}</h3>
            <p className="muted" style={{ fontSize: 15 }}>{t.mood}</p>
            <div style={{ display: "flex", gap: 6 }} aria-label="Colours">{[t.p.accent, t.p.ink, t.p.paper, t.p.soft, t.p.far].map((c, i) => <span key={i} style={{ width: 22, height: 22, borderRadius: "50%", background: c, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.1)" }} />)}</div>
          </div>

          <div className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 12 }}>
            <span className="label">Font</span>
            <div className="chips" role="group" aria-label="Font">
              {fonts.map((f) => {
                const on = (fontId ?? t.font) === f.id;
                return <button key={f.id} type="button" aria-pressed={on} onClick={() => setFontId(f.id === t.font ? undefined : f.id)} style={{ border: `1.5px solid ${on ? (variant === "landing" ? "var(--ink)" : "var(--teal)") : "#e6e2d8"}`, background: on ? (variant === "landing" ? "var(--meadow)" : "#f0f7f5") : "#fff", borderRadius: 12, padding: "8px 12px", cursor: "pointer", fontFamily: f.head, fontSize: 17, color: "var(--ink)", textTransform: f.caps ? "uppercase" : "none" }}>{f.name}{f.id === t.font && <span style={{ fontFamily: "var(--sans)", fontSize: 10, marginLeft: 6, color: "var(--lichen)", textTransform: "none" }}>default</span>}</button>;
              })}
            </div>
          </div>

          <div className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 12 }}>
            <span className="label" style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>{variant === "landing" ? "Try it with your photos" : "Your photos"}<span style={{ textTransform: "none", letterSpacing: 0 }}>This design shows {photoSlots(t)} photo{photoSlots(t) > 1 ? "s" : ""}{photos.length ? ` · ${photos.length} added` : ""}</span></span>
            <PhotoEditor photos={photos} onChange={setPhotos} hint={variant === "landing" ? "See the design with your own hotel. Your photo stays in this browser." : undefined} />
          </div>

          {variant === "landing" && <div className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 12 }}>
            <button type="button" onClick={() => setEditOpen((o) => !o)} aria-expanded={editOpen} style={{ border: 0, background: "none", padding: 0, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", font: "inherit", color: "var(--ink)" }}>
              <span className="label">Edit the text</span><span style={{ fontSize: 18, transform: editOpen ? "rotate(45deg)" : "none", transition: "transform .2s" }}>+</span>
            </button>
            {editOpen && <TextEditor c={s.content} onChange={(c) => setEdits({ ...edits, [t.id]: c })} onReset={edits[t.id] ? () => { const n = { ...edits }; delete n[t.id]; setEdits(n); } : undefined} />}
          </div>}
          {variant === "app" && <p className="muted" style={{ fontSize: 13, margin: 0 }}>The sample text is only a preview. You write the real email in the next step.</p>}

          <button type="button" className="btn" style={{ minHeight: variant === "landing" ? 54 : 46 }} disabled={using === "busy"} aria-busy={using === "busy"}
            onClick={async () => {
              setUsing("busy");
              try { await onUse(t, fontId, edits[t.id]); setUsing(""); } catch { setUsing("error"); }
            }}>
            {using === "busy" ? "Saving…" : variant === "landing" ? "Start free with this design →" : useLabel ?? (t.id === currentId && (fontId ?? undefined) === (currentFont ?? undefined) ? "Write an email with it →" : "Use this design →")}
          </button>
          {using === "error" && <p className="error" role="alert" style={{ margin: 0 }}>Couldn&apos;t save your design. Check your connection and try again.</p>}
        </aside>
      </div>
    </div>
  );
}
