"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { emailTypo } from "@/lib/emailHints";

/** Must match the topics the /api/contact route accepts. */
const TOPICS = [
  { id: "account", label: "Help with my account", hint: "What were you trying to do, and what happened?" },
  { id: "group", label: "Pricing for a hotel group", hint: "How many properties, and roughly how many guests on your lists?" },
  { id: "partner", label: "Partnership", hint: "Tell us about your booking engine, PMS or agency, and what you have in mind." },
  { id: "other", label: "Something else", hint: "How can we help?" },
] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function ContactForm() {
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>(TOPICS[0]);
  const [f, setF] = useState({ name: "", email: "", hotel: "", message: "", website: "" });
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const successHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (state === "sent") successHeading.current?.focus(); }, [state]);
  const [tried, setTried] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((o) => ({ ...o, [k]: e.target.value }));

  // A link such as /contact?topic=group opens with that topic chosen.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("topic");
    const hit = TOPICS.find((x) => x.id === t);
    if (hit) setTopic(hit);
  }, []);

  const bad = { email: !EMAIL_RE.test(f.email.trim()), message: f.message.trim().length < 10 };
  const typo = emailTypo(f.email);

  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setTried(true); setErr("");
    if (bad.email || bad.message) { (document.getElementById(bad.email ? "ct-email" : "ct-msg") as HTMLElement | null)?.focus(); return; }
    setState("sending");
    const r = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, topic: topic.label }) }).catch(() => null);
    const d = (await r?.json().catch(() => ({}))) as { ok?: boolean; error?: string } | undefined;
    if (r?.ok && d?.ok) setState("sent"); else { setErr(d?.error || "Your message didn't send. Please try again."); setState("idle"); }
  };

  if (state === "sent") return (
    <div className="ct-card ct-sent">
      <span aria-hidden className="ct-tick"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
      <h2 ref={successHeading} tabIndex={-1}>Message sent</h2>
      <p>Thank you{f.name.trim() ? `, ${f.name.trim().split(/\s+/)[0]}` : ""}. A person on our team will reply to <b>{f.email.trim()}</b>.</p>
      <div className="ct-sent-row"><Link href="/guide" className="btn btn-o btn-sm">Read the studio guide</Link><Link href="/" className="ct-link">Back to home</Link></div>
    </div>
  );

  return (
    <form onSubmit={send} aria-busy={state === "sending"} noValidate className="ct-card ct-form">
      <fieldset className="ct-topics">
        <legend>What is it about?</legend>
        <div className="ct-chips">
          {TOPICS.map((t) => (
            <label className="ct-chip" key={t.id}>
              <input type="radio" name="topic" value={t.id} checked={topic.id === t.id} onChange={() => setTopic(t)} />
              <span>{t.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="ct-row">
        <label className="ct-field"><span>Your name</span><input className="input" value={f.name} onChange={set("name")} autoComplete="name" placeholder="Maya Chen" /></label>
        <label className="ct-field"><span>Email</span>
          <input id="ct-email" className="input" value={f.email} onChange={set("email")} type="email" inputMode="email" autoComplete="email" placeholder="maya@yourhotel.com" aria-invalid={tried && bad.email} aria-describedby={tried && bad.email ? "ct-email-err" : typo ? "ct-email-hint" : undefined} />
          {tried && bad.email ? <em id="ct-email-err" className="ct-err">{f.email.trim() ? "Check this email address." : "Add your email so we can reply."}</em>
            : typo ? <em id="ct-email-hint" className="ct-hint">Did you mean <button type="button" onClick={() => setF((o) => ({ ...o, email: typo }))}>{typo}</button>?</em> : null}
        </label>
      </div>
      <label className="ct-field"><span>Hotel <i>optional</i></span><input className="input" value={f.hotel} onChange={set("hotel")} autoComplete="organization" placeholder="The Willow House, Healdsburg" /></label>
      <label className="ct-field"><span>Message</span>
        <textarea id="ct-msg" className="input" value={f.message} onChange={set("message")} rows={6} placeholder={topic.hint} aria-invalid={tried && bad.message} aria-describedby={tried && bad.message ? "ct-msg-err" : undefined} />
        {tried && bad.message && <em id="ct-msg-err" className="ct-err">{f.message.trim() ? "Please write a little more so we can help." : "Write your message here."}</em>}
      </label>
      <input value={f.website} onChange={set("website")} name="website" aria-label="Leave this field empty" tabIndex={-1} autoComplete="off" aria-hidden style={{ position: "absolute", insetInlineStart: 0, pointerEvents: "none", width: 1, height: 1, opacity: 0 }} />
      {err && <p className="ct-err ct-err-box" role="alert">{err}</p>}
      <div className="ct-submit">
        <button type="submit" className="btn ct-btn" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send message"}</button>
        <span>We’ll reply to the email address you enter.</span>
      </div>
    </form>
  );
}
