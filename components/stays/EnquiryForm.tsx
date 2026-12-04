"use client";
import { useEffect, useRef, useState } from "react";

export function EnquiryForm({ slug, hotel, color }: { slug: string; hotel: string; color: string }) {
  const started = useRef(Date.now());
  const [f, setF] = useState({ name: "", email: "", arrival: "", departure: "", guests: "2", rooms: "1", occasion: "stay", message: "", website: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const confirmation = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (done) confirmation.current?.focus(); }, [done]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const today = new Date().toISOString().slice(0, 10);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (f.departure && f.arrival && f.departure <= f.arrival) return setErr("Check-out must be after check-in.");
    setBusy(true);
    try {
      const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "enquiry", slug, ...f, guests: Number(f.guests), rooms: Number(f.rooms), startedAt: started.current }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Something went wrong.");
      setDone(true);
    } catch (e2) { setErr((e2 as Error).message); }
    setBusy(false);
  };
  if (done) return (
    <div className="guest-enquiry-status">
      <h3 ref={confirmation} tabIndex={-1}>Sent to {hotel}</h3>
      <span style={{ lineHeight: 1.5 }}>They&apos;ll reply to you at {f.email}. We&apos;ve emailed you a copy of your message.</span>
    </div>
  );
  return (
    <form onSubmit={submit} className="guest-enquiry-form" aria-busy={busy}>
      <div className="guest-enquiry-row">
        <label className="field">Check-in<input className="input" type="date" min={today} value={f.arrival} onChange={set("arrival")} /></label>
        <label className="field">Check-out<input className="input" type="date" min={f.arrival || today} value={f.departure} onChange={set("departure")} /></label>
      </div>
      <div className="guest-enquiry-row">
        <label className="field">Guests<input className="input" inputMode="numeric" value={f.guests} onChange={(e) => setF({ ...f, guests: e.target.value.replace(/\D/g, "").slice(0, 3) })} /></label>
        <label className="field">Rooms<input className="input" inputMode="numeric" value={f.rooms} onChange={(e) => setF({ ...f, rooms: e.target.value.replace(/\D/g, "").slice(0, 3) })} /></label>
      </div>
      <label className="field">It&apos;s for
        <select className="input" value={f.occasion} onChange={set("occasion")}><option value="stay">A stay</option><option value="wedding">A wedding</option><option value="group">A group trip</option><option value="corporate">A work trip or retreat</option><option value="other">Something else</option></select>
      </label>
      <label className="field">Your message<textarea className="input" rows={4} required value={f.message} onChange={set("message")} placeholder={`Anything ${hotel} should know: a special occasion, a question about rooms, parking or pets…`} /></label>
      <div className="guest-enquiry-row">
        <label className="field">Your name<input className="input" required autoComplete="name" value={f.name} onChange={set("name")} /></label>
        <label className="field">Your email<input className="input" type="email" required autoComplete="email" value={f.email} onChange={set("email")} /></label>
      </div>
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={set("website")} name="website" style={{ position: "absolute", insetInlineStart: 0, pointerEvents: "none", width: 1, height: 1, opacity: 0 }} />
      <button type="submit" className="btn" disabled={busy} style={{ minHeight: 52, background: color, borderColor: color }}>{busy ? "Sending…" : `Send to ${hotel}`}</button>
      {err && <p className="error" role="alert">{err}</p>}
      <span className="muted" style={{ fontSize: 12, lineHeight: 1.45 }}>Your message goes straight to the hotel, who will reply by email. No booking fees. See our <a href="/privacy">privacy policy</a>.</span>
    </form>
  );
}
