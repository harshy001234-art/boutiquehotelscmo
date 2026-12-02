"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { WillowArt } from "../WillowArt";
import { useInView } from "@/lib/useInView";
import { CountUp } from "./CountUp";

/* Shared pieces for the Platform overview cards. Every demo runs only while its own card is on screen. */

export const ico = (d: string, c: string) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" aria-hidden><path d={d} /></svg>;

export function CardHead({ title, desc, href, ink, deep, icon }: { title: string; desc: string; href: string; ink: string; deep: string; icon: React.ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 22, fontWeight: 500, color: ink }}><span style={{ width: 32, height: 32, borderRadius: "50%", background: deep, display: "flex", alignItems: "center", justifyContent: "center" }}>{icon}</span>{title}</span>
        <span style={{ fontSize: 17, color: ink }}>{desc}</span>
      </div>
      <Link href={href} aria-label={title} className="card-go" style={{ flex: "none", width: 36, height: 36, borderRadius: "50%", background: deep, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", color: ink }}>→</Link>
    </div>
  );
}

function useReduced() {
  const [r, setR] = useState(false);
  useEffect(() => setR(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  return r;
}

/** Steps through 0..count-1 every `ms` while the card is visible. */
function useLoop(ref: React.RefObject<HTMLElement | null>, count: number, ms: number) {
  const on = useInView(ref);
  const reduced = useReduced();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!on || reduced) return;
    const id = setInterval(() => setI((x) => (x + 1) % count), ms);
    return () => clearInterval(id);
  }, [on, reduced, count, ms]);
  return { i, on };
}

const shell = (bg: string): React.CSSProperties => ({ background: bg, borderRadius: 29, padding: "30px 30px 0", display: "flex", flexDirection: "column", gap: 20, overflow: "hidden" });
const inner: React.CSSProperties = { background: "#fff", borderRadius: "22px 22px 0 0", padding: "20px 20px 24px", display: "flex", flexDirection: "column", gap: 12, flex: 1, position: "relative" };

/* ---------- Campaign calendar: the marker walks to each holiday and its email gets drafted. ---------- */
const EVENTS = [
  { d: "Dec 31", n: "New Year's Eve", pos: 16.5, ready: "Ready Dec 17" },
  { d: "Feb 14", n: "Valentine's Day", pos: 41, ready: "Ready Jan 24" },
  { d: "May 9", n: "Mother's Day", pos: 87, ready: "Ready Apr 11" },
];
export function CalendarCard() {
  const ref = useRef<HTMLElement>(null);
  const { i } = useLoop(ref, 3, 2600);
  const e = EVENTS[i];
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--lime)")}>
      <CardHead title="Holiday calendar" desc="Never miss a busy weekend. Each holiday email is ready before it's due." href="/signup" ink="#515c0b" deep="#e6efb8" icon={ico("M3 5h18v16H3zM3 10h18M8 3v4M16 3v4", "#515c0b")} />
      <div className="sh" style={inner}>
        <div style={{ position: "relative", height: 62 }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 30, height: 2, background: "#eeeadf" }} />
          <div style={{ position: "absolute", left: 0, top: 30, height: 2, width: "100%", background: "#a9c23f", transformOrigin: "left", transform: `scaleX(${e.pos / 100})`, transition: "transform .9s cubic-bezier(.4,0,.2,1)" }} />
          {["Dec", "Jan", "Feb", "Mar", "Apr", "May"].map((m, k) => <span key={m} className="label" style={{ position: "absolute", top: 42, left: `${k * 16.7}%` }}>{m}</span>)}
          <span style={{ position: "absolute", top: 23, left: `calc(${e.pos}% - 8px)`, transition: "left .9s cubic-bezier(.4,0,.2,1)", width: 16, height: 16 }}>
            <span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "#515c0b" }} />
            <span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "#515c0b", animation: "ping 1.8s ease-out infinite" }} />
            <span key={i} className="pill fade-up" style={{ position: "absolute", left: "50%", top: -26, transform: "translateX(-50%)", background: "var(--ink)", color: "#fff", fontSize: 11, padding: "2px 8px", whiteSpace: "nowrap" }}>{e.n.split(" ")[0]}</span>
          </span>
        </div>
        {EVENTS.map((x, k) => {
          const state = k < i ? "done" : k === i ? "now" : "later";
          return (
            <div key={x.n} style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", padding: "10px 12px", borderRadius: 12, background: state === "now" ? "var(--lime)" : "#fff", fontSize: 14, transition: "background-color .4s ease" }}>
              <span style={{ display: "flex", gap: 10 }}><b style={{ fontWeight: 500, width: 48, color: "#515c0b" }}>{x.d}</b>{x.n}</span>
              {state === "done" && <span className="pill" style={{ background: "var(--meadow)", color: "var(--forest)" }}>Drafted ✓</span>}
              {state === "now" && <span key={i} className="pill fade-up" style={{ background: "var(--ink)", color: "#fff" }}>Writing<span className="dots" aria-hidden /></span>}
              {state === "later" && <span className="pill" style={{ background: "#f3f1ea", color: "var(--slate)" }}>{x.ready}</span>}
            </div>
          );
        })}
      </div>
    </article>
  );
}

