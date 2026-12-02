"use client";
import { faq } from "@/lib/faq";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useInView } from "@/lib/useInView";
import { CountUp } from "./CountUp";

const steps = [
  { t: "Tell us about your hotel", d: "Rooms, prices, what guests love and how you like to sound. About five minutes, once.", stat: "5 min" },
  { t: "Connect your inbox", d: "We find every guest who asked about a stay and draft a reply for each. You check and send.", stat: "1 min" },
  { t: "Pick an occasion", d: "Choose a holiday from the calendar. The email is written and designed in your colors.", stat: "30 sec" },
  { t: "Send it. Guests book with you", d: "It goes out from your own address to the right guests. They book with you, not a booking site.", stat: "0% fee" },
];
const OCC: [string, string, string][] = [["31", "New Year's Eve", "New Year's"], ["14", "Valentine's", "Valentine's"], ["15", "Presidents' Day", "Presidents' Day"], ["9", "Mother's Day", "Mother's Day"], ["31", "Memorial Day", "Memorial Day"], ["4", "Fourth of July", "Fourth of July"]];
const ENQ: [string, string, string][] = [["Sarah M.", "2 rooms · Dec 19–21", "$1,374"], ["James K.", "3 nights · asks about pets", "$960"], ["Lee wedding", "12 rooms · June 14", "$8,200"]];

function OccasionPicker({ run }: { run: boolean }) {
  const [k, setK] = useState(0);
  useEffect(() => { if (!run) return; const id = setInterval(() => setK((x) => (x + 1) % OCC.length), 1100); return () => clearInterval(id); }, [run]);
  return (
    <div key="s2" className="fade-up" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <span className="label">Pick an occasion</span>
      <div className="grid-3" style={{ gap: 10 }}>
        {OCC.map(([d, n], i) => (
          <span key={n} style={{ border: `1.5px solid ${i === k ? "var(--ink)" : "#ece9e1"}`, background: i === k ? "var(--meadow)" : "#fff", borderRadius: 14, padding: "14px 12px", display: "flex", flexDirection: "column", gap: 4, transform: i === k ? "translateY(-3px)" : "none", transition: "background-color .35s ease, border-color .35s ease, transform .35s ease" }}><span style={{ fontSize: 24, fontWeight: 500 }}>{d}</span><span style={{ fontSize: 13 }}>{n}</span></span>
        ))}
      </div>
      <span key={k} className="btn btn-sm fade-up" style={{ alignSelf: "flex-end" }}>Write the {OCC[k][2]} email</span>
    </div>
  );
}

function InboxFinder() {
  return (
    <div key="s1" className="fade-up" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><span className="label">Your inbox</span><span className="pill" style={{ background: "var(--meadow)", color: "var(--forest)" }}>Read-only</span></span>
      {ENQ.map(([n, w, v], i) => (
        <span key={n} style={{ display: "flex", alignItems: "center", gap: 12, border: "1px solid #ece9e1", borderRadius: 14, padding: "12px 14px", opacity: 0, animation: `fadeUp .45s ease forwards ${0.3 + i * 0.5}s` }}>
          <span style={{ width: 34, height: 34, borderRadius: "50%", background: ["var(--butter)", "var(--mint)", "var(--petal)"][i], display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 500, flex: "none" }}>{n[0]}</span>
          <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}><b style={{ fontWeight: 500, fontSize: 15 }}>{n}</b><span className="muted" style={{ fontSize: 13 }}>{w}</span></span>
          <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}><b style={{ fontWeight: 500 }}>{v}</b><span className="pill" style={{ background: "var(--lav)", color: "var(--iris)", fontSize: 11, padding: "2px 8px", opacity: 0, animation: `fadeUp .4s ease forwards ${0.9 + i * 0.5}s` }}>Reply drafted ✓</span></span>
        </span>
      ))}
      <span style={{ background: "var(--parch)", borderRadius: 12, padding: "10px 14px", fontSize: 13, color: "var(--slate)", opacity: 0, animation: "fadeUp .4s ease forwards 2.2s" }}>3 guests waiting · <b style={{ color: "var(--ink)", fontWeight: 500 }}>$10,534</b> in possible bookings</span>
    </div>
  );
}

