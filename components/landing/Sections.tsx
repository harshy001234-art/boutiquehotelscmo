"use client";
import { faq } from "@/lib/faq";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useInView, useReducedMotion } from "@/lib/useInView";
import { CountUp } from "./CountUp";

const steps = [
  { t: "Tell us about your hotel", d: "Paste your website. We fill in rooms, prices and your voice.", stat: "5 min" },
  { t: "Connect your inbox", d: "Every enquiry found, a reply drafted for each.", stat: "1 min" },
  { t: "Pick an occasion", d: "Choose a holiday. The email is written in your colors.", stat: "30 sec" },
  { t: "Send. Guests book with you", d: "From your own address, to the right guests. No OTA fee.", stat: "0% fee" },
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
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!on || reduced) return;
    const id = setInterval(() => setStep((s) => (s + 1) % steps.length), 6000);
    return () => clearInterval(id);
  }, [tick, on, reduced]);
  const go = (i: number) => { setStep(i); setTick((x) => x + 1); };
  return (
    <section ref={root} id="how" className="container" style={{ paddingBottom: 116, display: "flex", flexDirection: "column", gap: 36 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "20px 48px", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: "1 1 460px" }}>
          <span className="badge">How it works<span className="dot">→</span></span>
          <h2 className="h2">Up and running in five minutes</h2>
        </div>
        <p className="lead" style={{ flex: "1 1 320px", maxWidth: 400 }}>No agency, no designer. Nothing goes out until you say so.</p>
      </div>
      <div data-rv className="grid-2 card-pad" style={{ background: "var(--butter)", borderRadius: 29, padding: 28, gridTemplateColumns: "minmax(0,.9fr) minmax(0,1.1fr)", gap: 28 }}>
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
        <div className="sh card-pad hw-panel">
          {step === 0 && (
            <div key="s0" className="fade-up" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}><span className="label">Your hotel</span><span className="pill" style={{ background: "var(--parch)", color: "var(--slate)", fontSize: 12 }}>Filled from willowhouse.com</span></span>
              <div className="grid-2" style={{ gap: 10 }}>
                <Field label="Hotel name" value="The Willow House" delay={150} run={on} />
                <Field label="Town" value="Healdsburg, CA" delay={700} run={on} />
              </div>
              <span style={{ border: "1.5px solid var(--ink)", borderRadius: 12, padding: "10px 12px", display: "flex", flexDirection: "column", gap: 6 }}>
                <span className="muted" style={{ fontSize: 11 }}>What guests love</span>
                <span className="chips">{[["Vineyard views", "var(--lime)"], ["Wood-fired dinners", "var(--petal)"], ["Outdoor soaking tubs", "var(--mint)"], ["Fire pit at four", "var(--butter)"]].map(([t, bg], i) => <span key={t} className="pill" style={{ background: bg, fontSize: 13, fontWeight: 400, opacity: 0, animation: `fadeUp .4s ease forwards ${0.2 + i * 0.2}s` }}>{t}</span>)}</span>
              </span>
              <div className="grid-2" style={{ gap: 10 }}>
                <Field label="Rooms from" value="$420 a night" delay={1700} run={on} />
                <Field label="Voice" value="Warm and personal" delay={2200} run={on} />
              </div>
            </div>
          )}
          {step === 1 && <InboxFinder />}
          {step === 2 && <OccasionPicker run={on && !reduced} />}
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

/** Types its text in after `delay` ms, like the setup form filling itself from a website. */
function TypeIn({ text, delay = 0, run }: { text: string; delay?: number; run: boolean }) {
  const node = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const finished = useRef(false);
  useEffect(() => {
    const el = node.current;
    if (!el) return;
    if (reduced || finished.current) { el.textContent = text; return; }
    if (!run) return;
    let index = 0;
    let timer: ReturnType<typeof setTimeout>;
    const type = () => {
      el.textContent = text.slice(0, ++index);
      if (index < text.length) timer = setTimeout(type, 45);
      else finished.current = true;
    };
    timer = setTimeout(type, delay);
    return () => clearTimeout(timer);
  }, [text, delay, run, reduced]);
  return <span ref={node}>{text}</span>;
}
function Field({ label, value, delay = 0, run }: { label: string; value: string; delay?: number; run: boolean }) {
  return <span className="hw-field"><span className="muted" style={{ fontSize: 11 }}>{label}</span><span style={{ fontSize: 15, minHeight: 20 }}><TypeIn text={value} delay={delay} run={run} /></span></span>;
}