/* ---------- Guest lists: numbers count up, bars fill, and the next send picks a segment. ---------- */
const SEGS: [string, number, string, string][] = [["Came via booking sites", 1140, "47%", "#e48fd8"], ["Haven't stayed in 12 months", 644, "27%", "#c79ee8"], ["Repeat guests", 312, "13%", "#f2a7c9"], ["VIP", 86, "4%", "#7a2251"]];
function SegRow({ seg, on, pick, k }: { seg: (typeof SEGS)[number]; on: boolean; pick: boolean; k: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "6px 8px", margin: "0 -8px", borderRadius: 10, background: pick ? "#fdf1fd" : "transparent", transition: "background-color .4s ease" }}>
      <span style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}><span>{seg[0]}{pick && <span className="pill fade-up" style={{ marginLeft: 8, background: "#7a2251", color: "#fff", fontSize: 10, padding: "1px 7px" }}>Next email</span>}</span><b style={{ fontWeight: 500, color: "#7a2251" }}><CountUp to={seg[1]} on={on} /></b></span>
      <span style={{ height: 8, borderRadius: 4, background: "#f7eef8", overflow: "hidden" }}><span key={on ? "on" : "off"} style={{ display: "block", height: "100%", width: seg[2], borderRadius: 4, background: seg[3], transformOrigin: "left", animation: on ? `grow 1.3s cubic-bezier(.2,.8,.2,1) both ${0.1 + k * 0.15}s` : "none" }} /></span>
    </div>
  );
}
export function GuestListCard() {
  const ref = useRef<HTMLElement>(null);
  const { i, on } = useLoop(ref, SEGS.length, 2200);
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--petal)")}>
      <CardHead title="Guest lists" desc="Past guests, sorted: who came via booking sites, who hasn't been back." href="/signup" ink="#7a2251" deep="#f5c7f8" icon={ico("M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5", "#7a2251")} />
      <div className="sh" style={{ ...inner, gap: 8 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 4 }}>
          <span style={{ display: "flex", alignItems: "center", paddingLeft: 8 }}>
            {[["S", "var(--butter)"], ["J", "var(--mint)"], ["P", "var(--lav)"], ["T", "var(--meadow)"], ["G", "var(--petal)"]].map(([l, bg], k) => <span key={l} style={{ width: 30, height: 30, borderRadius: "50%", background: bg, border: "2px solid #fff", marginLeft: -8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 500, animation: on ? `fadeUp .4s ease both ${k * 0.08}s` : "none" }}>{l}</span>)}
            <span style={{ marginLeft: 10, fontSize: 22, fontWeight: 500 }}><CountUp to={2418} on={on} /></span><span className="muted" style={{ marginLeft: 6, fontSize: 13 }}>guests</span>
          </span>
          <span className="pill" style={{ background: "var(--meadow)", color: "var(--forest)" }}>✓ Spreadsheet imported</span>
        </div>
        {SEGS.map((s, k) => <SegRow key={s[0]} seg={s} on={on} pick={k === i} k={k} />)}
      </div>
    </article>
  );
}

