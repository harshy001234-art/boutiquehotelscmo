"use client";
import { useEffect, useRef, useState } from "react";

export function EnquiryForm({ slug, hotel }: { slug: string; hotel: string }) {
  const [arrival, setArrival] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [copyUnavailable, setCopyUnavailable] = useState(false);
  const confirmation = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (sentTo) confirmation.current?.focus(); }, [sentTo]);
  const today = new Date().toISOString().slice(0, 10);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setErr("");
    const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (fields.departure && fields.arrival && fields.departure <= fields.arrival) {
      setErr("Check-out must be after check-in.");
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...fields, action: "enquiry", slug, guests: Number(fields.guests), rooms: Number(fields.rooms) }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) throw new Error(d.error || "Your message couldn’t be sent. Please try again.");
      setCopyUnavailable(d.guestCopyAccepted === false);
      setSentTo(fields.email);
    } catch (e2) { setErr((e2 as Error).message); }
    setBusy(false);
  };
  if (sentTo) return (
    <div className="guest-enquiry-status">
      <h3 ref={confirmation} tabIndex={-1}>Sent to {hotel}</h3>
      <p>The hotel can reply to you at <strong>{sentTo}</strong>.</p>
      {copyUnavailable && <p>We couldn’t email you a copy. Your message is in the hotel’s inbox.</p>}
    </div>
  );
  return (
    <form onSubmit={submit} method="post" className="guest-enquiry-form" aria-busy={busy}>
      <label className="field">What’s your question about?
        <select name="occasion" className="input travel-select"><option value="stay">A stay</option><option value="wedding">A wedding</option><option value="group">A group trip</option><option value="corporate">A work trip or retreat</option><option value="other">Something else</option></select>
      </label>
      <label className="field">Your message
        <textarea name="message" className="input" rows={3} required minLength={10} maxLength={3000} placeholder="What would you like to know?" />
      </label>
      <fieldset className="guest-enquiry-trip">
        <legend>Stay details <span>Optional</span></legend>
        <div className="guest-enquiry-row">
          <label className="field">Check-in<input name="arrival" className="input" type="date" min={today} onChange={(event) => setArrival(event.target.value)} /></label>
          <label className="field">Check-out<input name="departure" className="input" type="date" min={arrival || today} /></label>
          <label className="field">Guests<input name="guests" className="input" type="number" inputMode="numeric" min="1" max="500" defaultValue="2" /></label>
          <label className="field">Rooms<input name="rooms" className="input" type="number" inputMode="numeric" min="1" max="100" defaultValue="1" /></label>
        </div>
      </fieldset>
      <div className="guest-enquiry-row guest-enquiry-contact">
        <label className="field">Your name<input className="input" name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
        <label className="field">Your email<input className="input" name="email" type="email" required maxLength={200} autoComplete="email" /></label>
      </div>
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" name="company_fax" style={{ position: "absolute", insetInlineStart: 0, pointerEvents: "none", width: 1, height: 1, opacity: 0 }} />
      {err && <p className="error" role="alert">{err}</p>}
      <div className="guest-enquiry-actions">
        <button type="submit" className="btn" disabled={busy}>{busy ? "Sending…" : "Send question"}{!busy && <span aria-hidden="true">→</span>}</button>
        <a href="/privacy">Privacy policy</a>
      </div>
    </form>
  );
}
