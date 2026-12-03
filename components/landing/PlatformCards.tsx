"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { WillowArt } from "../WillowArt";
import { useInView, useReducedMotion } from "@/lib/useInView";
import { CountUp } from "./CountUp";
import { Pointer } from "./Pointer";

/* Platform overview cards. Each shows one outcome, in the same words the product uses.
   Every demo runs only while its own card is on screen, and loops without jumps. */

export const ico = (d: string, c: string) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" aria-hidden><path d={d} /></svg>;

export function CardHead({ title, desc, href, ink, deep, icon }: { title: string; desc: string; href: string; ink: string; deep: string; icon: React.ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 21, fontWeight: 500, color: ink }}><span style={{ width: 32, height: 32, flex: "none", borderRadius: "50%", background: deep, display: "flex", alignItems: "center", justifyContent: "center" }}>{icon}</span>{title}</span>
        <span style={{ fontSize: 16, color: ink, opacity: 0.85 }}>{desc}</span>
      </div>
      <Link href={href} aria-label={`${title}: try it free`} className="card-go" style={{ flex: "none", width: 36, height: 36, borderRadius: "50%", background: deep, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", color: ink }}>→</Link>
    </div>
  );
}

/** Steps through 0..count-1 every `ms` while the card is visible. Reduced motion shows the finished state. */
function useLoop(ref: React.RefObject<HTMLElement | null>, count: number, ms: number) {
  const on = useInView(ref);
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!on || reduced || count < 2) return;
    // A newly selected showcase card starts its demo immediately instead of
    // waiting a full interval before the first visible action.
    setI(1);
    const id = setInterval(() => setI((x) => (x + 1) % count), ms);
    return () => clearInterval(id);
  }, [on, reduced, count, ms]);
  return { i: reduced ? count - 1 : i, on };
}

const shell = (bg: string): React.CSSProperties => ({ background: bg, borderRadius: 24, padding: "22px 22px 0", display: "flex", flexDirection: "column", gap: 16, overflow: "hidden" });
const T = "background-color .45s ease, color .45s ease, opacity .45s ease, transform .45s cubic-bezier(.2,.8,.2,1)";

/** Fixed-width status pill so labels can change without the row jumping. */
function Status({ kind, children, w = 104 }: { kind: "wait" | "work" | "done" | "dark"; children: React.ReactNode; w?: number }) {
  const s = { wait: ["#f3f1ea", "var(--slate)"], work: ["var(--ink)", "#fff"], done: ["var(--meadow)", "var(--forest)"], dark: ["var(--ink)", "#fff"] }[kind];
  return <span className="pc-status" style={{ minWidth: w || undefined, background: s[0], color: s[1] }}>{children}</span>;
}

/* ---------- Enquiry inbox: found, drafted, you click Approve & send, sent. ---------- */
const ENQ = [
  { n: "Sarah M.", w: "2 rooms · Dec 19–21", v: "$1,374" },
  { n: "James K.", w: "3 nights · pet-friendly?", v: "$960" },
  { n: "Lee wedding", w: "12 rooms · June", v: "$8,200" },
];
export function InboxCard() {
  const ref = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLSpanElement | null)[]>([]);
  const { i } = useLoop(ref, 10, 950);
  const row = Math.floor(i / 3), step = i % 3; // per row: point, click, sent
  const state = (k: number) => (i === 9 || k < row ? "sent" : k > row ? "new" : step === 2 ? "sent" : "draft");
  const target = i < 9 && step < 2 ? btns.current[row] ?? null : null;
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--mint)")}>
      <CardHead title="Enquiry inbox" desc="Every enquiry found. A reply drafted for each." href="/signup" ink="#003d3d" deep="#bdebf0" icon={ico("M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z", "#003d3d")} />
      <div ref={body} className="sh pc-body">
        {ENQ.map((e, k) => {
          const st = state(k);
          return (
            <div key={e.n} className="pc-row" style={{ background: st === "draft" ? "#e9f8fa" : "#fff" }}>
              <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}><b style={{ fontWeight: 500, fontSize: 14 }}>{e.n} <span className="muted" style={{ fontWeight: 400 }}>· {e.v}</span></b><span className="muted" style={{ fontSize: 12.5 }}>{e.w}</span></span>
              <span ref={(el) => { btns.current[k] = el; }} className={`pc-status${st === "draft" && step === 1 && k === row ? " pc-press" : ""}`} style={{ minWidth: 112, background: st === "sent" ? "var(--meadow)" : st === "draft" ? "var(--ink)" : "#f3f1ea", color: st === "sent" ? "var(--forest)" : st === "draft" ? "#fff" : "var(--slate)" }}>{st === "sent" ? "Sent ✓" : st === "draft" ? "Approve & send" : "Reply drafted"}</span>
            </div>
          );
        })}
        <span className="pc-foot" style={{ marginTop: "auto" }}>Sent from your address, only after you approve.</span>
        <Pointer box={body} target={target} press={i < 9 && step === 1} />
      </div>
    </article>
  );
}