/* ---------- Proposals: the guest presses Accept and the stay is booked. ---------- */
export function ProposalCard() {
  const ref = useRef<HTMLElement>(null);
  const { i: phase } = useLoop(ref, 4, 1500);
  const booked = phase >= 2;
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--leaf)")}>
      <CardHead title="Proposals" desc="AI writes a priced offer with your hotel photos. The guest accepts and books on your site." href="/signup" ink="#2a4e1c" deep="#c4efc8" icon={ico("M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4", "#2a4e1c")} />
      <div className="sh" style={inner}>
        <div style={{ position: "relative", height: 76, borderRadius: 12, overflow: "hidden", background: "#eef6e6" }}>
          <WillowArt color="#2a4e1c" height={76} />
          <span className="pill" style={{ position: "absolute", left: 10, bottom: 10, background: "rgba(255,255,255,.92)", color: "var(--ink)", fontSize: 11.5 }}>Your hotel photos</span>
          <span className="pill" style={{ position: "absolute", right: 10, top: 10, background: "var(--ink)", color: "#fff", fontSize: 11.5 }}>Written by AI · you approve</span>
        </div>
        <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><span className="label">Proposal for Sarah M.</span><span className="muted" style={{ fontSize: 12 }}>Dec 19–21 · 2 guests</span></span>
        {[["Garden King · 2 nights", "$1,180"], ["Breakfast for two", "Included"], ["Taxes and fees", "$194"]].map(([l, v]) => (
          <span key={l} style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "8px 0", borderTop: "1px solid #f0eee8" }}><span>{l}</span><span>{v}</span></span>
        ))}
        <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 15, borderTop: "1.5px solid var(--ink)", paddingTop: 10 }}><b style={{ fontWeight: 500 }}>Total</b><b style={{ fontWeight: 500, fontSize: 22 }}>$1,374</b></span>
        <span style={{ position: "relative", alignSelf: "stretch" }}>
          <span style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8, borderRadius: 12, padding: "12px 14px", fontSize: 15, fontWeight: 500, background: booked ? "var(--meadow)" : "var(--ink)", color: booked ? "var(--forest)" : "#fff", transform: phase === 1 ? "scale(.97)" : "scale(1)", transition: "background-color .35s ease, color .35s ease, transform .2s ease" }}>{booked ? "Booked ✓" : "Accept and book"}</span>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden style={{ position: "absolute", left: "62%", top: 18, transform: phase === 0 ? "translate(60px,40px)" : "translate(0,0)", opacity: phase === 3 ? 0 : 1, transition: "transform .8s cubic-bezier(.4,0,.2,1), opacity .3s ease" }}><path d="M4 2l14 9-6 1.5L9 19z" fill="#fff" stroke="#001f1f" strokeWidth="1.6" strokeLinejoin="round" /></svg>
        </span>
        <span style={{ minHeight: 34 }}>{booked && <span key={phase === 2 ? "a" : "b"} className="fade-up" style={{ display: "flex", gap: 8, alignItems: "center", background: "var(--parch)", borderRadius: 10, padding: "8px 12px", fontSize: 13, color: "var(--slate)" }}>✓ Added to your bookings · you get an email</span>}</span>
      </div>
    </article>
  );
}