/** A number that glides from its last value to the new one. */
function Tween({ to, prefix = "", ms = 700 }: { to: number; prefix?: string; ms?: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    const node = el.current; if (!node) return;
    if (reduced) { node.textContent = prefix + to.toLocaleString("en-US"); from.current = to; return; }
    const a = from.current, t0 = performance.now(); let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms), v = Math.round(a + (to - a) * (1 - Math.pow(1 - k, 3)));
      node.textContent = prefix + v.toLocaleString("en-US");
      if (k < 1) raf = requestAnimationFrame(step); else from.current = to;
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); from.current = to; };
  }, [to, prefix, ms, reduced]);
  return <span ref={el} style={{ fontVariantNumeric: "tabular-nums" }}>{prefix + to.toLocaleString("en-US")}</span>;
}

const FOUND = [
  { n: "Sarah M.", a: "2 rooms · Dec 19–21", t: "No reply · 4 days", v: 1374, c: "var(--butter)" },
  { n: "Lee wedding", a: "12 rooms · June 14", t: "Quote sent · no follow-up", v: 8200, c: "var(--petal)" },
  { n: "Ana R.", a: "Anniversary · 2 nights", t: "No reply · 6 days", v: 1916, c: "var(--mint)" },
  { n: "James K.", a: "3 nights · pet-friendly?", t: "No reply · 2 days", v: 960, c: "var(--lav)" },
];

