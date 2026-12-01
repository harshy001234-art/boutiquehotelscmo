"use client";
import { PageHeader } from "@/components/PageHeader";
import { TrialStrip } from "@/components/TrialStrip";
import { useUnsaved } from "@/lib/useUnsaved";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useHotelDoc } from "@/lib/db";
import { useProfile } from "@/lib/profile";
import { useGuests, useStays } from "@/lib/store";
import { CampaignTabs } from "@/components/CampaignTabs";
import { useBilling } from "@/lib/useBilling";
import { Notice } from "@/components/Notice";
import { STEP_INFO, fillStep, mergeJourney, nextStep, stepDate, type JourneySettings, type Stay, type StepId } from "@/lib/journey";

const STEPS: StepId[] = ["welcome", "thanks", "comeback"];
const short = (iso: string | null) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "–");

export default function JourneyPage() {
  const { user, getToken } = useAuth();
  const { profile } = useProfile(user?.uid);
  const [stays, saveStays] = useStays(user?.uid);
  const [guests, saveGuests] = useGuests(user?.uid);
  const { value: saved, ready } = useHotelDoc<JourneySettings & { lastRunAt?: number; lastRunSent?: number }>(user?.uid, { sub: ["meta", "journey"], localName: "journey" });
  const { value: inbox } = useHotelDoc<{ email?: string }>(user?.uid, { sub: ["meta", "inbox"], localName: "inbox" });
  const [j, setJ] = useState<JourneySettings>(mergeJourney());
  const [open, setOpen] = useState<StepId | null>(null);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<{ t: string; undo?: () => void } | null>(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); }, [toast]);
  const { billing } = useBilling();
  const plan = billing?.enabled ? billing.plan : "pro";
  const [base, setBase] = useState("");
  useEffect(() => { if (ready) { const m = mergeJourney(saved); setJ(m); setBase(JSON.stringify(m)); } }, [ready, saved]);
  const dirty = !!base && JSON.stringify(j) !== base;

  const hotel = { name: profile?.name || "Your hotel", signer: profile?.signer, signerRole: profile?.signerRole, bookingUrl: profile?.bookingUrl };
  const sample: Stay = { id: "x", guestEmail: "", guestName: "Sarah Miles", arrival: new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10), departure: new Date(Date.now() + 12 * 864e5).toISOString().slice(0, 10), source: "manual", createdAt: 0 };
  const setStep = (id: StepId, p: Partial<JourneySettings["welcome"]>) => setJ((x) => ({ ...x, [id]: { ...x[id], ...p } }));

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch("/api/inbox", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "journey", idToken: await getToken(), journey: { ...j, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Couldn't save.");
      setBase(JSON.stringify(j));
      setMsg({ t: "Saved. Emails go out between 9 am and 8 pm, your time." });
    } catch (e) { setMsg({ t: (e as Error).message, bad: true }); setBusy(false); return false; }
    setBusy(false);
    return true;
  };
  const guard = useUnsaved(dirty, save);

  const upcoming = useMemo(() => [...stays].sort((a, b) => (a.arrival || "9").localeCompare(b.arrival || "9")), [stays]);
  const anyOn = j.welcome.on || j.thanks.on || j.comeback.on;
  if (!profile) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {guard}
      <PageHeader kicker="Emails" title="Automatic guest emails" status="Three emails that go out by themselves around every stay."><CampaignTabs /></PageHeader>

      {plan === "trial" && <TrialStrip endsAt={billing?.trialEndsAt} items={["3 automatic emails"]} />}
      {(plan === "essential" || plan === "expired") && <Notice tone="info" action={{ href: "/billing", label: "Upgrade to Pro" }}>Automatic guest emails are part of Pro. You can set them up now.</Notice>}
      <section style={{ display: "grid", gap: 12 }}>
        {STEPS.map((id) => {
          const st = j[id], info = STEP_INFO[id];
          const preview = fillStep(st, sample, hotel, j);
          return (
            <div key={id} className="card" style={{ padding: 0, overflow: "hidden" }}>
              <div style={{ display: "flex", gap: 16, alignItems: "center", padding: "18px 22px", flexWrap: "wrap" }}>
                <button type="button" role="switch" aria-checked={st.on} aria-label={info.title} onClick={() => setStep(id, { on: !st.on })} className="sw">
                  <span />
                </button>
                <div style={{ flex: "1 1 220px", minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                  <b style={{ fontWeight: 600, fontSize: 15 }}>{info.title}</b>
                  <span style={{ fontSize: 12.5, color: st.on ? "#1d6b3f" : "#5a6969" }}>{st.on ? `On · ${info.when(st.days)}` : "Off"}</span>
                </div>
                <select className="input" value={st.days} onChange={(e) => setStep(id, { days: Number(e.target.value) })} style={{ width: "auto", minHeight: 38 }} aria-label={`When to send: ${info.title}`}>
                  {info.dayOptions.map((d) => <option key={d} value={d}>{info.when(d)}</option>)}
                </select>
                <button type="button" className="btn btn-o btn-sm" onClick={() => setOpen(open === id ? null : id)}>{open === id ? "Close" : "Edit email"}</button>
              </div>
              {open === id && (
                <div className="lead-grid" style={{ borderTop: "1px solid #f0eee8", padding: 22 }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <label className="field">Subject<input className="input" value={st.subject} onChange={(e) => setStep(id, { subject: e.target.value })} /></label>
                    <label className="field">Message<textarea className="input" rows={10} value={st.body} onChange={(e) => setStep(id, { body: e.target.value })} style={{ lineHeight: 1.5 }} /></label>
                    <span className="muted" style={{ fontSize: 12 }}>You can use {"{first}"} {"{hotel}"} {"{arrival}"} {"{departure}"} {"{signer}"}{id === "thanks" ? " {review}" : ""}{id === "comeback" ? " {offer} {booking}" : ""}. A line is left out if what it needs is empty.</span>
                    {id === "thanks" && <label className="field">Review link <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>Your Google, Tripadvisor or other review page</span><input className="input" value={j.reviewUrl || ""} onChange={(e) => setJ({ ...j, reviewUrl: e.target.value })} placeholder="https://g.page/r/…/review" /></label>}
                    {id === "comeback" && <label className="field">Offer <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>Optional, only what you really offer</span><input className="input" value={j.offer || ""} onChange={(e) => setJ({ ...j, offer: e.target.value })} placeholder="Book direct and your second night is 20% off." /></label>}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <span className="label">Preview</span>
                    <div style={{ background: "#faf9f5", borderRadius: 16, padding: 18 }}>
                      <b style={{ fontWeight: 500 }}>{preview.subject}</b>
                      <p style={{ whiteSpace: "pre-wrap", fontSize: 15, lineHeight: 1.55, marginTop: 10 }}>{preview.body}</p>
                      {id === "comeback" && <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>{profile.address ? `${profile.address} · ` : ""}Don&apos;t want emails like this? Just reply &quot;unsubscribe&quot;.</p>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        <div className="jr-bar">
          <span className="jr-note">{dirty ? <span className="sv-dirty"><i aria-hidden />Unsaved changes</span> : msg ? <span className={msg.bad ? "jr-bad" : "jr-ok"} role="status">{msg.t}</span> : inbox?.email ? `Sent from ${inbox.email}` : `Replies go to ${profile.replyEmail || user?.email}`}</span>
          {dirty || busy ? <button className="btn btn-sm btn-teal" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
            : <span className="hp-allsaved"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5 9-10" /></svg>All changes saved</span>}
        </div>
      </section>

      <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
          <h2 style={{ fontSize: 22 }}>Stays</h2>
          <button className="btn btn-o btn-sm" onClick={() => setAdding(!adding)}>{adding ? "Close" : "+ Add a stay"}</button>
        </div>
        <p className="muted" style={{ fontSize: 13, margin: 0 }}>Confirmed bookings from Inbox show up here. Add others by hand.</p>
        {adding && <AddStay onAdd={(st) => {
          saveStays([...stays, st]);
          if (!guests.some((g) => g.email === st.guestEmail)) saveGuests([...guests, { email: st.guestEmail, name: st.guestName, tag: "Booked", added: new Date().toISOString() }]);
          setAdding(false);
        }} />}
        {!upcoming.length ? <p className="muted">No stays yet.</p> : (
          <div style={{ overflowX: "auto" }} data-lenis-prevent>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead><tr className="muted" style={{ textAlign: "left" }}><th style={{ fontWeight: 400, padding: "6px 8px 6px 0" }}>Guest</th><th style={{ fontWeight: 400 }}>Stay</th><th style={{ fontWeight: 400 }}>Next email</th><th style={{ fontWeight: 400 }}>Sent</th><th /></tr></thead>
              <tbody>
                {upcoming.map((st) => {
                  const nx = anyOn ? nextStep(st, j) : null;
                  const sent = STEPS.filter((s) => st.sent?.[s]);
                  return (
                    <tr key={st.id} style={{ borderTop: "1px solid #f0eee8", opacity: st.paused ? 0.55 : 1 }}>
                      <td style={{ padding: "10px 8px 10px 0" }}><b style={{ fontWeight: 500 }}>{st.guestName}</b><div className="muted" style={{ fontSize: 12 }}>{st.guestEmail}{st.source === "inbox" ? " · from Inbox" : ""}</div></td>
                      <td>{st.arrival ? `${short(st.arrival)} – ${short(st.departure)}` : <DatesFix st={st} onSave={(p) => saveStays(stays.map((x) => (x.id === st.id ? { ...x, ...p } : x)))} />}</td>
                      <td>{st.paused ? "Paused" : nx ? `${STEP_INFO[nx.id].title.split(" ")[0]} · ${short(nx.date)}` : st.arrival ? (anyOn ? "All sent" : "Switch on above") : "Needs dates"}</td>
                      <td>{sent.length ? sent.map((s) => STEP_INFO[s].title.split(" ")[0]).join(", ") : "–"}</td>
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <span className="jr-acts">
                          <button type="button" className="ov-ghost" onClick={() => saveStays(stays.map((x) => (x.id === st.id ? { ...x, paused: !x.paused } : x)))} aria-label={`${st.paused ? "Resume" : "Pause"} emails for ${st.guestName}`}>{st.paused ? "Resume" : "Pause"}</button>
                          <button type="button" className="ov-ghost cp-del" onClick={() => { const before = stays; saveStays(stays.filter((x) => x.id !== st.id)); setToast({ t: `${st.guestName}'s stay removed`, undo: () => saveStays(before) }); }} aria-label={`Remove ${st.guestName}'s stay`}>Remove</button>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {anyOn && upcoming.some((s) => s.arrival && stepDate("welcome", s, j)) && <span className="muted" style={{ fontSize: 12 }}>Emails go out once, on their day. A stay added late only gets the emails that are still on time.</span>}
      </section>
      {toast && <div className="hd-toast" role="status" aria-live="polite"><span>{toast.t}</span>{toast.undo && <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>}<button type="button" className="hd-toast-x" onClick={() => setToast(null)} aria-label="Dismiss">×</button></div>}
    </div>
  );
}

function AddStay({ onAdd }: { onAdd: (s: Stay) => void }) {
  const [f, setF] = useState({ name: "", email: "", arrival: "", departure: "" });
  const [err, setErr] = useState("");
  return (
    <form className="grid-4" style={{ gap: 10, alignItems: "end", background: "#faf9f5", padding: 14, borderRadius: 16 }} onSubmit={(e) => {
      e.preventDefault();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return setErr("Enter the guest's email.");
      if (!f.arrival) return setErr("Add the arrival date.");
      if (f.departure && f.departure <= f.arrival) return setErr("Check-out must be after check-in.");
      onAdd({ id: `m-${Date.now().toString(36)}`, guestEmail: f.email.trim().toLowerCase(), guestName: f.name.trim() || f.email.split("@")[0], arrival: f.arrival, departure: f.departure || null, source: "manual", createdAt: Date.now() });
    }}>
      <label className="field">Guest name<input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="field">Email<input className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
      <label className="field">Check-in<input className="input" type="date" required value={f.arrival} onChange={(e) => setF({ ...f, arrival: e.target.value })} /></label>
      <label className="field">Check-out<input className="input" type="date" value={f.departure} onChange={(e) => setF({ ...f, departure: e.target.value })} /></label>
      <button className="btn" style={{ gridColumn: "1 / -1", justifySelf: "start" }}>Add stay</button>
      {err && <p className="error" style={{ gridColumn: "1 / -1" }}>{err}</p>}
    </form>
  );
}

function DatesFix({ st, onSave }: { st: Stay; onSave: (p: Partial<Stay>) => void }) {
  const [a, setA] = useState(""), [d, setD] = useState("");
  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <input className="input" type="date" value={a} onChange={(e) => setA(e.target.value)} style={{ minHeight: 34, width: 140, padding: "0 8px" }} aria-label={`Check-in for ${st.guestName}`} />
      <input className="input" type="date" value={d} onChange={(e) => setD(e.target.value)} style={{ minHeight: 34, width: 140, padding: "0 8px" }} aria-label={`Check-out for ${st.guestName}`} />
      <button className="auth-link" style={{ fontSize: 13 }} disabled={!a} onClick={() => onSave({ arrival: a, departure: d && d > a ? d : null })}>Save dates</button>
    </span>
  );
}