/* ---------- Guest journey: welcome, thank you, come back, each sent on its own. ---------- */
const JOURNEY = [
  { t: "Booking confirmed", w: "Sarah books 2 nights" },
  { t: "Welcome email", w: "3 days before arrival" },
  { t: "Thank you + review request", w: "1 day after check-out" },
  { t: "Come back to us", w: "90 days later" },
];
export function JourneyCard() {
  const ref = useRef<HTMLElement>(null);
  const { i } = useLoop(ref, JOURNEY.length + 1, 1500);
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--butter)")}>
      <CardHead title="Guest journey" desc="Welcome, thank-you and come-back emails go out on their own, every stay." href="/signup" ink="#a36a14" deep="#f7e29a" icon={ico("M4 12h4l3-8 4 16 3-8h2", "#a36a14")} />
      <div className="sh" style={{ ...inner, gap: 0 }}>
        {JOURNEY.map((s, k) => {
          const done = k < i, now = k === i;
          return (
            <div key={s.t} style={{ display: "flex", gap: 14, alignItems: "stretch" }}>
              <span style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 22 }}>
                <span style={{ width: 22, height: 22, borderRadius: "50%", flex: "none", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, border: "2px solid #a36a14", background: done ? "#a36a14" : "#fff", color: "#fff", transform: now ? "scale(1.15)" : "scale(1)", transition: "background-color .35s ease, transform .3s ease" }}>{done ? "✓" : ""}</span>
                {k < JOURNEY.length - 1 && <span style={{ flex: 1, width: 2, minHeight: 26, background: "#f3e6c2", position: "relative", overflow: "hidden" }}><span style={{ position: "absolute", inset: 0, background: "#a36a14", transformOrigin: "top", transform: `scaleY(${done ? 1 : 0})`, transition: "transform .6s ease" }} /></span>}
              </span>
              <span style={{ display: "flex", flexDirection: "column", gap: 2, paddingBottom: 14, flex: 1 }}>
                <span style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 15, fontWeight: 500 }}>{s.t}{now && k > 0 && <span className="pill fade-up" style={{ background: "#a36a14", color: "#fff", fontSize: 11, padding: "2px 8px" }}>Sending</span>}{done && k > 0 && <span className="pill" style={{ background: "var(--meadow)", color: "var(--forest)", fontSize: 11, padding: "2px 8px" }}>Sent</span>}</span>
                <span className="muted" style={{ fontSize: 13 }}>{s.w}</span>
              </span>
            </div>
          );
        })}
        <span style={{ fontSize: 13, color: "var(--slate)", background: "var(--parch)", borderRadius: 10, padding: "8px 12px" }}>Turn it on once. It runs for every stay.</span>
      </div>
    </article>
  );
}

/* ---------- Free hotel page on Stays: travellers find you and the enquiry lands in your inbox. ---------- */
export function StaysCard() {
  const ref = useRef<HTMLElement>(null);
  const { i } = useLoop(ref, 3, 1800);
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--lav)")}>
      <CardHead title="Free hotel page" desc="A free page on Google with a Book now button to your own booking engine." href="/hotel-page" ink="#652ea3" deep="#d3d3f6" icon={ico("M3 11l9-7 9 7v9H3zM9 20v-6h6v6", "#652ea3")} />
      <div className="sh" style={inner}>
        <span style={{ display: "flex", alignItems: "center", gap: 6, background: "#f3f1ea", borderRadius: 999, padding: "6px 12px", fontSize: 12, color: "var(--slate)", overflow: "hidden", whiteSpace: "nowrap" }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>boutique hotel healdsburg</span>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div style={{ width: 96, height: 72, borderRadius: 10, overflow: "hidden", background: "#eef6e6", flex: "none" }}><WillowArt color="#2a4e1c" height={72} /></div>
          <span style={{ display: "flex", flexDirection: "column", gap: 3 }}><b style={{ fontWeight: 500, fontSize: 16 }}>The Willow House</b><span className="muted" style={{ fontSize: 13 }}>Healdsburg, CA · 12 rooms</span><span style={{ fontSize: 12, color: "var(--forest)" }}>Book direct · no booking fees</span></span>
        </div>
        <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ borderRadius: 10, padding: "8px 14px", fontSize: 14, fontWeight: 500, background: "var(--ink)", color: "#fff", transform: i === 1 ? "scale(.96)" : "scale(1)", boxShadow: i === 1 ? "0 0 0 4px #d3d3f6" : "none", transition: "transform .2s ease, box-shadow .3s ease" }}>Book now →</span>
          <span style={{ border: "1.5px solid #e6e2d8", borderRadius: 10, padding: "7px 12px", fontSize: 13, color: "var(--slate)" }}>willowhouse.com</span>
        </span>
        <span style={{ minHeight: 40 }}>
          {i === 2 && <span className="fade-up" style={{ display: "flex", gap: 10, alignItems: "center", background: "var(--lav)", color: "var(--iris)", borderRadius: 12, padding: "10px 12px", fontSize: 13 }}><span style={{ position: "relative", width: 8, height: 8, flex: "none" }}><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--iris)" }} /><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--iris)", animation: "ping 1.6s ease-out infinite" }} /></span>Guest sent to your booking engine · $0 commission</span>}
        </span>
      </div>
    </article>
  );
}

