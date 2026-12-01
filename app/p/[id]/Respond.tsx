"use client";
import { useState } from "react";

export function PrintButton() {
  return <button type="button" className="no-print" onClick={() => window.print()}>Print or save as PDF</button>;
}

type Props = { id: string; status: string; expired: boolean; hotel: string; respondedName?: string; bookable?: boolean; booked?: boolean; total?: string };

/** Accept or decline on the guest's page; with a booking engine, accepting leads on to book and pay there. */
export function Respond({ id, status, expired, hotel, respondedName, bookable, booked, total }: Props) {
  const [state, setState] = useState(status);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<"" | "accept" | "decline">("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const who = respondedName || name;
  if (state === "accepted" && booked) return <div className="pd-done">Your reservation is confirmed. We look forward to welcoming you.</div>;
  if (state === "accepted" && bookable) return (
    <section className="pd-act no-print">
      <h3>One step left: book and pay</h3>
      <p>Thank you{who ? `, ${who.split(" ")[0]}` : ""}. Your room is reserved once the booking is complete on {hotel}&apos;s own secure booking page. It opens on your dates{total ? `; the total here is ${total}` : ""}.</p>
      <div className="pd-act-row"><a className="pd-btn" href={`/p/${id}/book`}>Book and pay securely</a></div>
      <p style={{ fontSize: 13 }}>Payment goes straight to {hotel}. Questions? Reply to the hotel&apos;s email.</p>
    </section>
  );
  if (state === "accepted") return <div className="pd-done">Thank you{who ? `, ${who.split(" ")[0]}` : ""}. {hotel} has your acceptance and will be in touch to confirm the details.</div>;
  if (state === "declined") return <div className="pd-done">You declined this proposal. If anything changes, simply reply to {hotel}&apos;s email.</div>;
  if (expired) return null;
  const go = async (action: "accept" | "decline") => {
    if (action === "accept" && name.trim().length < 2) { setErr("Type your full name to accept."); return; }
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/proposal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, id, name, note }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Something went wrong.");
      setState(d.status);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return (
    <section className="pd-act no-print">
      {!mode ? <>
        <h3>Shall we hold it for you?</h3>
        <p>Accept below and {hotel} will take it from there. Questions first? Reply to the email this came with.</p>
        <div className="pd-act-row">
          <button type="button" className="pd-btn" onClick={() => setMode("accept")}>Accept proposal</button>
          <button type="button" className="pd-btn ghost" onClick={() => setMode("decline")}>Not this time</button>
        </div>
      </> : <>
        <h3>{mode === "accept" ? "Accept this proposal" : "Let the hotel know"}</h3>
        {mode === "accept" && <input className="pd-in" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" aria-label="Your full name" autoComplete="name" />}
        <textarea className="pd-in" value={note} onChange={(e) => setNote(e.target.value)} placeholder={mode === "accept" ? "Anything we should know? (optional)" : "What would have suited you better? (optional)"} rows={3} aria-label="Note" />
        {mode === "accept" && <p style={{ fontSize: 14 }}>{bookable ? <>Next you&apos;ll book and pay on {hotel}&apos;s secure booking page. Your room is reserved once that&apos;s done.</> : <>{hotel} will confirm availability and any deposit with you directly.</>}</p>}
        <div className="pd-act-row">
          <button type="button" className="pd-btn" disabled={busy} onClick={() => go(mode)}>{busy ? "Sending…" : mode === "accept" ? (bookable ? "Accept and book" : "Accept") : "Send"}</button>
          <button type="button" className="pd-btn ghost" onClick={() => { setMode(""); setErr(""); }}>Back</button>
        </div>
        {err && <p className="pd-err" role="alert">{err}</p>}
      </>}
    </section>
  );
}
