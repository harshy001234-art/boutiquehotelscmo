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
      <CardHead title="Holiday calendar" desc="Every US holiday, with the email drafted before it's due." href="/signup" ink="#515c0b" deep="#e6efb8" icon={ico("M3 5h18v16H3zM3 10h18M8 3v4M16 3v4", "#515c0b")} />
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
      <CardHead title="Guest lists" desc="Bring in past guests and email the right group." href="/signup" ink="#7a2251" deep="#f5c7f8" icon={ico("M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5", "#7a2251")} />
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
      <CardHead title="Proposals" desc="Send a priced offer. The guest accepts in one click." href="/signup" ink="#2a4e1c" deep="#c4efc8" icon={ico("M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4", "#2a4e1c")} />
      <div className="sh" style={inner}>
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
      <CardHead title="Guest journey" desc="Welcome, thank-you and come-back emails that send themselves." href="/signup" ink="#a36a14" deep="#f7e29a" icon={ico("M4 12h4l3-8 4 16 3-8h2", "#a36a14")} />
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
      <CardHead title="Free hotel page" desc="Get found on Google. Enquiries come straight to you, no commission." href="/hotel-page" ink="#652ea3" deep="#d3d3f6" icon={ico("M3 11l9-7 9 7v9H3zM9 20v-6h6v6", "#652ea3")} />
      <div className="sh" style={inner}>
        <span style={{ display: "flex", alignItems: "center", gap: 6, background: "#f3f1ea", borderRadius: 999, padding: "6px 12px", fontSize: 12, color: "var(--slate)", overflow: "hidden", whiteSpace: "nowrap" }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>boutique hotel healdsburg</span>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div style={{ width: 96, height: 72, borderRadius: 10, overflow: "hidden", background: "#eef6e6", flex: "none" }}><WillowArt color="#2a4e1c" height={72} /></div>
          <span style={{ display: "flex", flexDirection: "column", gap: 3 }}><b style={{ fontWeight: 500, fontSize: 16 }}>The Willow House</b><span className="muted" style={{ fontSize: 13 }}>Healdsburg, CA · 12 rooms</span><span style={{ fontSize: 12, color: "var(--forest)" }}>Book direct · no booking fees</span></span>
        </div>
        <span style={{ alignSelf: "flex-start", border: "1.5px solid var(--ink)", borderRadius: 10, padding: "8px 14px", fontSize: 14, fontWeight: 500, background: i === 1 ? "var(--ink)" : "#fff", color: i === 1 ? "#fff" : "var(--ink)", transition: "background-color .3s ease, color .3s ease" }}>Ask about dates</span>
        <span style={{ minHeight: 40 }}>
          {i === 2 && <span className="fade-up" style={{ display: "flex", gap: 10, alignItems: "center", background: "var(--lav)", color: "var(--iris)", borderRadius: 12, padding: "10px 12px", fontSize: 13 }}><span style={{ position: "relative", width: 8, height: 8, flex: "none" }}><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--iris)" }} /><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--iris)", animation: "ping 1.6s ease-out infinite" }} /></span>New enquiry from Emma · now in your Inbox</span>}
        </span>
      </div>
    </article>
  );
}