/* ---------- Inbox: every enquiry found, a reply drafted, then sent. ---------- */
const ENQ = [
  { n: "Sarah M.", w: "2 rooms, Dec 19–21", v: "$1,374" },
  { n: "James K.", w: "3 nights, pet-friendly?", v: "$960" },
  { n: "Lee wedding", w: "12 rooms in June", v: "$8,200" },
];
export function InboxCard() {
  const ref = useRef<HTMLElement>(null);
  const { i } = useLoop(ref, ENQ.length + 1, 1600);
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--mint)")}>
      <CardHead title="Revenue Recovery Inbox" desc="Every guest who asked about a stay, with a reply drafted. You press send." href="/signup" ink="#003d3d" deep="#bdebf0" icon={ico("M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z", "#003d3d")} />
      <div className="sh" style={{ ...inner, gap: 8 }}>
        {ENQ.map((e, k) => {
          const state = k < i ? "sent" : k === i ? "draft" : "wait";
          return (
            <div key={e.n} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: state === "draft" ? "var(--mint)" : "#fff", border: "1px solid #f0eee8", transition: "background-color .4s ease" }}>
              <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}><b style={{ fontWeight: 500, fontSize: 14 }}>{e.n} <span className="muted" style={{ fontWeight: 400 }}>· {e.v}</span></b><span className="muted" style={{ fontSize: 12.5 }}>{e.w}</span></span>
              {state === "sent" && <span className="pill" style={{ background: "var(--meadow)", color: "var(--forest)", fontSize: 11.5 }}>Sent ✓</span>}
              {state === "draft" && <span key={i} className="pill fade-up" style={{ background: "var(--ink)", color: "#fff", fontSize: 11.5 }}>Reply drafted</span>}
              {state === "wait" && <span className="pill" style={{ background: "#f3f1ea", color: "var(--slate)", fontSize: 11.5 }}>Waiting 2 days</span>}
            </div>
          );
        })}
        <span style={{ fontSize: 13, color: "var(--slate)", background: "var(--parch)", borderRadius: 10, padding: "8px 12px" }}>From your own address. Nothing goes out until you say so.</span>
      </div>
    </article>
  );
}

/* ---------- Auto reply and follow-up: the late-night enquiry gets an answer, the quiet quote a nudge. ---------- */
const AUTO = [
  { t: "11:42 PM", l: "New enquiry from Priya", s: "Anniversary, 2 nights in May" },
  { t: "11:43 PM", l: "Instant reply sent", s: "Dates noted, a person replies in the morning" },
  { t: "Day 3", l: "Gentle follow-up sent", s: "Quote still open, no answer yet" },
];
export function AutoReplyCard() {
  const ref = useRef<HTMLElement>(null);
  const { i } = useLoop(ref, AUTO.length + 1, 1500);
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--lime)")}>
      <CardHead title="Auto reply and follow-up" desc="Guests hear back in minutes, even at night. Quiet quotes get a polite nudge." href="/signup" ink="#515c0b" deep="#e6efb8" icon={ico("M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", "#515c0b")} />
      <div className="sh" style={{ ...inner, gap: 8 }}>
        {AUTO.map((a, k) => (
          <div key={a.l} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "10px 12px", borderRadius: 12, background: k === i ? "var(--lime)" : "#fff", opacity: k <= i ? 1 : 0.45, transition: "background-color .4s ease, opacity .4s ease" }}>
            <b style={{ fontWeight: 500, fontSize: 12.5, color: "#515c0b", width: 58, flex: "none", paddingTop: 1 }}>{a.t}</b>
            <span style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: 14 }}><span style={{ fontWeight: 500 }}>{a.l}{k < i && k > 0 && <span style={{ color: "var(--forest)" }}> ✓</span>}</span><span className="muted" style={{ fontSize: 12.5 }}>{a.s}</span></span>
          </div>
        ))}
      </div>
    </article>
  );
}

