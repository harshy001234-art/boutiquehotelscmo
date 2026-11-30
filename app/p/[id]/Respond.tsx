"use client";
import { useState } from "react";

export function PrintButton() {
  return <button className="no-print" onClick={() => window.print()} style={{ border: 0, background: "none", textDecoration: "underline", color: "inherit", cursor: "pointer", font: "inherit" }}>Print or save as PDF</button>;
}

export function Respond({ id, status, expired, color, hotel, respondedName, bookable, booked, total }: { id: string; status: string; expired: boolean; color: string; hotel: string; respondedName?: string; bookable?: boolean; booked?: boolean; total?: string }) {
  const [state, setState] = useState(status);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<"" | "accept" | "decline">("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (state === "accepted" && booked) return <div style={{ background: "#e8f6ea", borderRadius: 16, padding: 20, fontSize: 17 }}>✓ Booked. {hotel} has your reservation. See you soon!</div>;
  if (state === "accepted" && bookable) return (
    <section className="no-print" style={{ borderRadius: 18, padding: 24, background: "#fff", boxShadow: `0 0 0 2px ${color}`, display: "flex", flexDirection: "column", gap: 12 }}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600, letterSpacing: ".08em", textTransform: "uppercase", color }}>✓ Accepted{respondedName || name ? ` by ${respondedName || name}` : ""} · one step left</span>
      <b style={{ fontSize: 22, fontWeight: 500, lineHeight: 1.25 }}>Book and pay to secure your room</b>
      <span style={{ color: "#4a5b59", lineHeight: 1.55 }}>Your room is reserved once you complete the booking on {hotel}&apos;s own secure booking page. It opens on your dates{total ? `; the total in this proposal is ${total}` : ""}.</span>
      <a href={`/p/${id}/book`} style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 10, minHeight: 52, padding: "0 28px", borderRadius: 999, background: color, color: "#fff", font: "600 16px var(--sans)", textDecoration: "none" }}>Book and pay securely →</a>
      <span style={{ color: "#6b7a78", fontSize: 13 }}>Payment goes straight to {hotel}. Questions? Reply to the hotel&apos;s email.</span>
    </section>
  );
  if (state === "accepted") return <div style={{ background: "#e8f6ea", borderRadius: 16, padding: 20, fontSize: 17 }}>✓ Accepted{respondedName || name ? ` by ${respondedName || name}` : ""}. {hotel} has been told and will be in touch to confirm the details.</div>;
  if (state === "declined") return <div style={{ background: "#f6f3ec", borderRadius: 16, padding: 20 }}>You declined this proposal. If you change your mind, just reply to {hotel}&apos;s email.</div>;
  if (expired) return null;
  const go = async (action: "accept" | "decline") => {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/proposal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, id, name, note }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Something went wrong.");
      setState(d.status);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const btn = (bg: string, fg: string) => ({ minHeight: 50, padding: "0 26px", borderRadius: 999, border: `1.5px solid ${bg}`, background: bg, color: fg, font: "600 16px var(--sans)", cursor: "pointer" });
  return (
    <section className="no-print" style={{ background: "#f6f3ec", borderRadius: 18, padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
      {!mode && <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <button style={btn(color, "#fff")} onClick={() => setMode("accept")}>Accept proposal</button>
        <button style={btn("transparent", "#1d2b2a")} onClick={() => setMode("decline")}>Not for us</button>
        <span style={{ color: "#6b7a78", fontSize: 14 }}>Questions? Just reply to the email this came with.</span>
      </div>}
      {mode && <>
        <b style={{ fontWeight: 600 }}>{mode === "accept" ? "Accept this proposal" : "Let the hotel know"}</b>
        {mode === "accept" && <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" aria-label="Your full name" style={{ minHeight: 48, borderRadius: 12, border: "1px solid #d9d5ca", padding: "0 14px", font: "16px var(--sans)" }} />}
        <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={mode === "accept" ? "Anything the hotel should know (optional)" : "What would have worked better? (optional)"} rows={3} style={{ borderRadius: 12, border: "1px solid #d9d5ca", padding: 12, font: "15px var(--sans)" }} />
        {mode === "accept" && <span style={{ color: "#6b7a78", fontSize: 13 }}>{bookable ? <>Next you&apos;ll book and pay on {hotel}&apos;s secure booking page. Your room is reserved once that&apos;s done.</> : <>Accepting tells {hotel} you&apos;d like to go ahead. They&apos;ll confirm availability and any deposit with you directly.</>}</span>}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button style={btn(mode === "accept" ? color : "#1d2b2a", "#fff")} disabled={busy} onClick={() => go(mode)}>{busy ? "Sending…" : mode === "accept" ? (bookable ? "Accept and continue to booking" : "Confirm and accept") : "Send"}</button>
          <button style={btn("transparent", "#1d2b2a")} onClick={() => { setMode(""); setErr(""); }}>Back</button>
        </div>
        {err && <p style={{ color: "#9b1c1c" }}>{err}</p>}
      </>}
    </section>
  );
}
