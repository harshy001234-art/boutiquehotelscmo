"use client";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/PageHeader";
import Link from "next/link";
import { Notice } from "@/components/Notice";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { AMENITIES, COLLECTIONS, COUNTRIES, FOCUS_STATES, SECTIONS, STATES, contentWords, photoUrl, publishProblems, type Listing } from "@/lib/stays";

/** Shrink a photo in the browser before upload: max 1600px, WebP (JPEG fallback). */
async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  for (const q of [0.82, 0.72, 0.6]) {
    let url = c.toDataURL("image/webp", q);
    if (!url.startsWith("data:image/webp")) url = c.toDataURL("image/jpeg", q);
    if (url.length * 0.75 < 650_000) return url;
  }
  return c.toDataURL("image/jpeg", 0.5);
}

export default function HotelPageEditor() {
  const { user, getToken } = useAuth();
  const [l, setL] = useState<Partial<Listing> | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [uploading, setUploading] = useState<string>("");
  const [upPct, setUpPct] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const api = async (action: string, extra: object = {}) => {
    const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, idToken: await getToken(), ...extra }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Something went wrong.");
    return d;
  };
  useEffect(() => { if (user) api("get").then((d) => setL(d.listing)).catch((e) => setMsg({ t: (e as Error).message, bad: true })); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [user]);
  if (!l) return <p className="muted" style={{ padding: 40 }}>{msg?.t || "Loading…"}</p>;

  const set = (p: Partial<Listing>) => setL({ ...l, ...p });
  const toggle = (k: "collections" | "amenities", v: string, max: number) => {
    const cur = l[k] || [];
    set({ [k]: cur.includes(v) ? cur.filter((x) => x !== v) : cur.length >= max ? cur : [...cur, v] } as Partial<Listing>);
  };
  const save = async (quiet = false) => {
    setBusy("save"); if (!quiet) setMsg(null);
    try { const d = await api("save", { listing: l }); setL(d.listing); if (!quiet) setMsg({ t: d.listing.published ? "Saved. Your page is updated." : "Saved." }); return d.listing as Listing; }
    catch (e) { setMsg({ t: (e as Error).message, bad: true }); return null; } finally { setBusy(""); }
  };
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    if (!l.slug) { const s = await save(true); if (!s) return; }
    let photos = [...(l.photos || [])];
    for (const [i, f] of [...files].entries()) {
      if (photos.length >= 12) { setMsg({ t: "You can add up to 12 photos.", bad: true }); break; }
      setUploading(`Adding photo ${i + 1} of ${files.length}…`); setUpPct((i / files.length) * 100 + 4);
      try { const data = await shrink(f); const p = await api("photo", { data, alt: "" }); photos = [...photos, p]; setL((cur) => ({ ...cur!, photos })); }
      catch (e) { setMsg({ t: (e as Error).message, bad: true }); }
    }
    setUpPct(100); setUploading(""); setTimeout(() => setUpPct(null), 400); if (file.current) file.current.value = "";
  };
  const removePhoto = async (id: string) => { try { const d = await api("removePhoto", { id }); setL({ ...l, photos: d.photos, published: d.published }); } catch (e) { setMsg({ t: (e as Error).message, bad: true }); } };
  const makeCover = (id: string) => { const ph = l.photos || []; const p = ph.find((x) => x.id === id)!; set({ photos: [p, ...ph.filter((x) => x.id !== id)] }); };
  const publish = async (on: boolean) => {
    setBusy("publish"); setMsg(null);
    try { const s = await save(true); if (!s) return false; await api("publish", { on }); setL({ ...s, published: on }); setMsg({ t: on ? "Your page is live." : "Your page is hidden from travelers." }); }
    finally { setBusy(""); }
  };

  const problems = publishProblems(l);
  const words = contentWords(l);
  const live = l.published && l.slug;
  const states = [...FOCUS_STATES.map((c) => STATES.find(([x]) => x === c)!), ...STATES.filter(([c]) => !FOCUS_STATES.includes(c))];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 980 }}>
      <PageHeader kicker="Hotel page" title="Get found by travelers"
        status={<>A free page for <b>{l.name || "your hotel"}</b> on boutiquehotelscmo.com/stays. Travelers book on your site or send an enquiry to your Inbox.</>}
        actions={<><span className="pill" style={{ background: live ? "#e6f2ec" : "#f0eee8", color: live ? "#1e7a46" : "var(--slate)", fontSize: 13, fontWeight: 500 }}>{live ? "● Live" : "Not published"}</span>
          {live && <a href={`/stays/hotel/${l.slug}`} target="_blank" rel="noopener noreferrer" className="btn">View page ↗</a>}</>} />


      <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 style={{ fontSize: 20 }}>The basics</h2>
        <div className="grid-2" style={{ gap: 12 }}>
          <label className="field">Hotel name<input className="input" value={l.name || ""} onChange={(e) => set({ name: e.target.value })} /></label>
          <label className="field">Town<input className="input" value={l.town || ""} onChange={(e) => set({ town: e.target.value })} placeholder="Stowe" /></label>
        </div>
        <div className="grid-2" style={{ gap: 12 }}>
          <label className="field">Country<select className="input" value={l.country || "US"} onChange={(e) => set({ country: e.target.value, ...(e.target.value !== "US" ? { state: "" } : {}) })}>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
          {(l.country || "US") === "US"
            ? <label className="field">State<select className="input" value={l.state || ""} onChange={(e) => set({ state: e.target.value })}><option value="">Choose…</option>{states.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
            : <span />}
        </div>
        <div className="grid-2" style={{ gap: 12 }}>
          <label className="field">Area <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>Optional, e.g. Hudson Valley, Tuscany, Goa</span><input className="input" value={l.area || ""} onChange={(e) => set({ area: e.target.value })} /></label>
        </div>
        <label className="field">One line about your hotel<input className="input" maxLength={120} value={l.tagline || ""} onChange={(e) => set({ tagline: e.target.value })} placeholder="A 12-room lodge at the foot of Mount Mansfield" /></label>
        <label className="field">Description <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>In your own words: the rooms, the setting, what guests love. {(l.description || "").length}/200+</span>
          <textarea className="input" rows={7} value={l.description || ""} onChange={(e) => set({ description: e.target.value })} placeholder="Tell travelers what a stay with you is like." /></label>
        <div className="grid-2" style={{ gap: 12 }}>
          <label className="field" id="booking" style={{ scrollMarginTop: 90 }}>Book direct link <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>Your booking engine</span><input className="input" value={l.bookingUrl || ""} onChange={(e) => set({ bookingUrl: e.target.value })} placeholder="https://yourhotel.com/book" /></label>
          <label className="field">Rooms from ($ per night) <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>Optional, your real lowest rate</span><input className="input" inputMode="numeric" value={l.priceFrom ?? ""} onChange={(e) => set({ priceFrom: Number(e.target.value.replace(/\D/g, "")) || null })} /></label>
        </div>
        <label className="field">Website<input className="input" value={l.website || ""} onChange={(e) => set({ website: e.target.value })} placeholder="https://yourhotel.com" /></label>
      </section>

      <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
          <h2 style={{ fontSize: 20 }}>Tell your story</h2>
          <Strength words={words} />
        </div>
        <p className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>Travelers and Google both reward pages that answer real questions. Write in your own words, as you would to a guest. Every box is optional; leave out what doesn&apos;t apply.</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <b style={{ fontWeight: 500 }}>Highlights <span className="muted" style={{ fontWeight: 400, fontSize: 13 }}>Up to 6 short lines</span></b>
          <div className="grid-2" style={{ gap: 8 }}>
            {Array.from({ length: 6 }).map((_, i) => <input key={i} className="input" style={{ minHeight: 42 }} maxLength={120} value={(l.highlights || [])[i] || ""} placeholder={["Two-minute walk to the river", "Breakfast baked in our kitchen", "Fireplace in every suite", "Dogs welcome", "Hiking from the front door", "Seventy minutes from Grand Central"][i]} onChange={(e) => { const h = [...(l.highlights || [])]; h[i] = e.target.value; set({ highlights: h.slice(0, 6) }); }} aria-label={`Highlight ${i + 1}`} />)}
          </div>
        </div>
        {SECTIONS.map((x) => (
          <label key={x.id} className="field">{x.title} <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>{x.hint}</span>
            <textarea className="input" rows={4} value={l.sections?.[x.id] || ""} onChange={(e) => set({ sections: { ...(l.sections || {}), [x.id]: e.target.value } })} />
          </label>
        ))}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <b style={{ fontWeight: 500 }}>Nearby <span className="muted" style={{ fontWeight: 400, fontSize: 13 }}>Places guests ask about, with how far they are</span></b>
          {[...(l.nearby || []), { name: "", distance: "" }].slice(0, 12).map((n, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 160px 28px", gap: 8 }}>
              <input className="input" style={{ minHeight: 42 }} value={n.name} placeholder="Breakneck Ridge trailhead" onChange={(e) => { const arr = [...(l.nearby || [])]; arr[i] = { ...n, name: e.target.value }; set({ nearby: arr.filter((x) => x.name || x.distance) }); }} aria-label="Place" />
              <input className="input" style={{ minHeight: 42 }} value={n.distance} placeholder="5 min drive" onChange={(e) => { const arr = [...(l.nearby || [])]; arr[i] = { ...n, distance: e.target.value }; set({ nearby: arr.filter((x) => x.name || x.distance) }); }} aria-label="Distance" />
              {i < (l.nearby || []).length ? <button type="button" aria-label="Remove" onClick={() => set({ nearby: (l.nearby || []).filter((_, j) => j !== i) })} style={{ border: 0, background: "none", cursor: "pointer", fontSize: 18 }}>×</button> : <span />}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <b style={{ fontWeight: 500 }}>Questions guests ask <span className="muted" style={{ fontWeight: 400, fontSize: 13 }}>Shown as an FAQ on your page and in Google</span></b>
          {[...(l.faqs || []), { q: "", a: "" }].slice(0, 10).map((f, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", gap: 6, background: "#faf9f5", padding: 12, borderRadius: 12 }}>
              <input className="input" style={{ minHeight: 42 }} value={f.q} placeholder={i === 0 ? "Is there an elevator?" : "Another question"} onChange={(e) => { const arr = [...(l.faqs || [])]; arr[i] = { ...f, q: e.target.value }; set({ faqs: arr.filter((x) => x.q || x.a) }); }} aria-label="Question" />
              <textarea className="input" rows={2} value={f.a} placeholder="Your answer" onChange={(e) => { const arr = [...(l.faqs || [])]; arr[i] = { ...f, a: e.target.value }; set({ faqs: arr.filter((x) => x.q || x.a) }); }} aria-label="Answer" />
              {i < (l.faqs || []).length && <button type="button" className="auth-link" style={{ alignSelf: "flex-start", fontSize: 13 }} onClick={() => set({ faqs: (l.faqs || []).filter((_, j) => j !== i) })}>Remove</button>}
            </div>
          ))}
        </div>
      </section>

      <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
          <h2 style={{ fontSize: 20 }}>Photos <span className="muted" style={{ fontSize: 14, fontWeight: 400 }}>{(l.photos || []).length}/12 · at least 3</span></h2>
          <Button variant="outline" size="sm" progress={upPct} progressLabel="Uploading" disabled={(l.photos || []).length >= 12} disabledReason="12 photos is the most. Remove one to add another." onClick={() => file.current?.click()}>+ Add photos</Button>
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload(e.target.files)} />
        </div>
        <p className="muted" style={{ fontSize: 13 }}>Use photos you own. The first one is your cover. We shrink them for fast loading.</p>
        {(l.photos || []).length ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 10 }}>
            {(l.photos || []).map((p, i) => (
              <figure key={p.id} style={{ margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ position: "relative", aspectRatio: "4 / 3", borderRadius: 12, overflow: "hidden", background: "#f0eee8" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoUrl(l.slug!, p)} alt={p.alt} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  {i === 0 && <span className="pill" style={{ position: "absolute", top: 8, left: 8, background: "#fff", fontSize: 11 }}>Cover</span>}
                </div>
                <input className="input" style={{ minHeight: 34, fontSize: 13 }} value={p.alt} placeholder="Describe the photo" aria-label="Photo description" onChange={(e) => set({ photos: (l.photos || []).map((x) => (x.id === p.id ? { ...x, alt: e.target.value } : x)) })} />
                <span style={{ display: "flex", gap: 10, fontSize: 13 }}>
                  {i > 0 && <button className="auth-link" style={{ fontSize: 13 }} onClick={() => makeCover(p.id)}>Make cover</button>}
                  <button className="auth-link" style={{ fontSize: 13 }} onClick={() => removePhoto(p.id)}>Remove</button>
                </span>
              </figure>
            ))}
          </div>
        ) : <button onClick={() => file.current?.click()} style={{ border: "1.5px dashed #d9d5ca", borderRadius: 16, padding: 32, background: "#faf9f5", cursor: "pointer", font: "inherit", color: "var(--slate)" }}>Click to add photos of your rooms, common areas and surroundings</button>}
      </section>

      <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 style={{ fontSize: 20 }}>What kind of stay <span className="muted" style={{ fontSize: 14, fontWeight: 400 }}>Pick up to 5</span></h2>
        <div className="chips">{COLLECTIONS.map((c) => <button key={c.id} type="button" className="chip-btn" aria-pressed={(l.collections || []).includes(c.id)} onClick={() => toggle("collections", c.id, 5)}>{c.label}</button>)}</div>
        <h2 style={{ fontSize: 20, marginTop: 6 }}>Amenities</h2>
        <div className="chips">{AMENITIES.map((a) => <button key={a} type="button" className="chip-btn" aria-pressed={(l.amenities || []).includes(a)} onClick={() => toggle("amenities", a, 20)} style={{ fontSize: 13 }}>{a}</button>)}</div>
      </section>

      <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
        <h2 style={{ fontSize: 20 }}>Rooms and policies</h2>
        <p className="muted" style={{ fontSize: 14 }}>These come from <Link href="/settings#answers">Hotel profile → Answers for guest emails</Link>, so your page and your email replies always say the same thing.</p>
        {(l.rooms || []).length ? <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>{(l.rooms || []).map((r) => <li key={r.label}>{r.label}{r.detail ? `, ${r.detail}` : ""}{r.price ? ` · from $${r.price}` : ""}</li>)}</ul> : <p className="muted" style={{ fontSize: 14 }}>No room types yet.</p>}
        <span className="muted" style={{ fontSize: 13 }}>{Object.entries(l.policies || {}).filter(([, v]) => v).map(([k]) => k.replace(/([A-Z])/g, " $1").toLowerCase()).join(", ") || "No policies yet"}</span>
      </section>

      <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12, position: "sticky", bottom: 12, zIndex: 5 }}>
        {!l.published && problems.length > 0 && <div style={{ fontSize: 14 }}><b style={{ fontWeight: 500 }}>Before you publish:</b><ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{problems.map((p) => <li key={p} className="muted">{p}</li>)}</ul></div>}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <Button variant="outline" disabled={!!busy && busy !== "save"} onClick={async () => (await save()) ? true : false} loadingLabel="Saving…" successLabel="Saved">Save</Button>
          {l.published
            ? <><a className="btn" href={`/stays/hotel/${l.slug}`} target="_blank" rel="noopener noreferrer">View your page</a><Button variant="quiet" disabled={!!busy} confirm="Tap again to hide it" onClick={() => publish(false)} loadingLabel="Hiding…" successLabel="Hidden" errorText={(e) => `${(e as Error).message || "Couldn't hide it."} Try again.`}>Hide page</Button></>
            : <Button disabled={(!!busy && busy !== "publish") || problems.length > 0} disabledReason={problems.length ? "Fix the items above first." : undefined} onClick={() => publish(true)} loadingLabel="Publishing…" successLabel="Live" errorText={(e) => `${(e as Error).message || "Couldn't publish."} Try again.`}>Publish my page</Button>}
          {msg && <span className={msg.bad ? "error" : "notice"} role="status">{msg.t}</span>}
        </div>
      </section>
    </div>
  );
}

function Strength({ words }: { words: number }) {
  const level = words >= 700 ? { t: "Excellent", c: "var(--forest)", w: 100 } : words >= 400 ? { t: "Good", c: "#2a8a7f", w: 70 } : words >= 200 ? { t: "Getting there", c: "#a0791a", w: 45 } : { t: "Too short", c: "#b4232f", w: 20 };
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13 }} title="Original words on your page. Aim for 700+.">
      <span style={{ width: 120, height: 8, borderRadius: 8, background: "#f0eee8", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${level.w}%`, background: level.c }} /></span>
      <b style={{ fontWeight: 500, color: level.c }}>{level.t}</b><span className="muted">{words} words</span>
    </span>
  );
}
