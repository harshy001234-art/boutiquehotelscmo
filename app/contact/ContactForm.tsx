"use client";
import { useState } from "react";

const TOPICS = ["Help with my account", "Pricing for a hotel group", "Partnership", "Something else"];

export function ContactForm() {
  const [topic, setTopic] = useState(TOPICS[0]);
  const [f, setF] = useState({ name: "", email: "", hotel: "", message: "", website: "" });
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((o) => ({ ...o, [k]: e.target.value }));

  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setState("sending");
    const r = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, topic }) }).catch(() => null);
    const d = (await r?.json().catch(() => ({}))) as { ok?: boolean; error?: string } | undefined;
    if (r?.ok && d?.ok) setState("sent"); else { setErr(d?.error || "Your message didn't send. Please try again."); setState("idle"); }
  };

  if (state === "sent") return (
    <div className="card fade-up" style={{ padding: 32, display: "flex", flexDirection: "column", gap: 10 }}>
      <span aria-hidden style={{ width: 44, height: 44, borderRadius: "50%", background: "var(--meadow)", color: "var(--forest)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>✓</span>
      <b style={{ fontSize: 22, fontWeight: 500 }}>Message sent</b>
      <span className="muted">Thank you{f.name ? `, ${f.name.split(" ")[0]}` : ""}. We&apos;ll reply to {f.email}.</span>
    </div>
  );

  return (
    <form onSubmit={send} className="card" style={{ padding: "clamp(22px,3vw,32px)", display: "flex", flexDirection: "column", gap: 18 }}>
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
        <legend className="label" style={{ marginBottom: 10 }}>What is it about?</legend>
        <div className="chips">{TOPICS.map((t) => <button key={t} type="button" className="chip-btn" aria-pressed={topic === t} onClick={() => setTopic(t)}>{t}</button>)}</div>
      </fieldset>
      <div className="grid-2" style={{ gap: 14 }}>
        <label className="field"><span>Your name</span><input className="input" value={f.name} onChange={set("name")} autoComplete="name" placeholder="Maya Chen" /></label>
        <label className="field"><span>Email</span><input className="input" value={f.email} onChange={set("email")} type="email" required autoComplete="email" placeholder="maya@yourhotel.com" /></label>
      </div>
      <label className="field"><span>Hotel <span className="muted" style={{ fontWeight: 400 }}>optional</span></span><input className="input" value={f.hotel} onChange={set("hotel")} placeholder="The Willow House, Healdsburg" /></label>
      <label className="field"><span>Message</span><textarea className="input" value={f.message} onChange={set("message")} required rows={5} style={{ minHeight: 130, paddingTop: 12, resize: "vertical" }} placeholder="How can we help?" /></label>
      <input value={f.website} onChange={set("website")} name="website" tabIndex={-1} autoComplete="off" aria-hidden style={{ position: "absolute", left: -9999, width: 1, height: 1, opacity: 0 }} />
      {err && <p className="error" role="alert">{err}</p>}
      <button type="submit" className="btn" disabled={state === "sending"} style={{ alignSelf: "flex-start" }}>{state === "sending" ? "Sending…" : "Send message"}</button>
    </form>
  );
}
