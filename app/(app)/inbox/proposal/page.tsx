"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ProposalDoc, tidyName } from "@/components/proposal/ProposalDoc";
import { useAuth } from "@/lib/auth";
import { useProfile, type HotelProfile } from "@/lib/profile";
import { useLeads } from "@/lib/store";
import { useDemand } from "@/lib/useDemand";
import { useUnsaved } from "@/lib/useUnsaved";
import { TYPE_LABEL, type Lead } from "@/lib/inbox/analyze";
import { roomList, roomsFor, sym } from "@/lib/rooms";
import { photoUrl } from "@/lib/stays";
import { lineTotal, money, nightsBetween, proposalTotal, stayTitle, type Proposal, type ProposalLine } from "@/lib/proposal";

const proper = (n = "") => { const t = n.trim(); return t && t === t.toUpperCase() ? t.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : t; };
const plus = (days: number) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
const emailOk = (s?: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((s || "").trim());
const num = (s: string) => Number(s.replace(/[^\d.]/g, "")) || 0;
const kindOf = (l?: Lead) => (l?.type === "wedding" ? "wedding" : l?.type === "corporate" ? "team's stay" : l?.type === "group" ? "group stay" : "stay");

/** Everything we can fill from the enquiry and Hotel setup; what we can't know is left for the hotel. */
function draftFrom(lead: Lead | undefined, profile: HotelProfile, town: string, email: string): Partial<Proposal> {
  const kb = profile.kb || {};
  const name = proper(profile.name);
  const nights = nightsBetween(lead?.arrival || null, lead?.departure || null) || lead?.nights || 1;
  const best = roomsFor(kb, lead?.guests ?? null, lead?.rooms ?? null)[0];
  const qty = lead?.rooms || (lead?.guests && best?.sleeps ? Math.max(1, Math.ceil(lead.guests / best.sleeps)) : 1);
  const kind = kindOf(lead);
  const first = (lead?.guestName || "").split(" ")[0];
  return {
    leadId: lead?.id, guestName: lead?.guestName || "", guestEmail: lead?.guestEmail || "", guests: lead?.guests ?? null,
    title: stayTitle(kind, lead?.arrival || null, nightsBetween(lead?.arrival || null, lead?.departure || null) || lead?.nights || 0, tidyName(name)),
    intro: `${first ? `Dear ${first},\n\n` : ""}Thank you for thinking of ${name}. We would love to have you, and have put together the rooms below for your ${kind}. If anything should be different, simply tell us and we will adjust it.`,
    arrival: lead?.arrival || null, departure: lead?.departure || null,
    rooms: best ? [{ label: best.name, detail: best.sleeps ? `Sleeps ${best.sleeps}` : "", qty, nights, price: best.price || 0 }] : [],
    extras: [],
    terms: [kb.cancellation && `Cancellation: ${kb.cancellation}`, kb.checkIn && `Check-in: ${kb.checkIn}`, kb.checkOut && `Check-out: ${kb.checkOut}`, kb.breakfast && `Breakfast: ${kb.breakfast}`, kb.parking && `Parking: ${kb.parking}`, "Holding: rooms are held once you accept and we confirm availability."].filter(Boolean).join("\n"),
    validUntil: lead?.arrival && lead.arrival <= plus(15) ? (lead.arrival > plus(2) ? new Date(new Date(lead.arrival + "T12:00:00").getTime() - 864e5).toISOString().slice(0, 10) : plus(1)) : plus(14),
    currency: kb.currency || "USD",
    hotel: { name, bookingUrl: profile.bookingUrl || "", town, address: profile.address, color: profile.color, signer: profile.signer, signerRole: profile.signerRole, email: profile.replyEmail || email, website: profile.website, photos: [] },
  };
}

type Need = { id: string; t: string; block: boolean };

function Editor() {
  const q = useSearchParams();
  const { user, getToken, demo } = useAuth();
  const { profile } = useProfile(user?.uid);
  const [leads] = useLeads(user?.uid);
  const { d: demand } = useDemand();
  const lead = leads.find((l) => l.id === q.get("lead"));
  const [p, setP] = useState<Partial<Proposal> | null>(null);
  const [savedSig, setSavedSig] = useState("");
  const [msg, setMsg] = useState<{ t: string; bad?: boolean; link?: string } | null>(null);
  const [busy, setBusy] = useState("");
  const [writing, setWriting] = useState(false);
  const [library, setLibrary] = useState<string[] | null>(null);
  const [preview, setPreview] = useState(false);
  const [showAsk, setShowAsk] = useState(false);
  const [touched, setTouched] = useState(false);
  const [asking, setAsking] = useState(false);
  const started = useRef(false);

  const api = async (action: string, extra: object = {}) => {
    const r = await fetch("/api/proposal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, idToken: await getToken(), ...extra }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Something went wrong.");
    return d;
  };

  // The hotel page's photos: the proposal shows the first ones unless the hotel picks others.
  useEffect(() => {
    if (!user) return;
    let on = true;
    (async () => {
      try {
        const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "get", idToken: await getToken() }) });
        const d = await r.json();
        const l = d.listing as { slug?: string; photos?: { id: string; v: number }[] } | undefined;
        if (on) setLibrary(l?.slug ? (l.photos || []).map((x) => photoUrl(l.slug!, x)) : []);
      } catch { if (on) setLibrary([]); }
    })();
    return () => { on = false; };
  }, [user, getToken]);

  const writeIntro = async (base: Partial<Proposal>, quiet = false) => {
    if (!profile) return;
    setWriting(true); if (!quiet) setMsg(null);
    try {
      const r = await fetch("/api/inbox", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "aiIntro", idToken: await getToken(), guestName: base.guestName, guestText: lead?.snippet || "", kind: lead?.type || "stay", fallback: base.intro, offered: (base.rooms || []).map((r) => `${r.qty > 1 ? `${r.qty} × ` : ""}${r.label}`).join(", "), hotel: { name: proper(profile.name), voice: profile.voice, loves: profile.loves, town: profile.town } }) });
      const d = await r.json().catch(() => ({}));
      if (d.text) setP((cur) => (cur ? { ...cur, intro: d.text } : cur));
      else if (!quiet) setMsg({ t: d.error || "Couldn't write it this time. Try again.", bad: true });
    } catch { if (!quiet) setMsg({ t: "Couldn't write it this time. Try again.", bad: true }); }
    setWriting(false);
  };

  // Open the saved proposal for this enquiry, or build one straight away.
  useEffect(() => {
    if (!profile || started.current || (q.get("lead") && !lead && !leads.length)) return;
    started.current = true;
    (async () => {
      const wanted = q.get("id") || lead?.proposalId;
      if (wanted && !demo) {
        const list = (await api("list").catch(() => [])) as Proposal[];
        const found = list.find((x) => x.id === wanted);
        if (found) { setP(found); setSavedSig(JSON.stringify(found)); return; }
      }
      const town = (demand?.town || profile.town || "").split(",")[0].trim();
      const d = draftFrom(lead, profile, town, user?.email || "");
      setP(d); setSavedSig("");
      writeIntro(d, true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, lead, leads.length]);

  // Photos join the draft once they load, unless the hotel already chose some.
  useEffect(() => {
    if (!library || !p || p.id || (p.hotel?.photos || []).length) return;
    if (library.length) setP({ ...p, hotel: { ...p.hotel!, photos: library.slice(0, 4) } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [library, !!p]);

  const sig = p ? JSON.stringify(p) : "";
  const dirty = touched && !!p && !p.status?.match(/accepted|declined/) && sig !== savedSig;
  const saveRef = useRef<() => Promise<unknown>>(async () => undefined);
  const guard = useUnsaved(dirty, async () => { try { await saveRef.current(); return true; } catch { return false; } });
  const total = useMemo(() => (p ? proposalTotal({ rooms: p.rooms || [], extras: p.extras || [] }) : 0), [p]);

  if (!profile || !p) return <div className="pe"><div className="ov-sk" style={{ height: 40, width: 240 }} /><div className="ov-sk" style={{ height: 420 }} /></div>;
  const locked = p.status === "accepted" || p.status === "declined";
  const set = (patch: Partial<Proposal>) => { setTouched(true); setP({ ...p, ...patch }); };
  const cur = p.currency || "USD";
  const rooms = p.rooms || [];
  const types = roomList(profile.kb);
  const stayNights = nightsBetween(p.arrival || null, p.departure || null) || lead?.nights || 1;
  const photos = p.hotel?.photos || [];

  const needs: Need[] = [
    !emailOk(p.guestEmail) && { id: "pe-email", t: "Guest's email", block: true },
    !rooms.length && { id: "pe-rooms", t: "A room to offer", block: true },
    ...rooms.map((r, i) => !r.label.trim() ? { id: `pe-r${i}-name`, t: `Name of room ${i + 1}`, block: true } : !r.price ? { id: `pe-r${i}-price`, t: `Price for ${r.label}`, block: true } : null),
    (!p.arrival || !p.departure) && { id: p.arrival ? "pe-out" : "pe-in", t: "Check-in and check-out dates", block: false },
    !p.guests && { id: "pe-guests", t: "Number of guests", block: false },
  ].filter(Boolean) as Need[];
  const blocking = needs.filter((n) => n.block);
  const focus = (id: string) => { const el = document.getElementById(id); el?.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => (el as HTMLInputElement | null)?.focus({ preventScroll: true }), 250); };

  const save = async () => {
    if (demo) { setSavedSig(sig); return p as Proposal; }
    const saved = (await api("save", { proposal: p })) as Proposal; setP(saved); setSavedSig(JSON.stringify(saved)); return saved;
  };
  saveRef.current = save;
  const doSave = async () => { setBusy("save"); setMsg(null); try { await save(); } finally { setBusy(""); } };
  const doSend = async () => {
    if (blocking.length) { focus(blocking[0].id); throw new Error(`Add ${blocking[0].t.charAt(0).toLowerCase() + blocking[0].t.slice(1)} first.`); }
    setBusy("send"); setMsg(null);
    try {
      const s = await save();
      const r = await api("send", { id: s.id });
      const next = { ...s, status: s.status === "viewed" ? "viewed" : "sent", sentAt: Date.now() } as Proposal;
      setP(next); setSavedSig(JSON.stringify(next));
      setMsg({ t: `Sent to ${s.guestEmail}. You'll get an email when they answer.`, link: r.link });
    } finally { setBusy(""); }
  };

  const setDates = (a: string | null, d: string | null) => { const n = nightsBetween(a, d); set({ arrival: a, departure: d, ...(n ? { rooms: rooms.map((r) => ({ ...r, nights: n })) } : {}) }); };
  const lines = (k: "rooms" | "extras") => {
    const list = (p[k] || []) as ProposalLine[];
    const upd = (i: number, patch: Partial<ProposalLine>) => set({ [k]: list.map((l, j) => (j === i ? { ...l, ...patch } : l)) } as Partial<Proposal>);
    const add = (line: Partial<ProposalLine>) => {
      set({ [k]: [...list, { label: "", detail: "", qty: 1, price: 0, ...(k === "rooms" ? { nights: stayNights } : {}), ...line }] } as Partial<Proposal>);
      if (!line.label) setTimeout(() => document.getElementById(`pe-${k === "rooms" ? "r" : "x"}${list.length}-name`)?.focus(), 60);
    };
    const ids = k === "rooms" ? "r" : "x";
    return (
      <>
        {list.map((l, i) => (
          <div key={i} className="pe-line">
            <div className="pe-line-n">
              <input id={`pe-${ids}${i}-name`} className={!l.label.trim() ? "input need" : "input"} value={l.label} disabled={locked} placeholder={k === "rooms" ? "Room type" : "e.g. Welcome dinner, airport transfer"} aria-label={k === "rooms" ? "Room type" : "Item"} onChange={(e) => upd(i, { label: e.target.value })} />
              <input className="input pe-detail" value={l.detail || ""} disabled={locked} placeholder="A line the guest sees, e.g. Garden view, king bed" aria-label="Details" onChange={(e) => upd(i, { detail: e.target.value })} />
            </div>
            <label className="pe-mini">{k === "rooms" ? "Rooms" : "Qty"}<input className="input" inputMode="numeric" value={l.qty || ""} disabled={locked} onChange={(e) => upd(i, { qty: Math.min(999, num(e.target.value)) })} /></label>
            {k === "rooms" && <label className="pe-mini">Nights<input className="input" inputMode="numeric" value={l.nights ?? ""} disabled={locked} onChange={(e) => upd(i, { nights: Math.min(60, num(e.target.value)) })} /></label>}
            <label className="pe-mini wide">{k === "rooms" ? "Per night" : "Each"}<span className={!l.price && k === "rooms" ? "pe-money need" : "pe-money"}><i>{sym(cur).trim()}</i><input id={`pe-${ids}${i}-price`} className="input" inputMode="decimal" value={l.price || ""} placeholder={k === "rooms" ? "Add price" : "0 = included"} disabled={locked} onChange={(e) => upd(i, { price: num(e.target.value) })} /></span></label>
            <span className="pe-line-t">{l.price ? money(lineTotal(l), cur) : k === "extras" ? "Included" : "—"}</span>
            {!locked && <button type="button" className="pe-x" aria-label={`Remove ${l.label || "line"}`} onClick={() => set({ [k]: list.filter((_, j) => j !== i) } as Partial<Proposal>)}>×</button>}
          </div>
        ))}
        {!locked && (
          <div className="pe-add">
            {k === "rooms" && types.filter((t) => !list.some((l) => l.label === t.name)).map((t) => <button key={t.name} type="button" className="pr-chip" onClick={() => add({ label: t.name, detail: t.sleeps ? `Sleeps ${t.sleeps}` : "", price: t.price || 0 })}>+ {t.name}{t.price ? <i>{sym(cur)}{t.price}</i> : null}</button>)}
            <button type="button" className="pr-chip ghost" onClick={() => add({})}>{k === "rooms" ? (types.length ? "+ Another room" : "+ Add a room") : "+ Add meals, events or transfers"}</button>
          </div>
        )}
      </>
    );
  };

  const statusText: Record<string, string> = { draft: "Draft", sent: "Sent · not opened yet", viewed: "Opened by the guest", accepted: "Accepted", declined: "Declined" };
  const fmtD = (d?: string | null) => (d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : "—");
  const doc = { title: p.title || "", intro: p.intro || "", guestName: p.guestName || "", arrival: p.arrival || null, departure: p.departure || null, rooms, extras: p.extras || [], terms: p.terms || "", validUntil: p.validUntil || null, hotel: p.hotel!, guests: p.guests, currency: cur, id: p.id };

  return (
    <div className="pe">
      {guard}
      <Link href="/inbox" className="pe-back">← Inbox</Link>
      <div className="pe-head">
        <div>
          <span className="label">Proposal{lead ? ` · ${TYPE_LABEL[lead.type]} enquiry` : ""}</span>
          <h1>{p.guestName ? <>For <em className="ph-name">{p.guestName}</em></> : "New proposal"}</h1>
        </div>
        <div className="pe-head-r">
          <span className={`pe-status ${p.status || "draft"}`}>{statusText[p.status || "draft"]}</span>
          <button type="button" className="btn btn-o btn-sm" onClick={() => setPreview(true)}>Preview as guest</button>
        </div>
      </div>

      <div className="pe-grid">
        <div className="pe-main">
          {!locked && (needs.length
            ? <div className="pe-needs" role="status"><b>{blocking.length ? `We filled in what we could. ${blocking.length === 1 ? "One thing" : `${blocking.length} things`} only you know:` : "Ready to send. Worth adding if you know them:"}</b><div>{needs.map((n) => <button key={n.id} type="button" className={n.block ? "pe-need" : "pe-need soft"} onClick={() => focus(n.id)}>{n.t}</button>)}</div></div>
            : <div className="pe-needs ok" role="status"><b>✓ Ready to send.</b><span>Built from the enquiry and your Hotel setup. Check it over, then send.</span></div>)}

          {lead?.snippet && (
            <div className="pe-ask">
              <span className="rp-k">{lead.guestName} wrote</span>
              <p className={showAsk ? "open" : undefined}>{lead.snippet}</p>
              {lead.snippet.length > 180 && <button type="button" onClick={() => setShowAsk(!showAsk)}>{showAsk ? "Show less" : "Show all"}</button>}
            </div>
          )}

          <section className="card pe-card">
            <h2>Guest and dates</h2>
            <div className="pe-g2">
              <label className="field">Guest name<input className="input" value={p.guestName || ""} disabled={locked} onChange={(e) => set({ guestName: e.target.value })} autoComplete="off" /></label>
              <label className="field">Guest email<input id="pe-email" className={emailOk(p.guestEmail) ? "input" : "input need"} type="email" value={p.guestEmail || ""} disabled={locked} onChange={(e) => set({ guestEmail: e.target.value })} autoComplete="off" /></label>
            </div>
            <div className="pe-g4">
              <label className="field">Check-in<input id="pe-in" className={p.arrival ? "input" : "input soft"} type="date" value={p.arrival || ""} disabled={locked} onChange={(e) => setDates(e.target.value || null, p.departure || null)} /></label>
              <label className="field">Check-out<input id="pe-out" className={p.departure ? "input" : "input soft"} type="date" value={p.departure || ""} min={p.arrival || undefined} disabled={locked} onChange={(e) => setDates(p.arrival || null, e.target.value || null)} /></label>
              <label className="field">Guests<input id="pe-guests" className={p.guests ? "input" : "input soft"} inputMode="numeric" placeholder="e.g. 2" value={p.guests || ""} disabled={locked} onChange={(e) => set({ guests: Math.min(999, num(e.target.value)) || null })} /></label>
              <label className="field">Held until<input className="input" type="date" value={p.validUntil || ""} disabled={locked} onChange={(e) => set({ validUntil: e.target.value || null })} /></label>
            </div>
          </section>

          <section className="card pe-card" id="pe-rooms" tabIndex={-1}>
            <div className="pe-card-h"><h2>Rooms</h2><span>{types.length ? "Matched to the party from your Hotel setup. Change anything." : <>No room types saved yet. <Link href="/settings#rooms">Add them in Hotel setup</Link> and they fill in here.</>}</span></div>
            {lines("rooms")}
            <div className="pe-card-h sub"><h2>Meals, events and extras</h2><span>Optional. Leave the price empty to show it as included.</span></div>
            {lines("extras")}
          </section>

          <section className="card pe-card">
            <div className="pe-card-h"><h2>Message</h2>{!locked && <button type="button" className="pe-link" disabled={writing} onClick={() => writeIntro(p)}>{writing ? "Writing…" : "Write it again"}</button>}</div>
            <label className="field">Title<input className="input" value={p.title || ""} disabled={locked} onChange={(e) => set({ title: e.target.value })} /></label>
            <label className="field"><span className="sr-only">Message</span>
              <div className="pe-msg">
                <textarea className="input" rows={7} value={p.intro || ""} disabled={locked || writing} onChange={(e) => set({ intro: e.target.value })} aria-label="Message to the guest" />
                {writing && <span className="pe-writing"><span className="bs-ring" />Writing a message for {p.guestName?.split(" ")[0] || "the guest"}…</span>}
              </div>
            </label>
          </section>

          <section className="card pe-card">
            <div className="pe-card-h"><h2>Photos</h2><span>{library === null ? "Loading your hotel page photos…" : library.length ? "From your hotel page. The first one is the cover. Tap to add or remove." : <>Add photos to your <Link href="/hotel-page">hotel page</Link> and they appear here. Without them the cover uses your brand colour.</>}</span></div>
            {library && library.length > 0 && (
              <div className="pe-photos">
                {library.map((src) => {
                  const k = photos.indexOf(src);
                  return (
                    <button key={src} type="button" className={k >= 0 ? "pe-ph on" : "pe-ph"} disabled={locked} aria-pressed={k >= 0} aria-label={k === 0 ? "Cover photo" : k > 0 ? `Photo ${k + 1}, tap to remove` : "Add this photo"}
                      onClick={() => set({ hotel: { ...p.hotel!, photos: k >= 0 ? photos.filter((x) => x !== src) : [...photos, src].slice(0, 6) } })}>
                      <img src={src} alt="" loading="lazy" />
                      <span>{k === 0 ? "Cover" : k > 0 ? k + 1 : "+"}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card pe-card">
            <div className="pe-card-h"><h2>Good to know</h2><span>From your Hotel setup. One per line; &quot;Label: text&quot; shows as a heading.</span></div>
            <textarea className="input" rows={6} value={p.terms || ""} disabled={locked} onChange={(e) => set({ terms: e.target.value })} aria-label="Terms" />
          </section>
        </div>

        <aside className="pe-side card">
          {p.status === "accepted" && (p.bookedAt
            ? <div className="pr-state ok">✓ Booked and paid · Confirmed</div>
            : p.hotel?.bookingUrl ? <div className="pr-state wait"><b>Accepted · waiting for booking</b><span>{p.bookClickedAt ? "The guest opened your booking page." : "The guest was sent to your booking page to pay."} When the reservation arrives, mark it here.</span><Button size="sm" disabled={!!busy && busy !== "booked"} onClick={async () => { setBusy("booked"); try { const r = (await api("booked", { id: p.id })) as Proposal; setP(r); setSavedSig(JSON.stringify(r)); setMsg({ t: "Marked as booked. The enquiry is now Confirmed." }); } finally { setBusy(""); } }} loadingLabel="Saving…" successLabel="Confirmed" errorText={(e) => `${(e as Error).message || "Couldn't save."} Try again.`}>Booking received</Button></div>
            : <div className="pr-state ok">✓ Accepted · Confirmed</div>)}
          {photos[0] ? <img className="pe-cover" src={photos[0]} alt="" /> : <div className="pe-cover plain" style={{ background: p.hotel?.color || "#1f3b33" }}>{p.hotel?.name}</div>}
          <div className="pr-sum">
            <div><span>Check-in</span><b>{fmtD(p.arrival)}</b></div>
            <div><span>Check-out</span><b>{fmtD(p.departure)}</b></div>
            <div><span>Rooms</span><b>{rooms.reduce((t, r) => t + (r.qty || 0), 0) || "—"}</b></div>
            {p.guests ? <div><span>Guests</span><b>{p.guests}</b></div> : null}
          </div>
          <div className="pr-total"><span>Total</span><b>{money(total, cur)}</b></div>
          {!locked && !asking && <Button block onClick={() => { if (blocking.length) { focus(blocking[0].id); throw new Error(`Add ${blocking[0].t.charAt(0).toLowerCase() + blocking[0].t.slice(1)} first.`); } setMsg(null); setAsking(true); }} disabled={!!busy} errorText={(e) => (e as Error).message}>{p.sentAt ? "Send again" : "Send to guest"}</Button>}
          {!locked && asking && (
            <div className="pe-confirm" role="group" aria-label="Confirm sending">
              <b>Send to {p.guestName?.split(" ")[0] || "the guest"}?</b>
              <span>{p.guestEmail} gets an email with a private link to this proposal{p.sentAt ? " again" : ""}.</span>
              <div>
                <Button size="sm" autoFocus onClick={async () => { try { await doSend(); setAsking(false); } catch (e) { throw e; } }} loadingLabel="Sending…" successLabel="Sent" errorText={(e) => (e as Error).message || "Couldn't send. Try again."}>Yes, send it</Button>
                <button type="button" className="btn btn-o btn-sm" disabled={busy === "send"} onClick={() => setAsking(false)}>Cancel</button>
              </div>
            </div>
          )}
          {!locked && <Button block variant="outline" disabled={!!busy && busy !== "save"} onClick={doSave} loadingLabel="Saving…" successLabel="Saved" errorText={(e) => `${(e as Error).message || "Couldn't save."} Try again.`}>{dirty || !p.id ? "Save draft" : "Saved"}</Button>}
          {p.id && p.status !== "draft" && <a className="db-link" style={{ textAlign: "center" }} href={`/p/${p.id}`} target="_blank" rel="noopener noreferrer">Open guest page ↗</a>}
          {msg && <p className={msg.bad ? "error" : "notice"} role="status" style={{ margin: 0 }}>{msg.t}{msg.link && !msg.bad ? <> <a href={msg.link} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", fontWeight: 600 }}>Open guest page</a></> : null}</p>}
          {p.respondedAt && <p className="notice" style={{ margin: 0 }}>{p.responseName || p.guestName} {p.status} on {new Date(p.respondedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}{p.responseNote ? `: “${p.responseNote}”` : ""}</p>}
          <p className="muted" style={{ fontSize: 12.5, margin: 0, lineHeight: 1.5 }}>{p.hotel?.bookingUrl ? "When the guest accepts, they go to your booking engine on their dates to book and pay. It's Confirmed once you see the reservation." : <>The guest accepts on a private page. <Link href="/settings#booking">Add your booking link</Link> so they can book and pay straight after.</>}</p>
        </aside>
      </div>

      {preview && (
        <div className="pe-pv" role="dialog" aria-modal="true" aria-label="Guest preview" onKeyDown={(e) => e.key === "Escape" && setPreview(false)}>
          <div className="pe-pv-bar"><span>What {p.guestName?.split(" ")[0] || "the guest"} will see</span><button type="button" className="btn btn-sm" autoFocus onClick={() => setPreview(false)}>Close preview</button></div>
          <div className="pe-pv-body" data-lenis-prevent>
            <ProposalDoc p={doc} respond={<div className="pd-act"><h3>Shall we hold it for you?</h3><p>Accept and we will take care of the rest. If you have a question first, simply reply to our email.</p><div className="pd-act-row"><span className="pd-btn">Accept proposal</span><span className="pd-btn ghost">Not this time</span></div></div>} />
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProposalEditor() {
  return <Suspense fallback={<p className="muted" style={{ padding: 40 }}>Loading…</p>}><Editor /></Suspense>;
}