/* ---------- Event Radar: events near the hotel, each with its own page that sends guests to book. ---------- */
const RADAR = [
  { d: "Mar 14", n: "Jazz & Wine Festival", m: "0.6 mi", k: "Music" },
  { d: "Apr 2", n: "Spring Food & Wine Classic", m: "1.1 mi", k: "Food" },
  { d: "Apr 19", n: "Baseball home opener", m: "2.4 mi", k: "Sports" },
];
export function EventRadarCard() {
  const ref = useRef<HTMLElement>(null);
  const { i } = useLoop(ref, RADAR.length, 2200);
  const e = RADAR[i];
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--blush)")}>
      <CardHead title="Event Radar" desc="Concerts, games and shows near you, found daily. Each gets a page that sends guests to you." href="/signup" ink="#7a2251" deep="#f5c7f8" icon={ico("M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM5 12a7 7 0 0 1 7-7M2 12A10 10 0 0 1 12 2M12 12l5-5", "#7a2251")} />
      <div className="sh" style={{ ...inner, gap: 8 }}>
        {RADAR.map((x, k) => (
          <div key={x.n} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 12, background: k === i ? "var(--blush)" : "#fff", transition: "background-color .4s ease" }}>
            <span style={{ display: "flex", gap: 12, alignItems: "center", fontSize: 14, minWidth: 0 }}><b style={{ fontWeight: 500, width: 46, flex: "none", color: "#7a2251" }}>{x.d}</b><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.n}</span></span>
            <span className="muted" style={{ fontSize: 12.5, flex: "none" }}>{x.m}</span>
          </div>
        ))}
        <span key={i} className="fade-up" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, background: "var(--parch)", borderRadius: 12, padding: "10px 12px", fontSize: 13 }}>
          <span style={{ minWidth: 0 }}><span className="muted">Page live · </span>Where to stay for {e.n}</span>
          <span className="pill" style={{ background: "var(--ink)", color: "#fff", fontSize: 11.5, flex: "none" }}>Book now</span>
        </span>
      </div>
    </article>
  );
}

/* ---------- Results: the morning list and the month's recovered bookings. ---------- */
export function ResultsCard() {
  const ref = useRef<HTMLElement>(null);
  const { on } = useLoop(ref, 1, 9999);
  const bars = [38, 52, 46, 70, 64, 88];
  return (
    <article ref={ref} className="sh lift anim-layer" style={shell("var(--leaf)")}>
      <CardHead title="Results and morning briefing" desc="Who is waiting today, and what you won back this month." href="/signup" ink="#2a4e1c" deep="#c4efc8" icon={ico("M4 20V10M10 20V4M16 20v-7M22 20H2", "#2a4e1c")} />
      <div className="sh" style={{ ...inner, gap: 10 }}>
        <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}><span className="label">Booked direct this month</span><span className="muted" style={{ fontSize: 12 }}>example</span></span>
        <span style={{ fontSize: 34, fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1 }}><CountUp to={8420} on={on} prefix="$" /></span>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 64 }}>
          {bars.map((h, k) => <span key={k} style={{ flex: 1, height: `${h}%`, borderRadius: 6, background: k === bars.length - 1 ? "#2a4e1c" : "#c4efc8", transformOrigin: "bottom", animation: on ? `growY 1s cubic-bezier(.2,.8,.2,1) both ${k * 0.08}s` : "none" }} />)}
        </div>
        <span style={{ fontSize: 13, color: "var(--slate)", background: "var(--parch)", borderRadius: 10, padding: "8px 12px" }}>7:00 AM · 3 guests waiting, 1 quote gone quiet</span>
      </div>
    </article>
  );
}
