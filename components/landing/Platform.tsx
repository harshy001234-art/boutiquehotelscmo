"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EmailLetter } from "../EmailLetter";
import { AutoReplyCard, CalendarCard, CardHead, EventRadarCard, GuestListCard, InboxCard, JourneyCard, ProposalCard, ResultsCard, StaysCard, ico } from "./PlatformCards";
import { sampleLetters } from "@/lib/samples";
import { useInView } from "@/lib/useInView";

/* Small self-updating pieces, so the ticking numbers and typing don't re-render the whole section. */
const TOTAL = 2418;
function useTick(run: boolean, ms: number, next: (n: number) => number, still: number) {
  const [n, setN] = useState(still);
  useEffect(() => { if (!run) return; const id = setInterval(() => setN(next), ms); return () => clearInterval(id); }, [run, ms, next]);
  return run ? n : still;
}
const nextSent = (s: number) => (s >= TOTAL ? 0 : Math.min(TOTAL, s + 53));
function SendCounter({ run }: { run: boolean }) { const n = useTick(run, 90, nextSent, TOTAL); return <b style={{ fontWeight: 500 }}>{n.toLocaleString("en-US")} / 2,418</b>; }
function SendBar({ run }: { run: boolean }) { return <span style={{ height: 6, borderRadius: 3, background: "#e6e2d8", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: "100%", transformOrigin: "left", animation: run ? "barx 4.2s linear infinite" : "none", borderRadius: 3, background: "linear-gradient(90deg,#67e2eb,#a9eba9)" }} /></span>; }
const nextTy = (n: number) => (n > reply.length + 70 ? 0 : n + 1);
function Typer({ run }: { run: boolean }) { const n = useTick(run, 38, nextTy, reply.length); return <>{reply.slice(0, n)}</>; }

const reply = "Thank you, Jordan. We're so glad the tubs were a highlight. You're right about Saturday dinner, and we've added a second cook on weekends. We'd love to welcome you back. Maya, GM";

