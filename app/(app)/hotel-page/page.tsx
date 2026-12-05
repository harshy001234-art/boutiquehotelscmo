"use client";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/PageHeader";
import { useUnsaved } from "@/lib/useUnsaved";
import { useProfile } from "@/lib/profile";
import { fmtMoney, fromPrice, roomList } from "@/lib/rooms";
import Link from "next/link";
import { Notice } from "@/components/Notice";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";
import { inSetupFocus, leaveSetupFocus } from "@/lib/setupFocus";
import { RoomsSetup } from "@/components/HotelSetup";
import type { HotelProfile } from "@/lib/profile";
import { AMENITIES, COLLECTIONS, COUNTRIES, FOCUS_STATES, MIN_HOTEL_PHOTOS, SECTIONS, STATES, contentWords, photoUrl, publishProblems, type Listing } from "@/lib/stays";
import { PhotoRequirement } from "@/components/PhotoRequirement";
import { forgetDemand } from "@/lib/useDemand";

import { shrinkHotelPhoto } from "@/lib/shrinkHotelPhoto";

export default function HotelPageEditor() {
  const router = useRouter();
  const [roomsEdit, setRoomsEdit] = useState<HotelProfile | null>(null);
  const { user, getToken } = useAuth();
  const [l, setL0] = useState<Partial<Listing> | null>(null);
  const [savedL, setSavedL] = useState("");
  const setL: typeof setL0 = (v) => setL0(v);
  const { profile, save: saveProfile } = useProfile(user?.uid);
  const [drag, setDrag] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [uploading, setUploading] = useState<string>("");
  const [upPct, setUpPct] = useState<number | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const [dropOver, setDropOver] = useState(false);
  const [loadErr, setLoadErr] = useState("");
  const [tries, setTries] = useState(0);
  const file = useRef<HTMLInputElement>(null);

  const api = async (action: string, extra: object = {}) => {
    const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, idToken: await getToken(), ...extra }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Something went wrong.");
    return d;
  };
  useEffect(() => { if (user) { setLoadErr(""); api("get").then((d) => { setL(d.listing); setSavedL(JSON.stringify(d.listing)); }).catch((e) => setLoadErr((e as Error).message || "Couldn't load your page.")); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [user, tries]);
  const listingReady = !!l;
  useEffect(() => {
    if (listingReady && window.location.hash === "#booking") document.getElementById("booking")?.scrollIntoView({ block: "start" });
  }, [listingReady]);
  // Success messages fade after a few seconds; errors stay until the next action.
  useEffect(() => { if (!msg || msg.bad) return; const t = setTimeout(() => setMsg(null), 4000); return () => clearTimeout(t); }, [msg]);
  // Ctrl/Cmd + S saves, like any editor.
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (!busy) saveRef.current(); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [busy]);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(null), 4000); return () => clearTimeout(t); }, [armed]);
  const dirty = !!l && !!savedL && JSON.stringify(l) !== savedL;
  const guard = useUnsaved(dirty, async () => { const r = await saveRef.current(true); return !!r; });
  const saveRef = useRef<(q?: boolean) => Promise<Listing | null>>(async () => null);
  if (!l) return loadErr ? (
    <div className="card hp-loaderr" role="alert"><b>Couldn&apos;t load your hotel page</b><span>{loadErr}</span><button type="button" className="btn btn-teal btn-sm" onClick={() => setTries((n) => n + 1)}>Try again</button></div>
  ) : (
    <div className="hp" aria-busy="true">
      <div className="hp-skh"><span className="ov-sk" style={{ width: 90, height: 12 }} /><span className="ov-sk" style={{ width: 300, height: 36 }} /><span className="ov-sk" style={{ width: 380, height: 16 }} /></div>
      <div className="hp-wrap"><div className="hp-main">{[260, 300, 180].map((h, i) => <span key={i} className="ov-sk" style={{ height: h, borderRadius: 16 }} />)}</div><aside className="hp-side"><span className="ov-sk" style={{ height: 300, borderRadius: 16 }} /><span className="ov-sk" style={{ height: 260, borderRadius: 16 }} /></aside></div>
    </div>
  );

  const set = (p: Partial<Listing>) => setL({ ...l, ...p });
  const toggle = (k: "collections" | "amenities", v: string, max: number) => {
    const cur = l[k] || [];
    set({ [k]: cur.includes(v) ? cur.filter((x) => x !== v) : cur.length >= max ? cur : [...cur, v] } as Partial<Listing>);
  };
  const save = async (quiet = false) => {
    setBusy("save"); if (!quiet) setMsg(null);
    const setupPrice = fromPrice(profile?.kb);
    const out = setupPrice ? { ...l, priceFrom: setupPrice } : l;
    try { const d = await api("save", { listing: out }); forgetDemand(); setL(d.listing);
      if (profile && ((out.bookingUrl || "") !== (profile.bookingUrl || "") || (out.website || "") !== (profile.website || ""))) saveProfile({ ...profile, bookingUrl: out.bookingUrl || "", website: out.website || "" }); setSavedL(JSON.stringify(d.listing)); if (!quiet) setMsg({ t: d.listing.published ? "Saved. Your page is updated." : "Saved." }); return d.listing as Listing; }
    catch (e) { setMsg({ t: (e as Error).message, bad: true }); return null; } finally { setBusy(""); }
  };
  saveRef.current = save;
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    if (!l.slug) { const s = await save(true); if (!s) return; }
    let photos = [...(l.photos || [])];
    const ok = [...files].filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type));
    if (ok.length < files.length) setMsg({ t: `${files.length - ok.length} file${files.length - ok.length === 1 ? " isn't" : "s aren't"} a JPG, PNG or WebP photo and ${files.length - ok.length === 1 ? "was" : "were"} skipped. iPhone HEIC photos: export as JPG first.`, bad: true });
    if (!ok.length) return;
    for (const [i, f] of ok.entries()) {
      if (photos.length >= 12) { setMsg({ t: "You can add up to 12 photos.", bad: true }); break; }
      setUploading(`Adding photo ${i + 1} of ${ok.length}…`); setUpPct((i / ok.length) * 100 + 4);
      try { const data = await shrinkHotelPhoto(f); const p = await api("photo", { data, alt: "" }); photos = [...photos, p]; setL((cur) => ({ ...cur!, photos })); const ph = photos; setSavedL((prev) => (prev ? JSON.stringify({ ...JSON.parse(prev), photos: ph }) : prev)); }
      catch (e) { setMsg({ t: (e as Error).message, bad: true }); }
    }
    setUpPct(100); setUploading(""); setTimeout(() => setUpPct(null), 400); if (file.current) file.current.value = "";
  };
  const removePhoto = async (id: string) => { try { const d = await api("removePhoto", { id }); setL({ ...l, photos: d.photos, published: d.published }); setSavedL((prev) => (prev ? JSON.stringify({ ...JSON.parse(prev), photos: d.photos, published: d.published }) : prev)); } catch (e) { setMsg({ t: (e as Error).message, bad: true }); } };
  const move = (id: string, by: -1 | 1) => { const ph = [...(l.photos || [])]; const i = ph.findIndex((x) => x.id === id), j = i + by; if (j < 0 || j >= ph.length) return; [ph[i], ph[j]] = [ph[j], ph[i]]; set({ photos: ph }); };
  const makeCover = (id: string) => { const ph = l.photos || []; const p = ph.find((x) => x.id === id)!; set({ photos: [p, ...ph.filter((x) => x.id !== id)] }); };
  const publish = async (on: boolean) => {
    setBusy("publish"); setMsg(null);
    try { const s = await save(true); if (!s) return false; await api("publish", { on }); forgetDemand(); setL({ ...s, published: on }); setSavedL(JSON.stringify({ ...s, published: on }));
      // Came here from setup: once live, carry on with setup (events are found next).
      if (on && inSetupFocus()) { setMsg({ t: "Your page is live. Taking you back to setup…" }); setTimeout(() => { leaveSetupFocus(); router.push("/welcome"); }, 1400); }
      else setMsg({ t: on ? "Your page is live." : "Your page is hidden from travelers." }); }
    finally { setBusy(""); }
  };

  const badUrl = (u?: string) => !!u && !/^https?:\/\/[^\s.]+\.[^\s]{2,}/i.test(u.trim());
  const jumpTo = (id: string) => {
    const section = document.getElementById(id);
    if (!section) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "center" });
    const target = section.matches("input,textarea,button,summary") ? section : section.querySelector<HTMLElement>("input:not([type=file]),textarea,button:not([disabled]),summary");
    target?.focus({ preventScroll: true });
  };
  const setupFrom = fromPrice(profile?.kb);
  const problems = publishProblems(l);
  const photoCount = (l.photos || []).length;
  const words = contentWords(l);
  const live = l.published && l.slug;
  const states = [...FOCUS_STATES.map((c) => STATES.find(([x]) => x === c)!), ...STATES.filter(([c]) => !FOCUS_STATES.includes(c))];

  const nOpt = (l.highlights || []).filter(Boolean).length + Object.values(l.sections || {}).filter(Boolean).length + (l.nearby || []).length + (l.faqs || []).length;
  return (
    <div className="hp">
      <PageHeader kicker="Hotel page" title={l.name || "Your hotel"}
        status={<span className="hp-status"><span className={live ? "hp-live on" : "hp-live"}><i />{live ? "Live" : "Not published"}</span>{live && <span className="hp-url">boutiquehotelscmo.com/stays/hotel/{l.slug}<button type="button" className="hp-copy" onClick={async () => { try { await navigator.clipboard.writeText(`https://boutiquehotelscmo.com/stays/hotel/${l.slug}`); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {} }} aria-live="polite">{copied ? "Copied" : "Copy link"}</button></span>}</span>}
        actions={live ? <a href={`/stays/hotel/${l.slug}?from=studio&back=/hotel-page`} target="_blank" rel="noopener noreferrer" className="btn btn-o btn-sm">View page ↗</a> : undefined} />

      <div className="hp-wrap">
      <div className="hp-main">
      <section id="hotel-basics" className="card hp-card">
        <div className="hp-h"><h2>Basics</h2><p>What travellers see first.</p></div>
        <div className="hp-grid">
          <label className="field">Hotel name<input className="input" value={l.name || ""} onChange={(e) => set({ name: e.target.value })} /></label>
          <label className="field">Town<input className="input" value={l.town || ""} onChange={(e) => set({ town: e.target.value })} placeholder="Stowe" /></label>
          <label className="field">Country<select className="input" value={l.country || "US"} onChange={(e) => set({ country: e.target.value, ...(e.target.value !== "US" ? { state: "" } : {}) })}>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
          {(l.country || "US") === "US"
            ? <label className="field">State<select className="input" value={l.state || ""} onChange={(e) => set({ state: e.target.value })}><option value="">Choose…</option>{states.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
            : <label className="field">Region <span className="hp-opt">Optional</span><input className="input" value={l.area || ""} onChange={(e) => set({ area: e.target.value })} placeholder="Tuscany" /></label>}
          <div className="field hp-wide" id="booking" style={{ scrollMarginTop: 90 }}>
            <label htmlFor="hp-book">Booking link</label>
            <span className="hp-urlrow">
              <input id="hp-book" className={badUrl(l.bookingUrl) ? "input bad" : "input"} type="url" inputMode="url" autoComplete="url" value={l.bookingUrl || ""} onChange={(e) => set({ bookingUrl: e.target.value })} placeholder="https://yourhotel.com/book" aria-invalid={badUrl(l.bookingUrl)} aria-describedby="hp-book-h" />
              {l.bookingUrl && !badUrl(l.bookingUrl) && <a className="ov-ghost hp-test" href={l.bookingUrl.trim()} target="_blank" rel="noopener noreferrer" aria-label="Test your booking link in a new tab">Test ↗</a>}
            </span>
            <span id="hp-book-h" className={badUrl(l.bookingUrl) ? "hp-help bad" : "hp-help"}>{badUrl(l.bookingUrl) ? "Start with https:// and use the full address of your booking page." : "Where the Book direct button goes. Synced with Hotel setup."}</span>
          </div>
          <label className="field">Website<input className={badUrl(l.website) ? "input bad" : "input"} type="url" inputMode="url" autoComplete="url" value={l.website || ""} onChange={(e) => set({ website: e.target.value })} placeholder="https://yourhotel.com" aria-invalid={badUrl(l.website)} />{badUrl(l.website) && <span className="hp-help bad">Start with https://</span>}</label>
          {fromPrice(profile?.kb) > 0
            ? <div className="field">Rooms from<span className="hp-derived"><b>{fmtMoney(fromPrice(profile?.kb), profile?.kb?.currency)}</b> a night<span className="muted" style={{ fontSize: 12.5, marginLeft: 8 }}>from your room types below</span></span></div>
            : <label className="field">Rooms from <span className="hp-opt">Optional · per night</span><span className="hp-money"><span aria-hidden>$</span><input className="input" inputMode="numeric" value={l.priceFrom ?? ""} onChange={(e) => set({ priceFrom: Number(e.target.value.replace(/\D/g, "")) || null })} placeholder="180" /></span></label>}
          <label className="field hp-wide"><span className="hp-lab">Tagline<span className={(l.tagline || "").length >= 110 ? "hp-count warn" : "hp-count"} aria-live="polite">{(l.tagline || "").length}/120</span></span><input className="input" maxLength={120} value={l.tagline || ""} onChange={(e) => set({ tagline: e.target.value })} placeholder="A 12-room lodge at the foot of Mount Mansfield" /></label>
          <label id="desc" className="field hp-wide"><span className="hp-lab">Description<Strength words={words} /></span>
            <textarea className="input" rows={6} value={l.description || ""} onChange={(e) => set({ description: e.target.value })} placeholder="The rooms, the setting, what guests love. In your own words." /></label>
        </div>
      </section>

      <section id="photos" className={dropOver ? "card hp-card hp-dropping" : "card hp-card"} onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDropOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropOver(false); }} onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); setDropOver(false); upload(e.dataTransfer.files); } }}>
        <div className="hp-h hp-row"><div><h2>Photos</h2><p>{photoCount} of 12 uploaded{uploading ? <span className="hp-up" role="status"> · {uploading}</span> : null}</p></div>
          {photoCount > 0 && <Button variant="outline" size="sm" progress={upPct} progressLabel="Uploading" disabled={photoCount >= 12} disabledReason="12 photos is the most. Remove one to add another." onClick={() => file.current?.click()}>Add photos</Button>}
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload(e.target.files)} />
        </div>
        <PhotoRequirement count={photoCount} />
        {(l.photos || []).length ? (
          <>
          {new Set((l.photos || []).map((p) => p.alt.trim().toLowerCase())).size < Math.min(3, (l.photos || []).length) && <p className="hp-warn">Most photos have the same description. Say what each shows, like &quot;Deluxe King with city view&quot;. It helps Google and screen readers.</p>}
          <div className="hp-photos">
            {(l.photos || []).map((p, i) => (
              <figure key={p.id} className={drag === p.id ? "hp-ph dragging" : "hp-ph"} draggable onDragStart={() => setDrag(p.id)} onDragEnd={() => setDrag(null)}
                onDragOver={(e) => { e.preventDefault(); if (!drag || drag === p.id) return; const ph = [...(l.photos || [])]; const from = ph.findIndex((x) => x.id === drag), to = ph.findIndex((x) => x.id === p.id); const [m] = ph.splice(from, 1); ph.splice(to, 0, m); set({ photos: ph }); }}>
                <div className="hp-img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoUrl(l.slug!, p)} alt={p.alt} />
                  {i === 0 && <span className="hp-cover">Cover</span>}
                  <span className="hp-num" aria-hidden>{i + 1}</span>
                  <span className="hp-tools">
                    <button type="button" className="hp-ic" onClick={() => move(p.id, -1)} disabled={i === 0} aria-label={`Move photo ${i + 1} earlier`}>‹</button>
                    <button type="button" className="hp-ic" onClick={() => move(p.id, 1)} disabled={i === (l.photos || []).length - 1} aria-label={`Move photo ${i + 1} later`}>›</button>
                    {i > 0 && <button type="button" onClick={() => makeCover(p.id)}>Make cover</button>}
                    <button type="button" className={armed === p.id ? "hp-del armed" : "hp-del"} onClick={() => { if (armed === p.id) { setArmed(null); removePhoto(p.id); } else setArmed(p.id); }} aria-label={armed === p.id ? `Tap again to delete photo ${i + 1}` : `Remove photo ${i + 1}`}>{armed === p.id ? "Tap to delete" : "Remove"}</button>
                  </span>
                </div>
                <input className="input hp-alt" value={p.alt} placeholder="Describe this photo" aria-label={`Description for photo ${i + 1}`} onChange={(e) => set({ photos: (l.photos || []).map((x) => (x.id === p.id ? { ...x, alt: e.target.value } : x)) })} />
              </figure>
            ))}
          </div>
          <p className="hp-tip">Drag photos or use ‹ › to reorder. Drop new photos anywhere on this card.</p>
          </>
        ) : <button type="button" className="hp-drop hp-photo-drop" disabled={!!uploading} onClick={() => file.current?.click()}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4m-4 4 4-4 4 4M5 16v4h14v-4" /></svg>
          <b>{uploading || "Drop photos here or choose files"}</b><span>JPG, PNG or WebP</span>
        </button>}
      </section>

      <section id="amenities" className="card hp-card">
        <div className="hp-h hp-row"><div><h2>Type of stay</h2><p>Pick up to 5. Travellers browse by these.</p></div><span className={(l.collections || []).length >= 5 ? "hp-count warn" : "hp-count"} aria-live="polite">{(l.collections || []).length} of 5</span></div>
        <div className="chips" role="group" aria-label="Type of stay">{COLLECTIONS.map((c) => { const on = (l.collections || []).includes(c.id), full = !on && (l.collections || []).length >= 5; return <button key={c.id} type="button" className="chip-btn" aria-pressed={on} aria-disabled={full} title={full ? "You've picked 5. Remove one to choose this." : undefined} onClick={() => toggle("collections", c.id, 5)}>{c.label}</button>; })}</div>
        <div className="hp-h hp-row" style={{ marginTop: 10 }}><div><h2>Amenities</h2><p>Optional. Select what guests can use at your property.</p></div><span className="hp-count" aria-live="polite">{(l.amenities || []).length} selected</span></div>
        <div className="chips" role="group" aria-label="Amenities">{AMENITIES.map((a) => <button key={a} type="button" className="chip-btn" aria-pressed={(l.amenities || []).includes(a)} onClick={() => toggle("amenities", a, 20)}>{a}</button>)}</div>
      </section>

      <section className="card hp-card">
        <div className="hp-h hp-row"><div><h2>Rooms and policies</h2><p>Shown on your page and used in replies.</p></div>{!roomsEdit && profile && <button type="button" className="btn btn-o btn-sm" onClick={() => setRoomsEdit(profile)}>{roomList(profile?.kb).length ? "Edit rooms" : "Add rooms"}</button>}</div>
        {roomsEdit ? (
          // Rooms are edited right here, so nobody has to leave this page.
          <div className="hp-rooms-edit">
            <RoomsSetup p={roomsEdit} ready setP={setRoomsEdit as (p: HotelProfile) => void} persist={(np) => saveProfile(np)}
              setKb={(patch) => setRoomsEdit((x) => (x ? { ...x, kb: { ...(x.kb || {}), ...patch } } : x))} />
            <div className="hp-rooms-acts">
              <button type="button" className="btn btn-sm" onClick={() => { if (roomsEdit) saveProfile(roomsEdit); setRoomsEdit(null); }}>Save rooms</button>
              <button type="button" className="btn btn-o btn-sm" onClick={() => setRoomsEdit(null)}>Cancel</button>
            </div>
          </div>
        ) : roomList(profile?.kb).length ? <div className="hp-rooms">{roomList(profile?.kb).map((r) => <div key={r.name}><b>{r.name}</b><span>{r.sleeps ? `Sleeps ${r.sleeps}` : ""}</span>{r.price ? <em>from {fmtMoney(r.price, profile?.kb?.currency)}</em> : null}</div>)}</div> : <p className="ov-sub" style={{ margin: 0 }}>No room types yet. Add them so your page and replies show real rooms and prices.</p>}
        {[["Check-in", profile?.kb?.checkIn], ["Check-out", profile?.kb?.checkOut], ["Cancellation", profile?.kb?.cancellation]].some(([, v]) => v) && <div className="hp-pols">{[["Check-in", profile?.kb?.checkIn], ["Check-out", profile?.kb?.checkOut], ["Cancellation", profile?.kb?.cancellation]].filter(([, v]) => v).map(([k, v]) => <span key={k}><b>{k}</b>{v}</span>)}</div>}
      </section>

      <details id="more" className="card hp-card hp-more">
        <summary><span><h2>More details</h2><p>Optional. Highlights, nearby places and FAQs help you rank on Google.{nOpt ? ` ${nOpt} added.` : ""}</p></span><span className="hp-chev" aria-hidden>›</span></summary>
        <div className="hp-more-in">
          {(l.country || "US") === "US" && <label className="field">Area<input className="input" value={l.area || ""} onChange={(e) => set({ area: e.target.value })} placeholder="Hudson Valley" /></label>}
          <div className="field">Highlights
            <div className="hp-grid" style={{ gap: 8 }}>
              {Array.from({ length: 6 }).map((_, i) => <input key={i} className="input" maxLength={120} value={(l.highlights || [])[i] || ""} placeholder={["Two-minute walk to the river", "Breakfast baked in our kitchen", "Fireplace in every suite", "Dogs welcome", "Hiking from the front door", "70 minutes from the city"][i]} onChange={(e) => { const h = [...(l.highlights || [])]; h[i] = e.target.value; set({ highlights: h.slice(0, 6) }); }} aria-label={`Highlight ${i + 1}`} />)}
            </div>
          </div>
          {SECTIONS.map((x) => (
            <label key={x.id} className="field">{x.title}
              <textarea className="input" rows={3} value={l.sections?.[x.id] || ""} placeholder={x.hint} onChange={(e) => set({ sections: { ...(l.sections || {}), [x.id]: e.target.value } })} />
            </label>
          ))}
          <div className="field">Nearby
            {[...(l.nearby || []), { name: "", distance: "" }].slice(0, 12).map((n, i) => (
              <div key={i} className="hp-pair">
                <input className="input" value={n.name} placeholder="Place, e.g. Central Park" onChange={(e) => { const arr = [...(l.nearby || [])]; arr[i] = { ...n, name: e.target.value }; set({ nearby: arr.filter((x) => x.name || x.distance) }); }} aria-label="Place" />
                <input className="input" value={n.distance} placeholder="5 min walk" onChange={(e) => { const arr = [...(l.nearby || [])]; arr[i] = { ...n, distance: e.target.value }; set({ nearby: arr.filter((x) => x.name || x.distance) }); }} aria-label="Distance" />
                {i < (l.nearby || []).length ? <button type="button" className="hp-x" aria-label="Remove" onClick={() => set({ nearby: (l.nearby || []).filter((_, j) => j !== i) })}>×</button> : <span />}
              </div>
            ))}
          </div>
          <div className="field">Questions guests ask
            {[...(l.faqs || []), { q: "", a: "" }].slice(0, 10).map((f, i) => (
              <div key={i} className="hp-faq">
                <input className="input" value={f.q} placeholder={i === 0 ? "Is there parking?" : "Another question"} onChange={(e) => { const arr = [...(l.faqs || [])]; arr[i] = { ...f, q: e.target.value }; set({ faqs: arr.filter((x) => x.q || x.a) }); }} aria-label="Question" />
                <textarea className="input" rows={2} value={f.a} placeholder="Your answer" onChange={(e) => { const arr = [...(l.faqs || [])]; arr[i] = { ...f, a: e.target.value }; set({ faqs: arr.filter((x) => x.q || x.a) }); }} aria-label="Answer" />
                {i < (l.faqs || []).length && <button type="button" className="hp-rm" aria-label={`Remove question ${i + 1}`} onClick={() => set({ faqs: (l.faqs || []).filter((_, j) => j !== i) })}>Remove</button>}
              </div>
            ))}
          </div>
        </div>
      </details>


      </div>
      <aside className="hp-side">
        <div className="card hp-prev">
          <div className="hp-prev-img">{(l.photos || [])[0] && l.slug ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={photoUrl(l.slug, (l.photos || [])[0])} alt="" /> : <span>No cover photo yet</span>}</div>
          <div className="hp-prev-b">
            <b>{l.name || "Your hotel"}</b>
            <span>{[l.town, (l.country || "US") === "US" ? l.state : COUNTRIES.find(([c]) => c === l.country)?.[1]].filter(Boolean).join(", ")}</span>
            {l.tagline && <p title={l.tagline}>{l.tagline}</p>}
            <span className="hp-prev-f">{setupFrom || l.priceFrom ? <em>From {fmtMoney(setupFrom || l.priceFrom || 0, profile?.kb?.currency)}</em> : <em />}<span className="hp-prev-btn">{l.bookingUrl ? "Book direct" : "Ask about dates"}</span></span>
          </div>
        </div>
        <div className="card hp-check">
          <h2>{live ? "Your page" : "Before you publish"}</h2>
          <ul>
            {([["hotel-basics", "Name and location", !!(l.name?.trim() && l.town?.trim() && ((l.country || "US") === "US" ? l.state : COUNTRIES.some(([code]) => code === l.country))), null],
              ["desc", "Description", (l.description || "").trim().length >= 200, null], ["photos", "Property photos", photoCount >= MIN_HOTEL_PHOTOS, `${Math.min(photoCount, MIN_HOTEL_PHOTOS)} of ${MIN_HOTEL_PHOTOS}`],
              ["amenities", "Type of stay", !!l.collections?.length, null]] as const).map(([id, label, ok, n]) => (
              <li key={id} className={ok ? "ok" : id === "photos" ? "hp-check-photo" : ""}><button type="button" onClick={() => jumpTo(id)} aria-label={`${label}: ${ok ? "done" : "to do"}. Go to section`}><i aria-hidden />{label}{n != null && <em>{n}</em>}</button></li>
            ))}
          </ul>
          {!l.published && problems.length > 0 && <p className="hp-todo">{problems.join(" ")}</p>}
          {msg ? <p className={msg.bad ? "hp-msg bad" : "hp-msg"} role="status">{msg.t}</p> : dirty ? <p className="hp-msg hp-dirty" role="status"><i aria-hidden />Unsaved changes</p> : null}
          <div className="hp-acts">
            {l.published
              ? (dirty || busy === "save"
                ? <Button className="btn-teal" block disabled={!!busy && busy !== "save"} onClick={async () => (await save()) ? true : false} loadingLabel="Saving…" successLabel="Saved">Save changes</Button>
                : <><span className="hp-allsaved"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5 9-10" /></svg>All changes saved</span>
                  <a href={`/stays/hotel/${l.slug}?from=studio&back=/hotel-page`} target="_blank" rel="noopener noreferrer" className="btn btn-o btn-sm" style={{ width: "100%" }}>View page ↗</a></>)
              : <><Button className="btn-teal" block disabled={(!!busy && busy !== "publish") || problems.length > 0} disabledReason={problems.length ? "Finish the list above first." : undefined} onClick={() => publish(true)} loadingLabel="Publishing…" successLabel="Live" errorText={(e) => `${(e as Error).message || "Couldn't publish."} Try again.`}>Publish</Button>
                <Button variant="outline" block disabled={!!busy && busy !== "save"} onClick={async () => (await save()) ? true : false} loadingLabel="Saving…" successLabel="Saved">Save draft</Button></>}
            {l.published && <Button variant="quiet" size="sm" block disabled={!!busy} confirm="Tap again to hide" onClick={() => publish(false)} loadingLabel="Hiding…" successLabel="Hidden" errorText={(e) => `${(e as Error).message || "Couldn't hide it."} Try again.`}>Hide page</Button>}
          </div>
        </div>
      </aside>
      </div>
      <div className="hp-bar hp-bar-m">
        {!l.published && problems.length > 0 ? <span className="hp-todo"><b>To publish:</b> {problems.join(" ")}</span> : msg ? <span className={msg.bad ? "hp-msg bad" : "hp-msg"} role="status">{msg.t}</span> : <span className="hp-msg">{live ? "Changes go live when you save." : "Ready to publish."}</span>}
        <span className="hp-btns">
          {l.published && <Button variant="quiet" size="sm" disabled={!!busy} confirm="Tap again to hide" onClick={() => publish(false)} loadingLabel="Hiding…" successLabel="Hidden" errorText={(e) => `${(e as Error).message || "Couldn't hide it."} Try again.`}>Hide page</Button>}
          {l.published
            ? <Button className="btn-teal" size="sm" disabled={!!busy && busy !== "save"} onClick={async () => (await save()) ? true : false} loadingLabel="Saving…" successLabel="Saved">Save changes</Button>
            : <><Button variant="outline" size="sm" disabled={!!busy && busy !== "save"} onClick={async () => (await save()) ? true : false} loadingLabel="Saving…" successLabel="Saved">Save draft</Button>
              <Button className="btn-teal" size="sm" disabled={(!!busy && busy !== "publish") || problems.length > 0} disabledReason={problems.length ? "Fix the items on the left first." : undefined} onClick={() => publish(true)} loadingLabel="Publishing…" successLabel="Live" errorText={(e) => `${(e as Error).message || "Couldn't publish."} Try again.`}>Publish</Button></>}
        </span>
      </div>
      {guard}
    </div>
  );
}

function Strength({ words }: { words: number }) {
  const level = words >= 700 ? { t: "Excellent", c: "#1d6b3f", w: 100 } : words >= 400 ? { t: "Good", c: "#2a8a7f", w: 70 } : words >= 200 ? { t: "Getting there", c: "#2c4357", w: 45 } : { t: "Too short", c: "#9b1c2e", w: 20 };
  return (
    <span className="hp-str" title="Original words on your page. Aim for 700+.">
      <span className="hp-str-bar"><span style={{ width: `${level.w}%`, background: level.c }} /></span>
      <b style={{ color: level.c }}>{level.t}</b><span>{words} words</span>
    </span>
  );
}