/* ---------- Instant offers: the guest opens it, accepts, then books and pays on your site. ---------- */
export function ProposalCard() {
  const ref = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLSpanElement>(null);
  const { i } = useLoop(ref, 6, 1000);
  // 0 point Accept · 1 click · 2 point Book and pay · 3 click · 4 booked · 5 rest
  const booked = i >= 4, accepted = i >= 2;
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--leaf)")}>
      <CardHead title="Instant offers" desc="A priced proposal with your photos, in one click." href="/signup" ink="#2a4e1c" deep="#c4efc8" icon={ico("M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4", "#2a4e1c")} />
      <div ref={body} className="sh pc-body">
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div style={{ width: 84, height: 60, borderRadius: 10, overflow: "hidden", background: "#eef6e6", flex: "none" }}><WillowArt color="#2a4e1c" height={60} /></div>
          <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}><b style={{ fontWeight: 500, fontSize: 15 }}>Your December stay, Sarah</b><span className="muted" style={{ fontSize: 12.5 }}>Garden King · Dec 19–21 · breakfast</span></span>
        </div>
        <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", borderTop: "1px solid #f0eee8", paddingTop: 10 }}><span className="muted" style={{ fontSize: 13 }}>Total for your stay</span><b style={{ fontWeight: 500, fontSize: 24, letterSpacing: "-0.02em" }}>$1,374</b></span>
        <span ref={btn} className={`pc-cta${i === 1 || i === 3 ? " pc-press" : ""}`} style={{ background: booked ? "var(--meadow)" : "var(--ink)", color: booked ? "var(--forest)" : "#fff" }}>
          <span key={booked ? "b" : accepted ? "a" : "p"} className="fade-up">{booked ? "Booked ✓ · on your site" : accepted ? "Book and pay securely" : "Accept proposal"}</span>
        </span>
        <span className="pc-foot" style={{ marginTop: "auto", display: "flex", justifyContent: "space-between" }}><span>{booked ? "You get the booking, not an OTA" : "Guest's view of your proposal"}</span><b style={{ fontWeight: 500, color: "var(--forest)" }}>$0 fee</b></span>
        <Pointer box={body} target={i <= 3 ? btn.current : null} press={i === 1 || i === 3} />
      </div>
    </article>
  );
}

/* ---------- Instant reply: the late-night guest hears back, the quiet quote gets a nudge. ---------- */
export function AutoReplyCard() {
  const ref = useRef<HTMLElement>(null);
  const { i } = useLoop(ref, 5, 1500);
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--lime)")}>
      <CardHead title="Instant reply" desc="Every guest hears back within the hour, even at night." href="/signup" ink="#515c0b" deep="#e6efb8" icon={ico("M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", "#515c0b")} />
      <div className="sh pc-body" style={{ gap: 10 }}>
        <div className="pc-bub pc-in"><span className="pc-meta">Priya · 11:42 PM</span>Any room for 2 nights in May? It&apos;s our anniversary.</div>
        <div className="pc-bub pc-out" style={{ opacity: i >= 1 ? 1 : 0, transform: i >= 1 ? "none" : "translateY(8px)", transition: T }}>
          {i <= 1 ? <span className="pc-typing" aria-label="Writing"><i /><i /><i /></span> : <><span className="pc-meta" style={{ color: "#515c0b" }}>Instant reply · 11:58 PM</span>Happy anniversary, Priya! We&apos;ve noted your dates and Maya will confirm by 9 AM.</>}
        </div>
        <span className="pc-foot" style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <span>Quote quiet for 3 days</span>{i >= 3 ? <Status kind="done" w={124}>Follow-up sent ✓</Status> : <Status kind="wait" w={124}>Waiting</Status>}
        </span>
      </div>
    </article>
  );
}