export function HowItWorks() {
  const [step, setStep] = useState(0);
  const [tick, setTick] = useState(0);
  const root = useRef<HTMLElement>(null);
  const on = useInView(root);
  useEffect(() => {
    if (!on || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setStep((s) => (s + 1) % steps.length), 6000);
    return () => clearInterval(id);
  }, [tick, on]);
  const go = (i: number) => { setStep(i); setTick((x) => x + 1); };
  return (
    <section ref={root} id="how" className="container" style={{ paddingBottom: 116, display: "flex", flexDirection: "column", gap: 36 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "20px 48px", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: "1 1 460px" }}>
          <span className="badge">How it works<span className="dot">→</span></span>
          <h2 className="h2">Up and running in five minutes</h2>
        </div>
        <p className="lead" style={{ flex: "1 1 320px", maxWidth: 400 }}>No agency, no designer, no copywriter. Nothing is sent until you say so.</p>
      </div>
      <div className="grid-2 card-pad" style={{ background: "var(--butter)", borderRadius: 29, padding: 28, gridTemplateColumns: "minmax(0,.9fr) minmax(0,1.1fr)", gap: 28 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {steps.map((s, i) => (
            <button key={s.t} type="button" onClick={() => go(i)} aria-pressed={i === step} style={{ textAlign: "left", border: 0, cursor: "pointer", borderRadius: 20, padding: "18px 22px", background: i === step ? "#fff" : "transparent", color: "var(--ink)", display: "flex", flexDirection: "column", gap: 8, transition: "background-color .3s ease" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <span style={{ flex: "none", width: 34, height: 34, borderRadius: "50%", background: i === step ? "var(--ink)" : i < step ? "var(--meadow)" : "rgba(0,31,31,.08)", color: i === step ? "#fff" : "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 500, transition: "background-color .3s ease" }}>{i < step ? "✓" : i + 1}</span>
                <span style={{ fontSize: "clamp(18px,4.6vw,22px)", fontWeight: 500 }}>{s.t}</span>
                <span style={{ marginLeft: "auto", fontSize: 13, color: "var(--saffron)", fontWeight: 500, whiteSpace: "nowrap" }}>{s.stat}</span>
              </span>
              {i === step && (
                <span key={`${step}-${tick}`} className="fade-up" style={{ display: "flex", flexDirection: "column", gap: 12, paddingLeft: 48 }}>
                  <span style={{ fontSize: 16, color: "var(--slate)", lineHeight: 1.4 }}>{s.d}</span>
                  <span style={{ height: 4, borderRadius: 2, background: "rgba(0,31,31,.08)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", background: "var(--ink)", borderRadius: 2, transformOrigin: "left", animation: on ? "barx 6s linear both" : "none" }} /></span>
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="sh card-pad" style={{ background: "#fff", borderRadius: 22, padding: 26, minHeight: 380 }}>
          {step === 0 && (
            <div key="s0" className="fade-up" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <span className="label">Your hotel</span>
              <div className="grid-2" style={{ gap: 10 }}>
                <Field label="Hotel name" value="The Willow House" />
                <Field label="Town" value="Healdsburg, CA" />
              </div>
              <span style={{ border: "1.5px solid var(--ink)", borderRadius: 12, padding: "10px 12px", display: "flex", flexDirection: "column", gap: 6 }}>
                <span className="muted" style={{ fontSize: 11 }}>What guests love</span>
                <span className="chips">{[["Vineyard views", "var(--lime)"], ["Wood-fired dinners", "var(--petal)"], ["Outdoor soaking tubs", "var(--mint)"], ["Fire pit at four", "var(--butter)"]].map(([t, bg], i) => <span key={t} className="pill" style={{ background: bg, fontSize: 13, fontWeight: 400, opacity: 0, animation: `fadeUp .4s ease forwards ${0.2 + i * 0.2}s` }}>{t}</span>)}</span>
              </span>
              <div className="grid-2" style={{ gap: 10 }}>
                <Field label="Rooms from" value="$420 a night" />
                <Field label="Voice" value="Warm and personal" />
              </div>
            </div>
          )}
          {step === 1 && <InboxFinder />}
          {step === 2 && <OccasionPicker run={on} />}
          {step === 3 && (
            <div key="s3" className="fade-up" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <span className="label">Send to the right guests</span>
              <div className="chips">{[["Past guests · 2,418", true], ["VIP · 86", false], ["Haven't stayed in a year · 644", false]].map(([t, a], i) => <span key={String(t)} className="pill" style={{ background: a ? "var(--ink)" : "#fff", color: a ? "#fff" : "var(--ink)", border: a ? 0 : "1px solid #e6e2d8", padding: "6px 12px", fontSize: 13, opacity: 0, animation: `fadeUp .4s ease forwards ${0.1 + i * 0.15}s` }}>{t}</span>)}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 22, flexWrap: "wrap" }}>
                <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden><circle cx="60" cy="60" r="50" fill="none" stroke="#f3f1ea" strokeWidth="12" /><circle cx="60" cy="60" r="50" fill="none" stroke="#a9eba9" strokeWidth="12" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset="1" transform="rotate(-90 60 60)" style={{ animation: "ring 3s ease forwards .3s" }} /><text x="60" y="66" textAnchor="middle" fontSize="20" fontWeight="500" fill="#001f1f">54%</text></svg>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}><span className="muted" style={{ fontSize: 13 }}>Opened in the first 24 hours</span><span style={{ fontSize: 40, fontWeight: 500, lineHeight: 1 }}>$7,960</span><span style={{ fontSize: 13, color: "var(--forest)", fontWeight: 500 }}>booked direct · $0 booking-site fees</span></div>
              </div>
              <span style={{ background: "var(--parch)", borderRadius: 12, padding: "10px 14px", fontSize: 13, color: "var(--slate)" }}>✓ Sent from your own address at 10:00 AM in each guest&apos;s time zone · example numbers</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return <span style={{ border: "1px solid #e6e2d8", borderRadius: 12, padding: "10px 12px", display: "flex", flexDirection: "column", gap: 2 }}><span className="muted" style={{ fontSize: 11 }}>{label}</span><span style={{ fontSize: 15 }}>{value}</span></span>;
}

function AuditRow({ label, to, on, k }: { label: string; to: number; on: boolean; k: number }) {
  return <span style={{ display: "flex", justifyContent: "space-between", padding: "12px 0", borderTop: "1px solid #f0eee8", fontSize: 15, opacity: on ? 1 : 0, transform: on ? "none" : "translateX(-8px)", transition: `opacity .5s ease ${0.3 + k * 0.15}s, transform .5s ease ${0.3 + k * 0.15}s` }}><span>{label}</span><b style={{ fontWeight: 500 }}><CountUp to={to} on={on} ms={1100} /></b></span>;
}
const LIVE: [string, string][] = [["Sarah M. · 2 rooms, Dec 19–21", "$1,374"], ["James K. · 3 nights, pet-friendly?", "$960"], ["Lee wedding · 12 rooms in June", "$8,200"]];

export function InboxAudit() {
  const { user } = useAuth();
  const card = useRef<HTMLDivElement>(null);
  const on = useInView(card, "0px");
  const [k, setK] = useState(0);
  useEffect(() => { if (!on) return; const id = setInterval(() => setK((x) => (x + 1) % LIVE.length), 2400); return () => clearInterval(id); }, [on]);
  const rows: [string, number][] = [["Never got a reply", 17], ["Quote sent, no follow-up", 9], ["Weddings and groups", 6]];
  return (
    <section id="inbox-audit" className="container" style={{ paddingBottom: 116 }}>
      <div className="grid-2 audit-grid" style={{ alignItems: "center", gap: 40, background: "var(--ink)", color: "#fff", borderRadius: 32, padding: "clamp(28px,5vw,56px)" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <span className="badge" style={{ background: "var(--meadow)", color: "var(--ink)", paddingRight: 12 }}>Free inbox audit</span>
          <h2 className="h2" style={{ color: "#fff" }}>How many bookings are waiting in your inbox?</h2>
          <p className="lead" style={{ color: "#b9cbc9" }}>Connect your reservations email. In about a minute you&apos;ll see every guest who asked about a stay and never got a reply, and what those stays are worth. We draft the replies; you check and send.</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href={user ? "/inbox" : "/signup?audit=1"} className="btn btn-meadow">See my missed bookings, free</Link>
          </div>
          <p style={{ color: "#8fa6a4", fontSize: 13 }}>Read-only. Nothing is sent without you. Works with Gmail, Google Workspace, Outlook and Microsoft 365.</p>
        </div>
        <div ref={card} style={{ background: "#fff", color: "var(--ink)", borderRadius: 24, padding: 26, display: "flex", flexDirection: "column", gap: 14 }}>
          <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><span className="muted" style={{ fontSize: 13 }}>Example audit report</span><span className="pill" style={{ background: "var(--meadow)", color: "var(--forest)", fontSize: 12, gap: 6 }}><span style={{ position: "relative", width: 7, height: 7 }}><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--forest)" }} /><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--forest)", animation: "ping 1.6s ease-out infinite" }} /></span>Checking inbox</span></span>
          <span style={{ fontSize: 46, fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1 }}><CountUp to={12450} on={on} ms={1600} prefix="$" /></span>
          <span style={{ fontSize: 15 }}>in stays still waiting for a reply</span>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {rows.map(([l, v], i) => <AuditRow key={l} label={l} to={v} on={on} k={i} />)}
          </div>
          <span key={k} className="fade-up" style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", background: "var(--lav)", color: "var(--iris)", borderRadius: 12, padding: "10px 14px", fontSize: 14 }}><span>Reply drafted · {LIVE[k][0]}</span><b style={{ fontWeight: 500 }}>{LIVE[k][1]}</b></span>
          <span className="muted" style={{ fontSize: 12 }}>Example numbers. Your audit uses your own inbox.</span>
        </div>
      </div>
    </section>
  );
}

const RADAR_EVENTS: [string, string, string, string][] = [["MAR", "14", "Jazz & Wine Festival", "0.6 mi"], ["APR", "2", "Spring Food & Wine Classic", "1.1 mi"], ["APR", "19", "Baseball home opener", "2.4 mi"]];

/** Event Radar: the events near a hotel, each turned into a page that sends guests to book with it. */
export function EventRadar() {
  const { user } = useAuth();
  const card = useRef<HTMLDivElement>(null);
  const on = useInView(card, "0px");
  const [k, setK] = useState(0);
  useEffect(() => { if (!on) return; const id = setInterval(() => setK((x) => (x + 1) % RADAR_EVENTS.length), 2400); return () => clearInterval(id); }, [on]);
  const e = RADAR_EVENTS[k];
  return (
    <section id="event-radar" className="container" style={{ paddingBottom: 116 }}>
      <div className="grid-2 audit-grid" style={{ alignItems: "center", gap: 40, background: "var(--ink)", color: "#fff", borderRadius: 32, padding: "clamp(28px,5vw,56px)" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <span className="badge" style={{ background: "var(--meadow)", color: "var(--ink)", paddingRight: 12 }}>Event Radar</span>
          <h2 className="h2" style={{ color: "#fff" }}>Big nights near you fill rooms. Be the hotel they find.</h2>
          <p className="lead" style={{ color: "#b9cbc9" }}>Every day we check concerts, games, shows and festivals near your hotel. Each one gets its own page on Google, &ldquo;where to stay for&hellip;&rdquo;, with your hotel on it and a Book now button that goes to your own booking engine.</p>
          <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
            {[["Your hotel page", "built from your website in about a minute"], ["Events nearby", "matched every day, each with its own page"], ["Booking clicks", "straight to your engine, no commission"]].map(([b, t], i) => (
              <li key={b} style={{ display: "flex", gap: 12, alignItems: "center", fontSize: 16, color: "#d7e3e1" }}><span style={{ width: 26, height: 26, flex: "none", borderRadius: "50%", background: "var(--meadow)", color: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 500 }}>{i + 1}</span><span><b style={{ fontWeight: 500, color: "#fff" }}>{b}</b>, {t}</span></li>
            ))}
          </ol>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href={user ? "/events" : "/signup"} className="btn btn-meadow">See events near my hotel</Link>
          </div>
          <p style={{ color: "#8fa6a4", fontSize: 13 }}>Included in the 30-day free trial. Event details from public listings, updated daily.</p>
        </div>
        <div ref={card} style={{ background: "#fff", color: "var(--ink)", borderRadius: 24, padding: 26, display: "flex", flexDirection: "column", gap: 14 }}>
          <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><span className="muted" style={{ fontSize: 13 }}>Near The Willow House</span><span className="pill" style={{ background: "var(--meadow)", color: "var(--forest)", fontSize: 12, gap: 6 }}><span style={{ position: "relative", width: 7, height: 7 }}><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--forest)" }} /><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--forest)", animation: "ping 1.6s ease-out infinite" }} /></span>Checked today</span></span>
          <span style={{ fontSize: 46, fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1 }}><CountUp to={128} on={on} ms={1400} /></span>
          <span style={{ fontSize: 15 }}>events within 25 miles this season</span>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {RADAR_EVENTS.map(([m, d, n, mi], i) => (
              <span key={n} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "12px 0", borderTop: "1px solid #f0eee8", fontSize: 15, opacity: on ? 1 : 0, transform: on ? "none" : "translateX(-8px)", transition: `opacity .5s ease ${0.3 + i * 0.15}s, transform .5s ease ${0.3 + i * 0.15}s` }}>
                <span style={{ display: "flex", gap: 12, minWidth: 0 }}><b style={{ fontWeight: 500, width: 52, flex: "none" }}>{m} {d}</b><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n}</span></span>
                <span className="muted" style={{ flex: "none" }}>{mi}</span>
              </span>
            ))}
          </div>
          <span key={k} className="fade-up" style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", background: "var(--lav)", color: "var(--iris)", borderRadius: 12, padding: "10px 14px", fontSize: 14 }}><span style={{ minWidth: 0 }}>Page live · Where to stay for {e[2]}</span><b style={{ fontWeight: 500, flex: "none" }}>Book now →</b></span>
          <span className="muted" style={{ fontSize: 12 }}>Example hotel and events. Yours are matched to your address.</span>
        </div>
      </div>
    </section>
  );
}

export function Calculator() {
  const [rooms, setRooms] = useState(24);
  const [rate, setRate] = useState(380);
  const [share, setShare] = useState(60);
  const cost = Math.round(rooms * 365 * 0.65 * (share / 100) * rate * 0.18);
  const fmt = (n: number) => n.toLocaleString("en-US");
  const range = (label: string, v: string, val: number, min: number, max: number, step: number, set: (n: number) => void) => (
    <label style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 14, color: "var(--lichen)" }}>{label} <b style={{ color: "var(--ink)", fontSize: 22, fontWeight: 500 }}>{v}</b>
      <input type="range" min={min} max={max} step={step} value={val} onChange={(e) => set(+e.target.value)} style={{ accentColor: "#001f1f", width: "100%" }} />
    </label>
  );
  return (
    <section id="calc" className="container" style={{ paddingBottom: 116 }}>
      <div className="sh" style={{ background: "#fff", borderRadius: 29, padding: "clamp(24px,4vw,48px)", display: "flex", flexWrap: "wrap", gap: 48 }}>
        <div style={{ flex: "1 1 400px", display: "flex", flexDirection: "column", gap: 24 }}>
          <span className="badge">OTA calculator<span className="dot">→</span></span>
          <h2 className="h2">What do booking sites cost you each year?</h2>
          {range("Rooms", String(rooms), rooms, 5, 150, 1, setRooms)}
          {range("Average nightly rate", `$${rate}`, rate, 100, 1200, 10, setRate)}
          {range("Share of bookings from OTAs", `${share}%`, share, 10, 90, 5, setShare)}
        </div>
        <div style={{ flex: "1 1 400px", background: "var(--lav)", borderRadius: 18, padding: 40, display: "flex", flexDirection: "column", justifyContent: "center", gap: 16 }}>
          <span className="label" style={{ color: "var(--slate)" }}>Commission paid to OTAs per year</span>
          <span style={{ fontSize: "clamp(52px,6vw,76px)", fontWeight: 500, lineHeight: 0.95, letterSpacing: "-0.024em" }}>${fmt(cost)}</span>
          <span style={{ fontSize: 17, color: "var(--slate)" }}>Move 1 in 10 of those bookings to direct and you keep <b style={{ color: "var(--ink)", fontWeight: 500 }}>${fmt(Math.round(cost * 0.1))}</b> a year.</span>
          <span className="muted" style={{ fontSize: 13 }}>Assumes 65% occupancy and an 18% average commission.</span>
          <Link href="/signup" className="btn" style={{ alignSelf: "flex-start" }}>Win back direct bookings, free</Link>
        </div>
      </div>
    </section>
  );
}

const occasions = [["Valentine's Day", "Feb 14"], ["Presidents' Day", "Feb 15"], ["Spring getaways", "Mar 15"], ["Mother's Day", "May 9"], ["Memorial Day", "May 31"], ["Father's Day", "Jun 20"], ["Fourth of July", "Jul 4"], ["Labor Day", "Sep 6"], ["Fall foliage", "Oct 1"], ["Thanksgiving", "Nov 25"], ["Black Friday", "Nov 26"], ["Holiday gift cards", "Dec 10"], ["Christmas", "Dec 25"], ["New Year's Eve", "Dec 31"]];
const pal = [["#e4f7f9", "#003d3d"], ["#f8fbe7", "#515c0b"], ["#e1e1fa", "#652ea3"], ["#fde5ff", "#7a2251"], ["#fff3c2", "#a36a14"], ["#cdface", "#2a4e1c"]];

export function Occasions() {
  const row = [...occasions, ...occasions];
  return (
    <section aria-label="Occasions" className="marquee-mask" style={{ padding: "44px 0 52px" }}>
      <div className="marquee">
        {row.map(([n, d], i) => (
          <span key={i} className="lift" aria-hidden={i >= occasions.length} style={{ flex: "none", display: "inline-flex", alignItems: "center", gap: 10, background: "#fff", borderRadius: 29, padding: "12px 20px 12px 16px", boxShadow: "rgba(0,31,31,.04) 0 3px 3px -1.5px, rgba(0,31,31,.06) 0 0 0 1px", whiteSpace: "nowrap" }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: pal[i % 6][1], boxShadow: `0 0 0 4px ${pal[i % 6][0]}` }} />
            <span style={{ fontSize: 16, fontWeight: 500 }}>{n}</span>
            <span style={{ fontSize: 14, color: "var(--mist)" }}>{d}</span>
          </span>
        ))}
      </div>
    </section>
  );
}

const tools = [["Gmail", "gmail"], ["Mailchimp", "mailchimp"], ["Klaviyo", "klaviyo"], ["Brevo", "brevo"], ["Google Business", "google"], ["Tripadvisor", "tripadvisor"], ["Cloudbeds", "cloudbeds", "soon"], ["Mews", "mews", "soon"]];

export function Tools() {
  const row = [...tools, ...tools];
  return (
    <section aria-label="Works with your tools" className="container" style={{ paddingBottom: 116 }}>
      <div style={{ borderRadius: 29, padding: "52px 0", background: "linear-gradient(120deg,#7c6cf2 0%,#6d74f6 40%,#5b9cf3 75%,#8fc8f7 100%)", display: "flex", flexDirection: "column", alignItems: "center", gap: 18, textAlign: "center", overflow: "hidden" }}>
        <span className="badge" style={{ alignSelf: "center", background: "#fff", border: 0 }}>Works with<span className="dot" style={{ color: "#fff" }}>→</span></span>
        <h2 className="h2" style={{ color: "#fff", padding: "0 24px" }}>Works with what you already use</h2>
        <p style={{ fontSize: 19, color: "#eef0ff", maxWidth: 660, padding: "0 24px" }}>Connect Gmail or Outlook and reply from your own address. Paste emails into Mailchimp, Klaviyo or Brevo if you like. Answer Google and Tripadvisor reviews in the same place.</p>
        <div style={{ width: "100%", overflow: "hidden", marginTop: 10 }}>
          <div className="marquee" style={{ gap: 10, animationDuration: "45s" }}>
            {row.map(([n, f, soon], i) => (
              <span key={i} aria-hidden={i >= tools.length} style={{ position: "relative", width: 104, height: 96, borderRadius: 18, background: "rgba(255,255,255,.94)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 7, flex: "none" }}>
                <Image src={`/logos/${f}.png`} alt={n} width={44} height={44} style={{ borderRadius: 12, objectFit: "cover", boxShadow: "0 0 0 1px rgba(0,31,31,.06), 0 8px 16px -8px rgba(0,31,31,.25)" }} />
                <span style={{ fontSize: 11.5, fontWeight: 500 }}>{n}</span>
                {soon && <span className="pill" style={{ position: "absolute", top: 6, right: 6, background: "var(--butter)", color: "var(--saffron)", padding: "1px 7px", fontSize: 10 }}>Soon</span>}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const plans = [
  { name: "Free trial", price: "$0", per: "for 30 days", for: "Try everything with your own guests and inbox.", guests: "Up to 200 guests", feat: ["100 Emails / 12 hrs|The limit resets every 12 hours", "Lost Revenue Audit|See what your inbox left unanswered, open 5 enquiries", "Try Replies & Proposal|3 replies and 1 proposal", "30 Email Designs|Every hotel template", "Review Replies + Holiday Calendar|Answer reviews, plan around US holidays"], cta: "Start free trial", pop: false, tint: "var(--meadow)" },
  { name: "Essential", price: "$39", per: "/ month", for: "For inns and B&Bs getting organized.", guests: "Up to 1,000 guests", feat: ["Campaigns|Email up to 1,000 guests", "Your Voice|Every email written the way your hotel speaks", "Revenue Recovery Inbox|Every enquiry, replies from your own address", "Review Replies|Thoughtful answers to guest reviews", "Results|Enquiries, bookings and reply time"], cta: "Choose Essential", pop: false, tint: "" },
  { name: "Pro", price: "$89", per: "/ month", for: "One direct booking a month pays for it.", guests: "Up to 10,000 guests", feat: ["Everything in Essential|For up to 10,000 guests", "Auto Reply & Follow-up|Guests hear back in minutes, quiet quotes get a nudge", "1-Click Proposals|The guest presses Accept and the booking is confirmed", "Guest Journey|Welcome, review request and come-back emails", "Morning Briefing + Monthly Report|Who is waiting today, what you recovered each month"], cta: "Choose Pro", pop: true, tint: "" },
  { name: "Group", price: "Custom", per: "", for: "For several hotels or more than 10,000 guests.", guests: "10,000+ guests", feat: ["Everything in Pro|For more than 10,000 guests", "Multi-Hotel Pricing|One price for several hotels", "Outlook / Microsoft 365|We help connect your mailbox", "Done-for-You Setup|We set it up with you", "Dedicated Support|Talk to a real person"], cta: "Talk to sales", pop: false, tint: "" },
];

export function Pricing() {
  const { user } = useAuth();
  // Paid plans go straight to checkout: through Billing if signed in, after signup if not.
  const planHref = (name: string) => {
    if (name === "Group") return "/contact";
    if (name === "Free trial") return user ? "/dashboard" : "/signup";
    const id = name === "Pro" ? "pro" : "essential";
    return user ? `/billing?start=${id}` : `/signup?plan=${id}`;
  };
  return (
    <section id="pricing" className="container" style={{ paddingBottom: 116, display: "flex", flexDirection: "column", gap: 36 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "center", textAlign: "center" }}>
        <span className="badge" style={{ alignSelf: "center" }}>Pricing<span className="dot">→</span></span>
        <h2 className="h2">Less than one OTA booking a month</h2>
        <p className="lead" style={{ maxWidth: 560 }}>Start with a 30-day free trial, then pick a plan by the size of your guest list. No setup fee, no commission, cancel anytime.</p>
        <span className="pill" style={{ alignSelf: "center", background: "#fff", fontSize: 13 }}>Tip: point at or tap any feature to see what it does</span>
      </div>
      <div className="grid-4 pricing-grid">
        {plans.map((p) => (
          <div key={p.name} className="sh lift" style={{ background: p.pop ? "var(--lav)" : "#fff", border: p.tint ? "1.5px dashed var(--forest)" : undefined, borderRadius: 26, padding: 26, display: "flex", flexDirection: "column", gap: 14 }}>
            <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><span style={{ fontSize: 20, fontWeight: 500 }}>{p.name}</span>{p.pop && <span className="pill" style={{ background: "var(--meadow)", border: "1px solid var(--ink)" }}>Most chosen</span>}</span>
            <span><span style={{ fontSize: 42, fontWeight: 500, letterSpacing: "-0.024em" }}>{p.price}</span><span className="muted"> {p.per}</span></span>
            <span className="muted" style={{ fontSize: 15, minHeight: 42 }}>{p.for}</span>
            <span style={{ alignSelf: "flex-start", fontSize: 14, fontWeight: 500, background: p.pop ? "#fff" : p.tint || "var(--mint)", borderRadius: 12, padding: "7px 11px" }}>{p.guests}</span>
            <FeatureList items={p.feat} pop={p.pop} />
            <Link href={planHref(p.name)} className={p.pop ? "btn" : "btn btn-o"} style={{ marginTop: "auto" }}>{p.cta}</Link>
          </div>
        ))}
      </div>
      <p className="muted" style={{ textAlign: "center", fontSize: 14 }}>Prices in US dollars. Cancel anytime · No setup fee · No booking commission. Every email includes an unsubscribe link and your address, as US law requires.</p>
    </section>
  );
}


export function Faq() {
  return (
    <section id="faq" style={{ maxWidth: 860, margin: "0 auto", padding: "0 24px 116px" }}>
      <h2 className="h2" style={{ marginBottom: 24 }}>Questions</h2>
      {faq.map(([q, a]) => (
        <details key={q} style={{ borderTop: "1px solid rgba(0,31,31,.12)", padding: "6px 0 18px" }}>
          <summary style={{ display: "flex", justifyContent: "space-between", gap: 16, fontSize: 19, fontWeight: 500, minHeight: 52, alignItems: "center", cursor: "pointer", listStyle: "none" }}>{q}<span aria-hidden style={{ width: 28, height: 28, borderRadius: "50%", background: "var(--meadow)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>+</span></summary>
          <p style={{ marginTop: 4, lineHeight: 1.45, color: "var(--lichen)", fontSize: 17 }}>{a}</p>
        </details>
      ))}
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="container" style={{ paddingBottom: 72 }}>
      <div style={{ background: "var(--ink)", borderRadius: 29, padding: "72px clamp(24px,4vw,48px)", display: "flex", flexWrap: "wrap", gap: 28, alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 720 }}>
          <h2 style={{ fontSize: "clamp(40px,4.6vw,64px)", lineHeight: 0.95, color: "#fff" }}>Your next booking might already be in your inbox</h2>
          <p style={{ fontSize: 18, color: "#b9cbc9" }}>Free for 30 days, no card needed. See who is waiting and reply in minutes.</p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/signup" className="btn btn-meadow">Start my 30-day free trial</Link>
          <Link href="/signup?audit=1" className="btn btn-o" style={{ color: "#fff", borderColor: "#fff", background: "transparent" }}>See my missed bookings</Link>
        </div>
      </div>
    </section>
  );
}

function FeatureList({ items, pop }: { items: string[]; pop: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  const touch = useRef(false);
  const hi = pop ? "#fff" : "var(--mint)";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }} onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(null)}>
      {items.map((f, i) => {
        const [n, d] = f.split("|");
        const on = open === i;
        return (
          <button key={n} type="button" aria-expanded={on}
            onPointerEnter={(e) => { if (e.pointerType === "mouse") setOpen(i); }}
            onPointerDown={(e) => { touch.current = e.pointerType !== "mouse"; }}
            onClick={() => setOpen(touch.current ? (on ? null : i) : i)}
            style={{ all: "unset", cursor: "pointer", display: "block", borderRadius: 12, padding: "9px 10px", margin: "0 -10px", background: on ? hi : "transparent", transition: "background .25s ease" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, fontWeight: 500 }}>
              <span aria-hidden="true" style={{ width: 20, height: 20, borderRadius: "50%", flex: "none", display: "grid", placeItems: "center", fontSize: 11,
                background: on ? "var(--ink)" : "transparent", color: on ? "#fff" : "var(--ink)", border: "1.5px solid var(--ink)", transition: "all .25s ease", transform: on ? "scale(1.08)" : "scale(1)" }}>✓</span>
              <span style={{ flex: 1 }}>{n}</span>
              <span aria-hidden="true" style={{ fontSize: 16, lineHeight: 1, opacity: on ? 1 : 0.35, transition: "transform .3s ease, opacity .25s", transform: on ? "rotate(45deg)" : "none" }}>+</span>
            </span>
            <span style={{ display: "grid", gridTemplateRows: on ? "1fr" : "0fr", transition: "grid-template-rows .3s ease" }}>
              <span style={{ overflow: "hidden" }}>
                <span className="muted" style={{ display: "block", fontSize: 13, lineHeight: 1.45, padding: "6px 0 2px 30px", opacity: on ? 1 : 0, transform: on ? "translateY(0)" : "translateY(-4px)", transition: "opacity .3s ease .05s, transform .3s ease .05s" }}>{d}</span>
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