export function InboxAudit() {
  const { user } = useAuth();
  const card = useRef<HTMLDivElement>(null);
  const on = useInView(card, "0px");
  const reduced = useReducedMotion();
  const [p, setP] = useState(0);
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    if (!on) return;
    if (reduced) { setP(6); return; }
    const id = setInterval(() => setP((x) => { if (x >= 7) { setCycle((c) => c + 1); return 0; } return x + 1; }), 1100);
    return () => clearInterval(id);
  }, [on, reduced]);
  const shown = Math.min(p, FOUND.length);
  const total = FOUND.slice(0, shown).reduce((s, f) => s + f.v, 0);
  return (
    <section id="inbox-audit" className="container" style={{ paddingBottom: 116 }}>
      <div data-rv className="ia-band">
        <div className="ia-copy">
          <span className="badge" style={{ background: "var(--meadow)", color: "var(--ink)", paddingRight: 12, alignSelf: "flex-start" }}>Free inbox audit</span>
          <h2 className="h2" style={{ color: "#fff" }}>How many bookings are waiting in your inbox?</h2>
          <p className="lead" style={{ color: "#b9cbc9" }}>Connect your reservations email. In a minute, see every guest who never got a reply, and what they&apos;re worth.</p>
          <Link href={user ? "/inbox" : "/signup?audit=1"} className="btn btn-meadow" style={{ alignSelf: "flex-start" }}>See my missed bookings, free</Link>
          <ul className="ia-trust">
            {["Read-only access", "Nothing sent without you", "Gmail, Outlook, Microsoft 365"].map((t) => <li key={t}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>{t}</li>)}
          </ul>
        </div>
        <div className="ia-stage">
          <span className="ia-glow" aria-hidden />
          <div ref={card} className="ia-card">
            <div className="ia-top">
              <span><span className="muted" style={{ fontSize: 13 }}>Inbox audit · example</span></span>
              <span className={`ia-live${p >= 5 ? " done" : ""}`}><i />{p >= 5 ? "Audit ready" : "Scanning inbox"}</span>
            </div>
            <div className="ia-total"><b><Tween to={total} prefix="$" /></b><span>in stays still waiting for a reply</span></div>
            <div className="ia-bar"><span style={{ transform: `scaleX(${Math.min(1, p / 5)})` }} /></div>
            <span className="ia-scan muted"><Tween to={Math.round(Math.min(1, p / 5) * 1284)} ms={1000} /> of 1,284 emails checked</span>
            <div className="ia-list" key={cycle}>
              {FOUND.map((f, k) => (
                <div key={f.n} className={`ia-row${k < shown ? " in" : ""}`}>
                  <span className="ia-av" style={{ background: f.c }}>{f.n[0]}</span>
                  <span className="ia-who"><b>{f.n}</b><span>{f.a}</span></span>
                  <span className="ia-val"><b>${f.v.toLocaleString("en-US")}</b><span>{f.t}</span></span>
                </div>
              ))}
            </div>
            <span className={`ia-foot${p >= 5 ? " in" : ""}`}>✓ 4 replies drafted in your voice · you check and send</span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* Example events around a hotel. a = angle clockwise from north, r = distance from centre (0–1). */
const RADAR_EVENTS = [
  { d: "Mar 14", n: "Jazz & Wine Festival", mi: "0.6 mi", a: 38, r: 0.3 },
  { d: "Apr 2", n: "Spring Food & Wine Classic", mi: "1.1 mi", a: 128, r: 0.5 },
  { d: "Apr 19", n: "Baseball home opener", mi: "2.4 mi", a: 212, r: 0.72 },
  { d: "May 8", n: "Arena concert night", mi: "3.0 mi", a: 300, r: 0.84 },
];
const SWEEP = 4.8;

/** Event Radar: the events near a hotel, each turned into a page that sends guests to book with it. */
export function EventRadar() {
  const { user } = useAuth();
  const card = useRef<HTMLDivElement>(null);
  const on = useInView(card, "0px");
  const reduced = useReducedMotion();
  const [k, setK] = useState(0);
  useEffect(() => { if (!on || reduced) return; const id = setInterval(() => setK((x) => (x + 1) % RADAR_EVENTS.length), 2400); return () => clearInterval(id); }, [on, reduced]);
  const e = RADAR_EVENTS[k];
  return (
    <section id="event-radar" className="container" style={{ paddingBottom: 116 }}>
      <div data-rv className="sh lr-band">
        <div ref={card} className="lr-panel">
          <div className="lr-head"><span>Near The Willow House</span><span className="lr-live"><i />Checked today</span></div>
          <div className="lr-scope" aria-hidden>
            <svg viewBox="0 0 200 200" className="lr-grid">
              {[96, 72, 48, 24].map((r) => <circle key={r} cx="100" cy="100" r={r} />)}
              <path d="M100 4v192M4 100h192" />
            </svg>
            <span className="lr-sweep" style={{ animationDuration: `${SWEEP}s` }} />
            {RADAR_EVENTS.map((x, i) => {
              const rad = (x.a * Math.PI) / 180;
              return (
                <span key={x.n} className={`lr-pin${i === k ? " on" : ""}`} style={{ left: `${50 + Math.sin(rad) * x.r * 48}%`, top: `${50 - Math.cos(rad) * x.r * 48}%`, animationDelay: `${(x.a / 360) * SWEEP}s`, animationDuration: `${SWEEP}s` }}>
                  <span className="lr-lbl">{x.d}</span>
                </span>
              );
            })}
            <span className="lr-you">Your hotel</span>
          </div>
          <div className="lr-count"><b><CountUp to={128} on={on} ms={1400} /></b><span>events within 25 miles this season</span></div>
          <span key={k} className="fade-up lr-page"><span style={{ minWidth: 0 }}><span className="lr-page-k">Page live · {e.mi}</span>Where to stay for {e.n}</span><b>Book now →</b></span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <span className="badge" style={{ alignSelf: "flex-start", paddingRight: 12 }}>Event Radar</span>
          <h2 className="h2">Big nights near you fill rooms. Be the hotel they find.</h2>
          <p className="lead">We find concerts, games and festivals near you every day. Each gets its own Google page with your hotel and a Book now button.</p>
          <div className="lr-steps">
            {[["1", "Your hotel page", "Built from your website in a minute"], ["2", "Events nearby", "Matched daily, each with a page"], ["3", "Booking clicks", "Straight to your engine, $0 fee"]].map(([n, b, t]) => (
              <div key={n} className="lr-step"><span>{n}</span><b>{b}</b><p>{t}</p></div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href={user ? "/events" : "/signup"} className="btn">See events near my hotel</Link>
          </div>
          <p className="muted" style={{ fontSize: 13 }}>Included in the 30-day free trial. Event details from public listings, updated daily.</p>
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
      <div data-rv className="sh" style={{ background: "#fff", borderRadius: 29, padding: "clamp(24px,4vw,48px)", display: "flex", flexWrap: "wrap", gap: 48 }}>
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
          <Link href="/signup" className="btn" style={{ alignSelf: "flex-start" }}>Start free trial</Link>
        </div>
      </div>
    </section>
  );
}

/* Holidays and big events, in date order. Event dates follow each event's yearly rule for 2027. */
const occasions: [string, string, "h" | "e"][] = [["Mardi Gras", "Feb 9", "e"], ["Valentine's Day", "Feb 14", "h"], ["St. Patrick's Day parades", "Mar 17", "e"], ["Holi", "Mar 22", "h"], ["Easter weekend", "Mar 26", "h"], ["Boston Marathon", "Apr 19", "e"], ["Kentucky Derby", "May 1", "e"], ["Mother's Day", "May 9", "h"], ["Father's Day", "Jun 20", "h"], ["Fourth of July", "Jul 4", "h"], ["Oktoberfest", "Sep 18", "e"], ["Autumn getaways", "Oct 1", "h"], ["Chicago Marathon", "Oct 10", "e"], ["Diwali", "Oct 29", "h"], ["NYC Marathon", "Nov 7", "e"], ["Thanksgiving", "Nov 25", "h"], ["Black Friday", "Nov 26", "h"], ["Holiday gift cards", "Dec 10", "h"], ["Christmas", "Dec 25", "h"], ["New Year's Eve", "Dec 31", "h"]];
const pal = [["#e4f7f9", "#003d3d"], ["#f8fbe7", "#515c0b"], ["#e1e1fa", "#652ea3"], ["#fde5ff", "#7a2251"], ["#fff3c2", "#a36a14"], ["#cdface", "#2a4e1c"]];

export function Occasions() {
  const row = [...occasions, ...occasions];
  return (
    <section aria-label="Holidays and events to plan for" className="marquee-mask" style={{ padding: "44px 0 52px" }}>
      <div className="marquee">
        {row.map(([n, d, kind], i) => (
          <span key={i} className={`lift occ-chip${kind === "e" ? " occ-ev" : ""}`} aria-hidden={i >= occasions.length}>
            {kind === "e"
              ? <span className="occ-tag"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><path d="M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM5 12a7 7 0 0 1 7-7M2 12A10 10 0 0 1 12 2" /></svg>Event</span>
              : <span style={{ width: 10, height: 10, borderRadius: "50%", background: pal[i % 6][1], boxShadow: `0 0 0 4px ${pal[i % 6][0]}` }} />}
            <span style={{ fontSize: 16, fontWeight: 500 }}>{n}</span>
            <span className="occ-d" style={{ fontSize: 14 }}>{d}</span>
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
  { name: "Free pilot", price: "$0", per: "for 30 days", for: "Full access to every feature for a 30-day pilot on your real enquiries.", guests: "Up to 200 guests", feat: ["Unified Enquiry Inbox (Your Voice)|Every guest enquiry in one place, a reply drafted in your voice", "Instant Online Offers|A priced proposal with your photos, booked on your own site", "Free Hotel Page|A page on Google with a Book now button to your booking engine", "Event Radar|Concerts, games and festivals near you, each with a page for your hotel", "Repeat-Guest Emails|Welcome, thank-you and come-back emails, plus holiday campaigns"], cta: "Start free", note: "No card needed", pop: false, tint: "var(--meadow)" },
  { name: "Essential", price: "$39", per: "/ month", for: "For boutique hotels, inns and B&Bs getting organized direct.", guests: "Up to 1,000 guests", feat: ["Unified Enquiry Inbox (Your Voice)|Every enquiry in one place, replies sent from your own address", "Free Hotel Page|Found on Google, guests book on your own site", "Instant Online Offers|Priced proposals with your photos, as many as you need", "Event Radar|Nearby events, each with a page that sends guests to you", "Repeat-Guest Emails|Automatic emails around every stay, plus holiday campaigns"], cta: "Choose Essential", note: "", pop: false, tint: "" },
  { name: "Pro", price: "$89", per: "/ month", for: "One direct booking a month pays for it.", guests: "Up to 10,000 guests", feat: ["Everything in Essential|For up to 10,000 guests", "Priority Unified Enquiry Inbox & Auto Follow-ups|Instant replies within the hour, polite nudges on quiet quotes", "Instant Online Offers + Direct Checkout Flow|Guests accept, then book and pay on your engine; we remind anyone who hasn't", "Event Radar + Peak Demand Alerts|Your morning briefing flags busy nights near you in the next 14 days", "Top Spot on Event Pages|Your hotel is shown first on the event pages near you", "Repeat-Guest Emails + Direct vs. OTA Report|A monthly report of what you booked direct and the OTA fees you kept"], cta: "Choose Pro", note: "", pop: true, tint: "" },
  { name: "Group", price: "Custom", per: "", for: "For multiple properties or larger guest volumes.", guests: "10,000+ guests", feat: ["Everything in Pro|For more than 10,000 guests", "Unified Enquiry Inbox Across Properties|Every property's inbox connected and set up with you", "Multi-Property Free Hotel Pages & Instant Offers|A page and priced offers for each property", "Multi-Location Event Radar|Events matched to every property's address", "Repeat-Guest Emails + Dedicated Onboarding|We set it up with you and stay on call"], cta: "Talk to sales", note: "", pop: false, tint: "" },
];

export function Pricing() {
  const { user } = useAuth();
  // Paid plans go straight to checkout: through Billing if signed in, after signup if not.
  const planHref = (name: string) => {
    if (name === "Group") return "/contact?topic=group";
    if (name === "Free pilot") return user ? "/dashboard" : "/signup";
    const id = name === "Pro" ? "pro" : "essential";
    return user ? `/billing?start=${id}` : `/signup?plan=${id}`;
  };
  return (
    <section id="pricing" className="container" style={{ paddingBottom: 116, display: "flex", flexDirection: "column", gap: 36 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "center", textAlign: "center" }}>
        <span className="badge" style={{ alignSelf: "center" }}>Pricing<span className="dot">→</span></span>
        <h2 className="h2">Less than one OTA booking a month</h2>
        <p className="lead" style={{ maxWidth: 560 }}>Start with a 30-day free pilot, then pick a plan by the size of your guest list. No setup fee, no commission, cancel anytime.</p>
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
            <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 8 }}><Link href={planHref(p.name)} className={p.pop ? "btn" : "btn btn-o"}>{p.cta}</Link><span className="muted" style={{ fontSize: 13, textAlign: "center", minHeight: 18 }}>{p.note}</span></div>
          </div>
        ))}
      </div>
      <p className="muted" style={{ textAlign: "center", fontSize: 14 }}>Prices in USD · Cancel anytime · No setup fee · No booking commission. Every email carries an unsubscribe link and your address, as anti-spam laws require.</p>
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

const FEED = [
  { k: "New enquiry", d: "Sarah M. · 2 rooms, Dec 19–21", v: "$1,374", bg: "var(--butter)", ic: "M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z" },
  { k: "Instant reply sent", d: "Within the hour · 11:58 PM", v: "", bg: "var(--lime)", ic: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" },
  { k: "Proposal accepted", d: "Lee wedding · 12 rooms", v: "$8,200", bg: "var(--leaf)", ic: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6" },
  { k: "Booked direct", d: "On your own site · $0 commission", v: "$1,374", bg: "var(--meadow)", ic: "M20 6 9 17l-5-5" },
];

/** The last band: the ask, with a live feed of what happens after you start. */
export function FinalCta() {
  const box = useRef<HTMLDivElement>(null);
  const on = useInView(box, "0px");
  const reduced = useReducedMotion();
  const [n, setN] = useState(3);
  useEffect(() => {
    if (!on || reduced) return;
    const id = setInterval(() => setN((x) => x + 1), 2200);
    return () => clearInterval(id);
  }, [on, reduced]);
  const items = [n - 2, n - 1, n].map((x) => ({ id: x, ...FEED[((x % FEED.length) + FEED.length) % FEED.length] }));
  return (
    <section className="container" style={{ paddingBottom: 72 }}>
      <div data-rv className="fx-band">
        <div className="fx-copy">
          <h2 className="fx-h">Your next booking might already be in your inbox</h2>
          <p className="fx-sub">30 days free. No credit card required.</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href="/signup" className="btn btn-meadow">Start free trial</Link>
            <Link href="/signup?audit=1" className="btn btn-o" style={{ color: "#fff", borderColor: "rgba(255,255,255,.7)", background: "transparent" }}>See my missed bookings</Link>
          </div>
        </div>
        <div ref={box} className="fx-feed" aria-hidden>
          {items.map((it, k) => (
            <div key={it.id} className="fx-item" style={{ transform: `translateY(${(2 - k) * 84}px) scale(${1 - (2 - k) * 0.035})`, zIndex: k }}>
              <span className="fx-ic" style={{ background: it.bg }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#001f1f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={it.ic} /></svg></span>
              <span className="fx-t"><b>{it.k}</b><span>{it.d}</span></span>
              {it.v && <b className="fx-v">{it.v}</b>}
            </div>
          ))}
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
