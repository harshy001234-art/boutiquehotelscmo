"use client";
import Link from "next/link";
import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion as useMotionReducedMotion, useScroll, useTransform } from "motion/react";
import { EmailLetter } from "../EmailLetter";
import { AutoReplyCard, CalendarCard, CardHead, EventRadarCard, GuestListCard, InboxCard, JourneyCard, ProposalCard, ResultsCard, StaysCard, ico } from "./PlatformCards";
import { sampleLetters } from "@/lib/samples";
import { useInView, useReducedMotion } from "@/lib/useInView";

/* Small self-updating pieces, so the ticking numbers and typing don't re-render the whole section. */
const TOTAL = 2418;
function useTick(run: boolean, ms: number, next: (n: number) => number, still: number) {
  const [n, setN] = useState(still);
  useEffect(() => { if (!run) return; const id = setInterval(() => setN(next), ms); return () => clearInterval(id); }, [run, ms, next]);
  return run ? n : still;
}
const nextSent = (s: number) => (s >= TOTAL ? 0 : Math.min(TOTAL, s + 53));
function SendCounter({ run }: { run: boolean }) { const n = useTick(run, 90, nextSent, TOTAL); return <b style={{ fontWeight: 500, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", minWidth: "12ch", textAlign: "right" }}>{n.toLocaleString("en-US")} / 2,418</b>; }
function SendBar({ run }: { run: boolean }) { return <span style={{ height: 6, borderRadius: 3, background: "#e6e2d8", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: "100%", transformOrigin: "left", animation: run ? "barx 4.2s linear infinite" : "none", borderRadius: 3, background: "linear-gradient(90deg,#67e2eb,#a9eba9)" }} /></span>; }
const nextTy = (n: number) => (n > reply.length + 70 ? 0 : n + 1);
function Typer({ run }: { run: boolean }) { const n = useTick(run, 38, nextTy, reply.length); return <>{reply.slice(0, n)}</>; }

const reply = "Thank you, Jordan! So glad you loved the tubs. You're right about Saturday dinner; we've added a second cook. Hope to see you again. Maya";

/** The four things a hotel owner wants, each with the products that do it. */
const TABS = [
  { id: "all", label: "Everything" },
  { id: "win", label: "Win the enquiry" },
  { id: "found", label: "Get found" },
  { id: "back", label: "Bring guests back" },
  { id: "results", label: "See what worked" },
] as const;
type Tab = (typeof TABS)[number]["id"];

// Motion choreography keeps the existing card components intact while adding a precise, lightweight entrance.
const cardVariants = {
  hidden: { opacity: 0, y: 22, scale: 0.985 },
  visible: (index: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.72, delay: index * 0.08, ease: [0.16, 1, 0.3, 1] as const },
  }),
};
function MotionCard({ children, index, reduced }: { children: React.ReactNode; index: number; reduced: boolean }) {
  return (
    <motion.div
      className="platform-motion-card"
      custom={index}
      variants={cardVariants}
      initial={reduced ? false : "hidden"}
      whileInView={reduced ? undefined : "visible"}
      viewport={{ once: true, amount: 0.18, margin: "0px 0px -10% 0px" }}
      style={{
        // The stack is intentionally sticky; Motion still owns the entrance transform.
        // Keeping the two effects on separate properties avoids layout work while scrolling.
        position: "sticky",
        top: "calc(clamp(84px, 10vh, 112px) + (var(--stack-index) * 5px))",
        zIndex: index + 1,
        "--stack-index": index,
        willChange: reduced ? undefined : "transform, opacity",
      } as CSSProperties}
    >
      {children}
    </motion.div>
  );
}

export function Platform() {
  const reduced = useReducedMotion();
  const [tab, setTab] = useState<Tab>("all");
  const show = (g: Tab) => tab === "all" || tab === g;
  const [pick, setPick] = useState(0);
  const [writing, setWriting] = useState(false);
  const writingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishWriting = (ms: number) => {
    if (writingTimer.current) clearTimeout(writingTimer.current);
    writingTimer.current = setTimeout(() => { setWriting(false); writingTimer.current = null; }, ms);
  };
  useEffect(() => () => { if (writingTimer.current) clearTimeout(writingTimer.current); }, []);

  const root = useRef<HTMLElement>(null);
  const motionReduced = useMotionReducedMotion();
  const reduceMotion = reduced || motionReduced === true;
  const { scrollYProgress } = useScroll({ target: root, offset: ["start end", "end start"] });
  const headingY = useTransform(scrollYProgress, [0, 0.38], [24, 0]);
  const headingOpacity = useTransform(scrollYProgress, [0, 0.24], [0.72, 1]);
  const mailCard = useRef<HTMLElement>(null);
  const reviewCard = useRef<HTMLElement>(null);
  const visible = useInView(mailCard);
  const reviewVisible = useInView(reviewCard);
  useEffect(() => {
    if (reduced || !visible) { setWriting(false); return; }
    const a = setInterval(() => {
      setPick((p) => (p + 1) % 3);
      setWriting(true);
      finishWriting(1100);
    }, 4200);
    return () => { clearInterval(a); if (writingTimer.current) clearTimeout(writingTimer.current); };
  }, [reduced, visible]);

  const choose = (i: number) => { setPick(i); setWriting(true); finishWriting(900); };
  const opens = ["54% open", "49% open", "47% open"];
  const checks = ["Spam-checked, unsubscribe added", "Looks right on phones", "Sends 10 AM, guest's time"];

  return (
    <section ref={root} id="platform" className="container" style={{ paddingBottom: 116, display: "flex", flexDirection: "column", gap: 20 }}>
      <motion.div style={reduceMotion ? undefined : { y: headingY, opacity: headingOpacity }}>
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
      </motion.div>

      <div className="pl-tabs" role="tablist" aria-label="What the platform does">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className="pl-tab" onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {show("back") && <MotionCard index={0} reduced={reduceMotion}><article ref={mailCard} className="sh lift anim-layer platform-card-shell" style={{ background: "var(--mint)", borderRadius: 29, padding: "24px 24px 0", display: "flex", flexDirection: "column", gap: 18, overflow: "hidden" }}>
        <CardHead title="Email campaigns" desc="Pick a design. We write it in your voice." href="/signup" ink="#003d3d" deep="#bdebf0" icon={ico("M3 5h18v14H3zM3 7l9 6 9-6", "#003d3d")} />
        <div className="sh grid-2 platform-mail-body" style={{ background: "#fff", borderRadius: "20px 20px 0 0", padding: 20, gridTemplateColumns: "minmax(0,1fr) minmax(0,1.15fr)", gap: 20 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}><span className="label">Pick a subject line</span><span className="pill" style={{ background: "var(--lav)", color: "var(--iris)" }}>Warm and intimate</span></span>
            {sampleLetters.map((l, i) => (
              <button key={i} type="button" onClick={() => choose(i)} aria-pressed={i === pick} style={{ textAlign: "left", border: `1.5px solid ${i === pick ? "var(--ink)" : "#ece9e1"}`, background: i === pick ? "var(--meadow)" : "#fff", borderRadius: 12, padding: "12px 14px", font: "15px var(--sans)", color: "var(--ink)", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, transition: "background-color .35s ease, border-color .35s ease" }}>
                <span style={{ position: "relative" }}>{l.subject}{i === pick && writing && <span aria-hidden style={{ position: "absolute", right: -5, bottom: 2, width: 1.5, height: 15, background: "var(--ink)", animation: "blink 1s steps(1) infinite" }} />}</span>
                <span className="muted" style={{ fontSize: 12, flexShrink: 0 }}>{opens[i].replace(" open", "")}</span>
              </button>
            ))}
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 6 }}>
              {checks.map((c, i) => (
                <span key={c} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, color: "var(--forest)", opacity: 0, animation: `fadeUp .5s ease forwards ${0.3 + i * 0.3}s` }}><span style={{ width: 20, height: 20, borderRadius: "50%", background: "var(--meadow)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>✓</span>{c}</span>
              ))}
            </div>
            <div style={{ marginTop: "auto", background: "var(--parch)", borderRadius: 14, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
              <span style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13 }}><span style={{ color: "var(--slate)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Sending to past guests</span><SendCounter run={visible && !reduced} /></span>
              <SendBar run={visible && !reduced} />
            </div>
          </div>
          <div className="pc-mailview">
            <div style={{ width: "100%", maxWidth: 430, contain: "content" }}><EmailLetter c={sampleLetters[pick]} writing={writing} compact /></div>
          </div>
        </div>
      </article></MotionCard>}

      <div className="platform-card-stack" key={tab}>
        {show("win") && <MotionCard index={1} reduced={reduceMotion}><InboxCard /></MotionCard>}
        {show("win") && <MotionCard index={2} reduced={reduceMotion}><ProposalCard /></MotionCard>}
        {show("win") && <MotionCard index={3} reduced={reduceMotion}><AutoReplyCard /></MotionCard>}
        {show("found") && <MotionCard index={5} reduced={reduceMotion}><EventRadarCard /></MotionCard>}
        {show("found") && <MotionCard index={7} reduced={reduceMotion}><article ref={reviewCard} className="sh lift anim-layer" style={{ background: "var(--blush)", borderRadius: 29, padding: "30px 30px 0", display: "flex", flexDirection: "column", gap: 20, overflow: "hidden" }}>
          <CardHead title="Review replies" desc="Paste a review. Get a reply in your voice." href="/signup" ink="#652ea3" deep="#efd9f5" icon={<span style={{ fontSize: 15 }}>★</span>} />
          <div className="sh pc-body">
            <div style={{ display: "flex", gap: 10 }}>
              <span style={{ flex: "none", width: 32, height: 32, borderRadius: "50%", background: "var(--butter)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 500 }}>J</span>
              <div style={{ background: "var(--parch)", borderRadius: "4px 14px 14px 14px", padding: "10px 14px", display: "flex", flexDirection: "column", gap: 4, fontSize: 14 }}><span className="muted" style={{ fontSize: 12 }}><b style={{ fontWeight: 500, color: "var(--ink)" }}>Jordan P.</b> Google · <span style={{ color: "var(--saffron)" }}>★★★★☆</span></span>The soaking tubs were incredible. Dinner on Saturday was slow though.</div>
            </div>
            <div style={{ display: "flex", gap: 10, flexDirection: "row-reverse" }}>
              <span style={{ flex: "none", width: 32, height: 32, borderRadius: "50%", background: "var(--lav)", color: "var(--iris)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>M</span>
              <div style={{ background: "var(--lav)", borderRadius: "14px 4px 14px 14px", padding: "10px 14px", fontSize: 14, lineHeight: 1.4, width: "86%", minHeight: 82, contain: "content" }}><Typer run={reviewVisible && !reduced} /><span style={{ display: "inline-block", width: 1.5, height: 14, background: "var(--iris)", marginLeft: 2, verticalAlign: -2, animation: "blink 1s steps(1) infinite" }} /></div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}><span className="pc-status" style={{ minWidth: 64, background: "#fff", color: "var(--ink)", boxShadow: "inset 0 0 0 1.5px var(--ink)" }}>Edit</span><span className="pc-status" style={{ minWidth: 104, background: "var(--ink)", color: "#fff" }}>Copy reply</span></div>
          </div>
        </article></MotionCard>}
        {show("found") && <MotionCard index={6} reduced={reduceMotion}><StaysCard /></MotionCard>}
        {show("back") && <MotionCard index={8} reduced={reduceMotion}><CalendarCard /></MotionCard>}
        {show("back") && <MotionCard index={9} reduced={reduceMotion}><GuestListCard /></MotionCard>}
        {show("back") && <MotionCard index={10} reduced={reduceMotion}><JourneyCard /></MotionCard>}
        {show("results") && <MotionCard index={11} reduced={reduceMotion}><ResultsCard /></MotionCard>}
      </div>
    </section>
  );
}