function useReduced() {
  const [r, setR] = useState(false);
  useEffect(() => setR(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  return r;
}

/** The four things a hotel owner wants, each with the products that do it. */
const TABS = [
  { id: "all", label: "Everything" },
  { id: "win", label: "Win the enquiry" },
  { id: "found", label: "Get found" },
  { id: "back", label: "Bring guests back" },
  { id: "results", label: "See what worked" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export function Platform() {
  const reduced = useReduced();
  const [tab, setTab] = useState<Tab>("all");
  const show = (g: Tab) => tab === "all" || tab === g;
  const [pick, setPick] = useState(0);
  const [writing, setWriting] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const root = useRef<HTMLElement>(null);
  const mailCard = useRef<HTMLElement>(null);
  const reviewCard = useRef<HTMLElement>(null);
  const visible = useInView(mailCard);
  const reviewVisible = useInView(reviewCard);
  useEffect(() => {
    if (reduced || !visible) return;
    const a = setInterval(() => {
      setPick((p) => (p + 1) % 3);
      setWriting(true);
      timers.current.push(setTimeout(() => setWriting(false), 1100));
    }, 4200);
    return () => { clearInterval(a); timers.current.forEach(clearTimeout); };
  }, [reduced, visible]);

  // Cards arrive one by one as you scroll: left column from the left, right column a beat later from the right.
  useEffect(() => {
    const sec = root.current;
    if (!sec || reduced || typeof IntersectionObserver === "undefined") return;
    const cards = [...sec.querySelectorAll<HTMLElement>("article.anim-layer")].filter((c) => c.dataset.rv !== "done");
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target as HTMLElement;
        io.unobserve(el);
        el.dataset.rv = "done";
        const box = el.parentElement!.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        const full = r.width > box.width * 0.7;
        const left = r.left - box.left < box.width / 3;
        el.style.setProperty("--rv-d", full || left ? "0s" : ".2s");
        const cls = full ? "rv-up" : left ? "rv-l" : "rv-r";
        el.classList.add(cls);
        el.classList.remove("rv-wait");
        const done = (ev: AnimationEvent) => { if (ev.target !== el) return; el.classList.remove(cls); el.removeEventListener("animationend", done); };
        el.addEventListener("animationend", done);
      });
    }, { rootMargin: "0px 0px -14% 0px", threshold: 0.08 });
    cards.forEach((c) => { c.classList.add("rv-wait"); io.observe(c); });
    return () => io.disconnect();
  }, [tab, reduced]);

  const choose = (i: number) => { setPick(i); setWriting(true); timers.current.push(setTimeout(() => setWriting(false), 900)); };
  const opens = ["54% open", "49% open", "47% open"];
  const checks = ["Unsubscribe link and address added", "No spam-trigger words", "Reads well on phones", "Sends at 10 AM in each guest's time zone"];

  return (
    <section ref={root} id="platform" className="container" style={{ paddingBottom: 116, display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "24px 48px", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 28 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: "1 1 460px" }}>
          <a href="#platform" className="badge">What you get<span className="dot">→</span></a>
          <h2 className="h2">More bookings from guests you already have</h2>
        </div>
        <div style={{ flex: "1 1 360px", maxWidth: 440, display: "flex", flexDirection: "column", gap: 14 }}>
          <p className="lead">Set up your hotel once, in about five minutes. Every reply, offer, guest email and review answer is then written in your voice, ready to send.</p>
          <Link href="/signup" style={{ alignSelf: "flex-start", fontWeight: 500, fontSize: 17, textDecoration: "none", borderBottom: "1.5px solid var(--ink)" }}>Try it free for 30 days →</Link>
        </div>
      </div>

      <div className="pl-tabs" role="tablist" aria-label="What the platform does">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className="pl-tab" onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {show("back") && <article ref={mailCard} className="sh lift anim-layer" style={{ background: "var(--mint)", borderRadius: 29, padding: "32px 32px 0", display: "flex", flexDirection: "column", gap: 22, overflow: "hidden" }}>
        <CardHead title="Email campaigns" desc="Pick a design; the email is written for your guests, with your photos and colors." href="/signup" ink="#003d3d" deep="#bdebf0" icon={ico("M3 5h18v14H3zM3 7l9 6 9-6", "#003d3d")} />
        <div className="sh grid-2" style={{ background: "#fff", borderRadius: "22px 22px 0 0", padding: 24, gridTemplateColumns: "minmax(0,1fr) minmax(0,1.15fr)", gap: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}><span className="label">Pick a subject line</span><span className="pill" style={{ background: "var(--lav)", color: "var(--iris)" }}>Warm and intimate</span></span>
            {sampleLetters.map((l, i) => (
              <button key={i} type="button" onClick={() => choose(i)} aria-pressed={i === pick} style={{ textAlign: "left", border: `1.5px solid ${i === pick ? "var(--ink)" : "#ece9e1"}`, background: i === pick ? "var(--meadow)" : "#fff", borderRadius: 12, padding: "12px 14px", font: "15px var(--sans)", color: "var(--ink)", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, transition: "background-color .35s ease, border-color .35s ease" }}>
                <span>{l.subject}{i === pick && writing && <span style={{ display: "inline-block", width: 1.5, height: 15, background: "var(--ink)", marginLeft: 3, verticalAlign: -2, animation: "blink 1s steps(1) infinite" }} />}</span>
                <span className="muted" style={{ fontSize: 12, flexShrink: 0 }}>{opens[i].replace(" open", "")}</span>
              </button>
            ))}
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 6 }}>
              {checks.map((c, i) => (
                <span key={c} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, color: "var(--forest)", opacity: 0, animation: `fadeUp .5s ease forwards ${0.3 + i * 0.3}s` }}><span style={{ width: 20, height: 20, borderRadius: "50%", background: "var(--meadow)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>✓</span>{c}</span>
              ))}
            </div>
            <div style={{ marginTop: "auto", background: "var(--parch)", borderRadius: 14, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span style={{ color: "var(--slate)" }}>Past guests · Tue 10:00 AM</span><SendCounter run={visible && !reduced} /></span>
              <SendBar run={visible && !reduced} />
            </div>
          </div>
          <div style={{ background: "#efe9df", borderRadius: 16, padding: 18, display: "flex", justifyContent: "center" }}>
            <div style={{ width: "100%", maxWidth: 430, contain: "content" }}><EmailLetter c={sampleLetters[pick]} writing={writing} compact /></div>
          </div>
        </div>
      </article>}

      <div className="grid-2" key={tab}>
        {show("win") && <InboxCard />}
        {show("win") && <ProposalCard />}
        {show("win") && <AutoReplyCard />}
        {show("found") && <EventRadarCard />}
        {show("found") && <article ref={reviewCard} className="sh lift anim-layer" style={{ background: "var(--blush)", borderRadius: 29, padding: "30px 30px 0", display: "flex", flexDirection: "column", gap: 20, overflow: "hidden" }}>
          <CardHead title="Review replies" desc="Answer every Google and Tripadvisor review in minutes, in your voice." href="/signup" ink="#652ea3" deep="#efd9f5" icon={<span style={{ fontSize: 15 }}>★</span>} />
          <div className="sh" style={{ background: "#fff", borderRadius: "22px 22px 0 0", padding: "20px 20px 24px", display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
            <div style={{ display: "flex", gap: 10 }}>
              <span style={{ flex: "none", width: 32, height: 32, borderRadius: "50%", background: "var(--butter)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 500 }}>J</span>
              <div style={{ background: "var(--parch)", borderRadius: "4px 14px 14px 14px", padding: "10px 14px", display: "flex", flexDirection: "column", gap: 4, fontSize: 14 }}><span className="muted" style={{ fontSize: 12 }}><b style={{ fontWeight: 500, color: "var(--ink)" }}>Jordan P.</b> Google · <span style={{ color: "var(--saffron)" }}>★★★★☆</span></span>The soaking tubs were incredible. Dinner on Saturday was slow though.</div>
            </div>
            <div style={{ display: "flex", gap: 10, flexDirection: "row-reverse" }}>
              <span style={{ flex: "none", width: 32, height: 32, borderRadius: "50%", background: "var(--lav)", color: "var(--iris)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>M</span>
              <div style={{ background: "var(--lav)", borderRadius: "14px 4px 14px 14px", padding: "10px 14px", fontSize: 14, lineHeight: 1.4, maxWidth: "86%", minHeight: 100, contain: "content" }}><Typer run={reviewVisible && !reduced} /><span style={{ display: "inline-block", width: 1.5, height: 14, background: "var(--iris)", marginLeft: 2, verticalAlign: -2, animation: "blink 1s steps(1) infinite" }} /></div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}><span className="pill" style={{ border: "1.5px solid var(--ink)", padding: "6px 12px" }}>Edit</span><span className="pill" style={{ background: "var(--ink)", color: "#fff", padding: "7px 13px" }}>Post reply</span></div>
          </div>
        </article>}
        {show("found") && <StaysCard />}
        {show("back") && <CalendarCard />}
        {show("back") && <GuestListCard />}
        {show("back") && <JourneyCard />}
        {show("results") && <ResultsCard />}
      </div>
    </section>
  );
}