/* ---------- Event Radar: events near the hotel, each with a page that sends guests to book. ---------- */
const RADAR = [
  { d: "Mar 14", n: "Jazz & Wine Festival", m: "0.6 mi" },
  { d: "Apr 2", n: "Food & Wine Classic", m: "1.1 mi" },
  { d: "Apr 19", n: "Baseball home opener", m: "2.4 mi" },
];
export function EventRadarCard() {
  const ref = useRef<HTMLElement>(null);
  const { i } = useLoop(ref, RADAR.length, 2200);
  const e = RADAR[i];
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--blush)")}>
      <CardHead title="Event Radar" desc="Events near you, each with a page that books your rooms." href="/signup" ink="#7a2251" deep="#f5c7f8" icon={ico("M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM5 12a7 7 0 0 1 7-7M2 12A10 10 0 0 1 12 2M12 12l5-5", "#7a2251")} />
      <div className="sh pc-body" style={{ gap: 6 }}>
        {RADAR.map((x, k) => (
          <div key={x.n} className="pc-row" style={{ background: k === i ? "#fdf1fd" : "#fff", borderColor: "transparent" }}>
            <span style={{ display: "flex", gap: 12, alignItems: "center", fontSize: 14, minWidth: 0 }}><b style={{ fontWeight: 500, width: 48, flex: "none", color: "#7a2251" }}>{x.d}</b><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.n}</span></span>
            <span className="muted" style={{ fontSize: 12.5, flex: "none" }}>{x.m}</span>
          </div>
        ))}
        <span className="pc-foot" style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, color: "var(--ink)" }}>
          <span key={i} className="fade-up" style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><span className="muted">Page live · </span>Stay for {e.n}</span>
          <Status kind="dark" w={88}>Book now</Status>
        </span>
      </div>
    </article>
  );
}

/* ---------- Free booking page: found on Google, the click goes to your own booking engine. ---------- */
export function StaysCard() {
  const ref = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLSpanElement>(null);
  const { i, on } = useLoop(ref, 4, 1100);
  // 0 rest · 1 point Book now · 2 click · 3 guest sent to your engine
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--lav)")}>
      <CardHead title="Free booking page" desc="Found on Google. Guests book on your own site." href="/hotel-page" ink="#652ea3" deep="#d3d3f6" icon={ico("M3 11l9-7 9 7v9H3zM9 20v-6h6v6", "#652ea3")} />
      <div ref={body} className="sh pc-body">
        <span style={{ display: "flex", alignItems: "center", gap: 6, background: "#f3f1ea", borderRadius: 999, padding: "6px 12px", fontSize: 12.5, color: "var(--slate)", overflow: "hidden", whiteSpace: "nowrap" }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>boutique hotel healdsburg</span>
        <div className="pc-hotel">
          <div style={{ width: 84, height: 60, borderRadius: 10, overflow: "hidden", background: "#eef6e6", flex: "none" }}><WillowArt color="#2a4e1c" height={60} /></div>
          <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, flex: 1 }}><b style={{ fontWeight: 500, fontSize: 15 }}>The Willow House</b><span className="muted" style={{ fontSize: 12.5 }}>Healdsburg, CA · willowhouse.com</span></span>
          <span ref={btn} className={`pc-status${i === 2 ? " pc-press" : ""}`} style={{ minWidth: 96, background: "var(--ink)", color: "#fff" }}>Book now →</span>
        </div>
        <span className="pc-row" style={{ borderColor: "transparent", background: i === 3 ? "var(--lav)" : "#faf9f6", color: i === 3 ? "var(--iris)" : "var(--slate)", fontSize: 13, justifyContent: "flex-start" }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", flex: "none", background: i === 3 ? "var(--iris)" : "#cfcbc0", transition: "background-color .45s ease" }} />
          <span key={i === 3 ? "y" : "n"} className="fade-up">{i === 3 ? "Guest sent to your booking engine · $0 commission" : "A traveller is looking at your page"}</span>
        </span>
        <span className="pc-foot" style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Booking clicks this month</span><b style={{ fontWeight: 500, color: "var(--ink)", fontSize: 18 }}><CountUp to={126} on={on} /></b>
        </span>
        <Pointer box={body} target={i === 1 || i === 2 ? btn.current : null} press={i === 2} />
      </div>
    </article>
  );
}

