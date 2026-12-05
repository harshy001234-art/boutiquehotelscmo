"use client";
import { useEffect, useRef, useState } from "react";

export function EnquiryForm({ slug, hotel }: { slug: string; hotel: string }) {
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
    e.preventDefault();
    if (busy) return;
    setErr("");
    if (f.departure && f.arrival && f.departure <= f.arrival) return setErr("Check-out must be after check-in.");
    setBusy(true);
    try {
      const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "enquiry", slug, ...f, guests: Number(f.guests), rooms: Number(f.rooms), startedAt: started.current }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) throw new Error(d.error || "Your message couldn’t be sent. Please try again.");
      setDone(true);
    } catch (e2) { setErr((e2 as Error).message); }
    setBusy(false);
  };
  if (done) return (
    <div className="guest-enquiry-status">
      <h3 ref={confirmation} tabIndex={-1}>Sent to {hotel}</h3>
      <p>The hotel can reply to you at <strong>{f.email}</strong>.</p>
    </div>
  );
  return (
    <form onSubmit={submit} className="guest-enquiry-form" aria-busy={busy}>
      <label className="field">What’s your question about?
        <select className="input travel-select" value={f.occasion} onChange={set("occasion")}><option value="stay">A stay</option><option value="wedding">A wedding</option><option value="group">A group trip</option><option value="corporate">A work trip or retreat</option><option value="other">Something else</option></select>
      </label>
      <label className="field">Your message
        <textarea className="input" rows={3} required minLength={10} maxLength={3000} value={f.message} onChange={set("message")} placeholder="What would you like to know?" />
      </label>
      <fieldset className="guest-enquiry-trip">
        <legend>Stay details <span>Optional</span></legend>
        <div className="guest-enquiry-row">
          <label className="field">Check-in<input className="input" type="date" min={today} value={f.arrival} onChange={set("arrival")} /></label>
          <label className="field">Check-out<input className="input" type="date" min={f.arrival || today} value={f.departure} onChange={set("departure")} /></label>
          <label className="field">Guests<input className="input" type="number" inputMode="numeric" min="1" max="500" value={f.guests} onChange={set("guests")} /></label>
          <label className="field">Rooms<input className="input" type="number" inputMode="numeric" min="1" max="100" value={f.rooms} onChange={set("rooms")} /></label>
        </div>
      </fieldset>
      <div className="guest-enquiry-row guest-enquiry-contact">
        <label className="field">Your name<input className="input" name="name" required minLength={2} maxLength={100} autoComplete="name" value={f.name} onChange={set("name")} /></label>
        <label className="field">Your email<input className="input" name="email" type="email" required maxLength={200} autoComplete="email" value={f.email} onChange={set("email")} /></label>
      </div>
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={set("website")} name="website" style={{ position: "absolute", insetInlineStart: 0, pointerEvents: "none", width: 1, height: 1, opacity: 0 }} />
      {err && <p className="error" role="alert">{err}</p>}
      <div className="guest-enquiry-actions">
        <button type="submit" className="btn" disabled={busy}>{busy ? "Sending…" : "Send question"}{!busy && <span aria-hidden="true">→</span>}</button>
        <a href="/privacy">Privacy policy</a>
      </div>
    </form>
  );
}
