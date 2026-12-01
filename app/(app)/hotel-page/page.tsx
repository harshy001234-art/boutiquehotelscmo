"use client";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/PageHeader";
import { useUnsaved } from "@/lib/useUnsaved";
import { useProfile } from "@/lib/profile";
import { fmtMoney, roomList } from "@/lib/rooms";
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
  const [l, setL0] = useState<Partial<Listing> | null>(null);
  const [savedL, setSavedL] = useState("");
  const setL: typeof setL0 = (v) => setL0(v);
  const { profile } = useProfile(user?.uid);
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
  useEffect(() => { if (user) api("get").then((d) => { setL(d.listing); setSavedL(JSON.stringify(d.listing)); }).catch((e) => setMsg({ t: (e as Error).message, bad: true })); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [user]);
  const dirty = !!l && !!savedL && JSON.stringify(l) !== savedL;
  const guard = useUnsaved(dirty, async () => { const r = await saveRef.current(true); return !!r; });
  const saveRef = useRef<(q?: boolean) => Promise<Listing | null>>(async () => null);
  if (!l) return <p className="muted" style={{ padding: 40 }}>{msg?.t || "Loading…"}</p>;

  const set = (p: Partial<Listing>) => setL({ ...l, ...p });
  const toggle = (k: "collections" | "amenities", v: string, max: number) => {
    const cur = l[k] || [];
    set({ [k]: cur.includes(v) ? cur.filter((x) => x !== v) : cur.length >= max ? cur : [...cur, v] } as Partial<Listing>);
  };
  const save = async (quiet = false) => {
    setBusy("save"); if (!quiet) setMsg(null);
    try { const d = await api("save", { listing: l }); setL(d.listing); setSavedL(JSON.stringify(d.listing)); if (!quiet) setMsg({ t: d.listing.published ? "Saved. Your page is updated." : "Saved." }); return d.listing as Listing; }
    catch (e) { setMsg({ t: (e as Error).message, bad: true }); return null; } finally { setBusy(""); }
  };
  saveRef.current = save;
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    if (!l.slug) { const s = await save(true); if (!s) return; }
    let photos = [...(l.photos || [])];
    for (const [i, f] of [...files].entries()) {
      if (photos.length >= 12) { setMsg({ t: "You can add up to 12 photos.", bad: true }); break; }
      setUploading(`Adding photo ${i + 1} of ${files.length}…`); setUpPct((i / files.length) * 100 + 4);
      try { const data = await shrink(f); const p = await api("photo", { data, alt: "" }); photos = [...photos, p]; setL((cur) => ({ ...cur!, photos })); const ph = photos; setSavedL((prev) => (prev ? JSON.stringify({ ...JSON.parse(prev), photos: ph }) : prev)); }
      catch (e) { setMsg({ t: (e as Error).message, bad: true }); }
    }
    setUpPct(100); setUploading(""); setTimeout(() => setUpPct(null), 400); if (file.current) file.current.value = "";
  };
  const removePhoto = async (id: string) => { try { const d = await api("removePhoto", { id }); setL({ ...l, photos: d.photos, published: d.published }); setSavedL((prev) => (prev ? JSON.stringify({ ...JSON.parse(prev), photos: d.photos, published: d.published }) : prev)); } catch (e) { setMsg({ t: (e as Error).message, bad: true }); } };
  const makeCover = (id: string) => { const ph = l.photos || []; const p = ph.find((x) => x.id === id)!; set({ photos: [p, ...ph.filter((x) => x.id !== id)] }); };
  const publish = async (on: boolean) => {
    setBusy("publish"); setMsg(null);
    try { const s = await save(true); if (!s) return false; await api("publish", { on }); setL({ ...s, published: on }); setSavedL(JSON.stringify({ ...s, published: on })); setMsg({ t: on ? "Your page is live." : "Your page is hidden from travelers." }); }
    finally { setBusy(""); }
  };

  const problems = publishProblems(l);
  const words = contentWords(l);
  const live = l.published && l.slug;
  const states = [...FOCUS_STATES.map((c) => STATES.find(([x]) => x === c)!), ...STATES.filter(([c]) => !FOCUS_STATES.includes(c))];

  const nOpt = (l.highlights || []).filter(Boolean).length + Object.values(l.sections || {}).filter(Boolean).length + (l.nearby || []).length + (l.faqs || []).length;
  return (
    <div className="hp">
      <PageHeader kicker="Hotel page" title={l.name || "Your hotel"}
        status={<span className="hp-status"><span className={live ? "hp-live on" : "hp-live"}><i />{live ? "Live" : "Not published"}</span>{live && <span className="hp-url">boutiquehotelscmo.com/stays/hotel/{l.slug}</span>}</span>}
        actions={live ? <a href={`/stays/hotel/${l.slug}`} target="_blank" rel="noopener noreferrer" className="btn btn-o btn-sm">View page ↗</a> : undefined} />

      <div className="hp-wrap">
      <div className="hp-main">
      <section className="card hp-card">
        <div className="hp-h"><h2>Basics</h2><p>What travellers see first.</p></div>
        <div className="hp-grid">
          <label className="field">Hotel name<input className="input" value={l.name || ""} onChange={(e) => set({ name: e.target.value })} /></label>
          <label className="field">Town<input className="input" value={l.town || ""} onChange={(e) => set({ town: e.target.value })} placeholder="Stowe" /></label>
          <label className="field">Country<select className="input" value={l.country || "US"} onChange={(e) => set({ country: e.target.value, ...(e.target.value !== "US" ? { state: "" } : {}) })}>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
          {(l.country || "US") === "US"
            ? <label className="field">State<select className="input" value={l.state || ""} onChange={(e) => set({ state: e.target.value })}><option value="">Choose…</option>{states.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
            : <label className="field">Region <span className="hp-opt">Optional</span><input className="input" value={l.area || ""} onChange={(e) => set({ area: e.target.value })} placeholder="Tuscany" /></label>}
          <label className="field hp-wide" id="booking" style={{ scrollMarginTop: 90 }}>Booking link<input className="input" inputMode="url" value={l.bookingUrl || ""} onChange={(e) => set({ bookingUrl: e.target.value })} placeholder="https://yourhotel.com/book" /></label>
          <label className="field">Website<input className="input" inputMode="url" value={l.website || ""} onChange={(e) => set({ website: e.target.value })} placeholder="https://yourhotel.com" /></label>
          <label className="field">Rooms from <span className="hp-opt">Optional · per night</span><span className="hp-money"><span aria-hidden>$</span><input className="input" inputMode="numeric" value={l.priceFrom ?? ""} onChange={(e) => set({ priceFrom: Number(e.target.value.replace(/\D/g, "")) || null })} placeholder="180" /></span></label>
          <label className="field hp-wide">Tagline<input className="input" maxLength={120} value={l.tagline || ""} onChange={(e) => set({ tagline: e.target.value })} placeholder="A 12-room lodge at the foot of Mount Mansfield" /></label>
          <label className="field hp-wide"><span className="hp-lab">Description<Strength words={words} /></span>
            <textarea className="input" rows={6} value={l.description || ""} onChange={(e) => set({ description: e.target.value })} placeholder="The rooms, the setting, what guests love. In your own words." /></label>
        </div>
      </section>

      <section className="card hp-card">
        <div className="hp-h hp-row"><div><h2>Photos</h2><p>{(l.photos || []).length} of 12 · the first is your cover</p></div>
          <Button variant="outline" size="sm" progress={upPct} progressLabel="Uploading" disabled={(l.photos || []).length >= 12} disabledReason="12 photos is the most. Remove one to add another." onClick={() => file.current?.click()}>Add photos</Button>
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload(e.target.files)} />
        </div>
        {(l.photos || []).length ? (
          <div className="hp-photos">
            {(l.photos || []).map((p, i) => (
              <figure key={p.id} className="hp-ph">
                <div className="hp-img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoUrl(l.slug!, p)} alt={p.alt} />
                  {i === 0 && <span className="hp-cover">Cover</span>}
                  <span className="hp-tools">
                    {i > 0 && <button type="button" onClick={() => makeCover(p.id)}>Make cover</button>}
                    <button type="button" onClick={() => removePhoto(p.id)} aria-label="Remove photo">Remove</button>
                  </span>
                </div>
                <input className="input hp-alt" value={p.alt} placeholder="Describe this photo" aria-label="Photo description" onChange={(e) => set({ photos: (l.photos || []).map((x) => (x.id === p.id ? { ...x, alt: e.target.value } : x)) })} />
              </figure>
            ))}
          </div>
        ) : <button type="button" className="hp-drop" onClick={() => file.current?.click()}><b>Add photos</b><span>Rooms, common areas, the view. At least 3.</span></button>}
      </section>

      <section className="card hp-card">
        <div className="hp-h"><h2>Type of stay</h2><p>Pick up to 5.</p></div>
        <div className="chips">{COLLECTIONS.map((c) => <button key={c.id} type="button" className="chip-btn" aria-pressed={(l.collections || []).includes(c.id)} onClick={() => toggle("collections", c.id, 5)}>{c.label}</button>)}</div>
        <div className="hp-h" style={{ marginTop: 10 }}><h2>Amenities</h2></div>
        <div className="chips">{AMENITIES.map((a) => <button key={a} type="button" className="chip-btn" aria-pressed={(l.amenities || []).includes(a)} onClick={() => toggle("amenities", a, 20)}>{a}</button>)}</div>
      </section>

      <section className="card hp-card">
        <div className="hp-h hp-row"><div><h2>Rooms and policies</h2><p>From Hotel setup. Shown on your page and used in replies.</p></div><Link href="/settings#rooms" className="ov-link">Edit in Hotel setup →</Link></div>
        {roomList(profile?.kb).length ? <div className="hp-rooms">{roomList(profile?.kb).map((r) => <div key={r.name}><b>{r.name}</b><span>{r.sleeps ? `Sleeps ${r.sleeps}` : ""}</span>{r.price ? <em>from {fmtMoney(r.price, profile?.kb?.currency)}</em> : null}</div>)}</div> : <p className="ov-sub" style={{ margin: 0 }}>No room types yet. <Link href="/settings#rooms" className="ov-link">Add them</Link></p>}
        {[["Check-in", profile?.kb?.checkIn], ["Check-out", profile?.kb?.checkOut], ["Cancellation", profile?.kb?.cancellation]].some(([, v]) => v) && <div className="hp-pols">{[["Check-in", profile?.kb?.checkIn], ["Check-out", profile?.kb?.checkOut], ["Cancellation", profile?.kb?.cancellation]].filter(([, v]) => v).map(([k, v]) => <span key={k}><b>{k}</b>{v}</span>)}</div>}
      </section>

      <details className="card hp-card hp-more">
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
                {i < (l.faqs || []).length && <button type="button" className="ov-link" style={{ alignSelf: "flex-start", border: 0, background: "none", padding: 0, cursor: "pointer" }} onClick={() => set({ faqs: (l.faqs || []).filter((_, j) => j !== i) })}>Remove</button>}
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
            {l.tagline && <p>{l.tagline}</p>}
            <span className="hp-prev-f">{l.priceFrom ? <em>From ${l.priceFrom}</em> : <em />}<span className="hp-prev-btn">{l.bookingUrl ? "Book direct" : "Ask about dates"}</span></span>
          </div>
        </div>
        <div className="card hp-check">
          <h2>{live ? "Your page" : "Before you publish"}</h2>
          <ul>
            <li className={(l.photos || []).length >= 3 ? "ok" : ""}><i aria-hidden />3+ photos <em>{(l.photos || []).length}</em></li>
            <li className={words >= 200 ? "ok" : ""}><i aria-hidden />200+ words <em>{words}</em></li>
            <li className={l.bookingUrl ? "ok" : ""}><i aria-hidden />Booking link</li>
            <li className={(l.amenities || []).length >= 3 ? "ok" : ""}><i aria-hidden />Amenities <em>{(l.amenities || []).length}</em></li>
            <li className={(l.faqs || []).length ? "ok" : ""}><i aria-hidden />FAQs <em>{(l.faqs || []).length}</em></li>
          </ul>
          {!l.published && problems.length > 0 && <p className="hp-todo">{problems.join(" ")}</p>}
          {msg ? <p className={msg.bad ? "hp-msg bad" : "hp-msg"} role="status">{msg.t}</p> : dirty ? <p className="hp-msg hp-dirty" role="status"><i aria-hidden />Unsaved changes</p> : null}
          <div className="hp-acts">
            {l.published
              ? <Button className="btn-teal" block disabled={(!!busy && busy !== "save") || !dirty} onClick={async () => (await save()) ? true : false} loadingLabel="Saving…" successLabel="Saved">{dirty ? "Save changes" : "Saved"}</Button>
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
  const level = words >= 700 ? { t: "Excellent", c: "#1d6b3f", w: 100 } : words >= 400 ? { t: "Good", c: "#2a8a7f", w: 70 } : words >= 200 ? { t: "Getting there", c: "#a0791a", w: 45 } : { t: "Too short", c: "#9b1c2e", w: 20 };
  return (
    <span className="hp-str" title="Original words on your page. Aim for 700+.">
      <span className="hp-str-bar"><span style={{ width: `${level.w}%`, background: level.c }} /></span>
      <b style={{ color: level.c }}>{level.t}</b><span>{words} words</span>
    </span>
  );
}