/* ---------- Holiday calendar: each email is ready before the weekend fills. ---------- */
const HOL = [
  { d: "Feb 14", n: "Valentine's Day" },
  { d: "Mar 17", n: "St. Patrick's Day" },
  { d: "May 9", n: "Mother's Day" },
];
export function CalendarCard() {
  const ref = useRef<HTMLElement>(null);
  const { i } = useLoop(ref, 4, 1600);
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--lime)")}>
      <CardHead title="Holiday calendar" desc="Every busy weekend, with its email ready early." href="/signup" ink="#515c0b" deep="#e6efb8" icon={ico("M3 5h18v16H3zM3 10h18M8 3v4M16 3v4", "#515c0b")} />
      <div className="sh pc-body" style={{ gap: 6 }}>
        <span className="label" style={{ marginBottom: 2 }}>Coming up</span>
        {HOL.map((x, k) => {
          const st = k < i ? "done" : k === i ? "now" : "later";
          return (
            <div key={x.n} className="pc-row" style={{ background: st === "now" ? "#f6f9e3" : "#fff", borderColor: "transparent" }}>
              <span style={{ display: "flex", gap: 12, fontSize: 14 }}><b style={{ fontWeight: 500, width: 48, color: "#515c0b" }}>{x.d}</b>{x.n}</span>
              {st === "done" && <Status kind="done">Email ready ✓</Status>}
              {st === "now" && <Status kind="work">Writing…</Status>}
              {st === "later" && <Status kind="wait">Up next</Status>}
            </div>
          );
        })}
        <span className="pc-foot" style={{ marginTop: "auto" }}>Add your own dates too: weddings, festivals, events.</span>
      </div>
    </article>
  );
}

/* ---------- Guests: upload a CSV, the list sorts itself into who to email. ---------- */
const SEGS: [string, number, string, string][] = [["Came via OTA", 1140, "47%", "#e48fd8"], ["Lapsed 12+ months", 644, "27%", "#c79ee8"], ["Repeat", 312, "13%", "#f2a7c9"], ["VIP", 86, "4%", "#7a2251"]];
export function GuestListCard() {
  const ref = useRef<HTMLElement>(null);
  const { on } = useLoop(ref, 1, 9999);
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--petal)")}>
      <CardHead title="Guest lists" desc="Upload a CSV. We sort who to email first." href="/signup" ink="#7a2251" deep="#f5c7f8" icon={ico("M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5", "#7a2251")} />
      <div className="sh pc-body" style={{ gap: 10 }}>
        <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <span style={{ display: "flex", alignItems: "baseline", gap: 6 }}><b style={{ fontSize: 24, fontWeight: 500, letterSpacing: "-0.02em" }}><CountUp to={2418} on={on} /></b><span className="muted" style={{ fontSize: 13 }}>past guests</span></span>
          <Status kind="done" w={0}>CSV uploaded ✓</Status>
        </span>
        {SEGS.map((s, k) => (
          <div key={s[0]} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <span style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}><span>{s[0]}</span><b style={{ fontWeight: 500, color: "#7a2251" }}><CountUp to={s[1]} on={on} /></b></span>
            <span style={{ height: 6, borderRadius: 3, background: "#f7eef8", overflow: "hidden" }}><span key={on ? "on" : "off"} style={{ display: "block", height: "100%", width: s[2], borderRadius: 3, background: s[3], transformOrigin: "left", animation: on ? `grow 1.2s cubic-bezier(.2,.8,.2,1) both ${0.1 + k * 0.12}s` : "none" }} /></span>
          </div>
        ))}
      </div>
    </article>
  );
}

/* ---------- Automatic guest emails: three emails around every stay. ---------- */
const JOURNEY = [
  { t: "Welcome", w: "3 days before arrival" },
  { t: "Thank you + review", w: "1 day after check-out" },
  { t: "Come back to us", w: "90 days after check-out" },
];
export function JourneyCard() {
  const ref = useRef<HTMLElement>(null);
  const { i } = useLoop(ref, 4, 1500);
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--butter)")}>
      <CardHead title="Automatic guest emails" desc="Three emails around every stay. Set once." href="/signup" ink="#a36a14" deep="#f7e29a" icon={ico("M4 12h4l3-8 4 16 3-8h2", "#a36a14")} />
      <div className="sh pc-body" style={{ gap: 0 }}>
        <span className="label" style={{ marginBottom: 12 }}>Sarah M. · Dec 19–21</span>
        {JOURNEY.map((s, k) => {
          const done = k < i;
          return (
            <div key={s.t} style={{ display: "flex", gap: 14, alignItems: "stretch" }}>
              <span style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 22 }}>
                <span style={{ width: 22, height: 22, borderRadius: "50%", flex: "none", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, border: "2px solid #a36a14", background: done ? "#a36a14" : "#fff", color: "#fff", transition: T }}>{done ? "✓" : ""}</span>
                {k < JOURNEY.length - 1 && <span style={{ flex: 1, width: 2, minHeight: 22, background: "#f3e6c2", position: "relative", overflow: "hidden" }}><span style={{ position: "absolute", inset: 0, background: "#a36a14", transformOrigin: "top", transform: `scaleY(${k < i - 1 ? 1 : 0})`, transition: "transform .6s ease" }} /></span>}
              </span>
              <span style={{ display: "flex", justifyContent: "space-between", gap: 10, paddingBottom: 14, flex: 1, alignItems: "flex-start" }}>
                <span style={{ display: "flex", flexDirection: "column", gap: 2 }}><span style={{ fontSize: 14.5, fontWeight: 500 }}>{s.t}</span><span className="muted" style={{ fontSize: 12.5 }}>{s.w}</span></span>
                {done ? <Status kind="done" w={64}>Sent</Status> : <Status kind="wait" w={64}>Set</Status>}
              </span>
            </div>
          );
        })}
      </div>
    </article>
  );
}

/* ---------- Results: what every enquiry turned into. ---------- */
const FUNNEL: [string, number, number][] = [["Enquiries", 42, 100], ["Replied", 40, 95], ["Booked", 14, 33]];
export function ResultsCard() {
  const ref = useRef<HTMLElement>(null);
  const { on } = useLoop(ref, 1, 9999);
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--leaf)")}>
      <CardHead title="Results" desc="See what every enquiry turned into." href="/signup" ink="#2a4e1c" deep="#c4efc8" icon={ico("M4 20V10M10 20V4M16 20v-7M22 20H2", "#2a4e1c")} />
      <div className="sh pc-body" style={{ gap: 10 }}>
        <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}><span className="label">Booked value · 30 days</span><span className="muted" style={{ fontSize: 12 }}>example</span></span>
        <span style={{ fontSize: 32, fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1 }}><CountUp to={18420} on={on} prefix="$" /></span>
        {FUNNEL.map(([l, n, w], k) => (
          <div key={l} style={{ display: "grid", gridTemplateColumns: "78px 1fr 30px", alignItems: "center", gap: 10, fontSize: 13.5 }}>
            <span>{l}</span>
            <span style={{ height: 10, borderRadius: 5, background: "#eef6e6", overflow: "hidden" }}><span key={on ? "on" : "off"} style={{ display: "block", height: "100%", width: `${w}%`, borderRadius: 5, background: k === 2 ? "#2a4e1c" : "#a9dfa3", transformOrigin: "left", animation: on ? `grow 1.2s cubic-bezier(.2,.8,.2,1) both ${0.15 + k * 0.15}s` : "none" }} /></span>
            <b style={{ fontWeight: 500, textAlign: "right" }}><CountUp to={n} on={on} /></b>
          </div>
        ))}
        <span className="pc-foot" style={{ marginTop: "auto" }}>Mark each enquiry Booked or Lost; we show why.</span>
      </div>
    </article>
  );
}
