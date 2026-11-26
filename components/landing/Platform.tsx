"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EmailLetter } from "../EmailLetter";
import { WillowArt } from "../WillowArt";
import { sampleLetters } from "@/lib/samples";
import { useInView } from "@/lib/useInView";

/* Small self-updating pieces, so the ticking numbers and typing don't re-render the whole section. */
const TOTAL = 2418;
/** The page is gliding: skip demo updates so every frame goes to the scroll. */
const scrolling = () => document.documentElement.classList.contains("is-scrolling");
function useTick(run: boolean, ms: number, next: (n: number) => number, still: number) {
  const [n, setN] = useState(still);
  useEffect(() => { if (!run) return; const id = setInterval(() => { if (!scrolling()) setN(next); }, ms); return () => clearInterval(id); }, [run, ms, next]);
  return run ? n : still;
}
const nextSent = (s: number) => (s >= TOTAL ? 0 : Math.min(TOTAL, s + 94));
function SendCounter({ run }: { run: boolean }) { const n = useTick(run, 160, nextSent, TOTAL); return <b style={{ fontWeight: 500 }}>{n.toLocaleString("en-US")} / 2,418</b>; }
function SendBar({ run }: { run: boolean }) { return <span style={{ height: 6, borderRadius: 3, background: "#e6e2d8", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: "100%", transformOrigin: "left", animation: run ? "barx 4.2s linear infinite" : "none", borderRadius: 3, background: "linear-gradient(90deg,#67e2eb,#a9eba9)" }} /></span>; }
const nextTy = (n: number) => (n > reply.length + 70 ? 0 : n + 1);
function Typer({ run }: { run: boolean }) { const n = useTick(run, 50, nextTy, reply.length); return <>{reply.slice(0, n)}</>; }

const reply = "Thank you, Jordan. We're so glad the tubs were a highlight. You're right about Saturday dinner, and we've added a second cook on weekends. We'd love to welcome you back. Maya, GM";

function useReduced() {
  const [r, setR] = useState(false);
  useEffect(() => setR(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  return r;
}

function CardHead({ title, desc, href, ink, deep, icon }: { title: string; desc: string; href: string; ink: string; deep: string; icon: React.ReactNode }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 22, fontWeight: 500, color: ink }}><span style={{ width: 32, height: 32, borderRadius: "50%", background: deep, display: "flex", alignItems: "center", justifyContent: "center" }}>{icon}</span>{title}</span>
        <span style={{ fontSize: 17, color: ink }}>{desc}</span>
      </div>
      <Link href={href} aria-label={title} style={{ flex: "none", width: 36, height: 36, borderRadius: "50%", background: deep, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", color: ink }}>→</Link>
    </div>
  );
}

const ico = (d: string, c: string) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" aria-hidden><path d={d} /></svg>;

export function Platform() {
  const reduced = useReduced();
  const [pick, setPick] = useState(0);
  const [writing, setWriting] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const root = useRef<HTMLElement>(null);
  const mailCard = useRef<HTMLElement>(null);
  const reviewCard = useRef<HTMLElement>(null);
  const visible = useInView(mailCard, "0px");
  const reviewVisible = useInView(reviewCard, "0px");
  useEffect(() => {
    if (reduced || !visible) return;
    const a = setInterval(() => {
      if (scrolling()) return;
      setPick((p) => (p + 1) % 3);
      setWriting(true);
      timers.current.push(setTimeout(() => setWriting(false), 1100));
    }, 4200);
    return () => { clearInterval(a); timers.current.forEach(clearTimeout); };
  }, [reduced, visible]);

  const choose = (i: number) => { setPick(i); setWriting(true); timers.current.push(setTimeout(() => setWriting(false), 900)); };
  const opens = ["54% open", "49% open", "47% open"];
  const checks = ["Unsubscribe link and address added", "No spam-trigger words", "Reads well on phones", "Sends at 10 AM in each guest's time zone"];

  return (
    <section ref={root} id="platform" className="container" style={{ paddingBottom: 116, display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "24px 48px", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 28 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: "1 1 460px" }}>
          <a href="#platform" className="badge">Platform overview<span className="dot">→</span></a>
          <h2 className="h2">Every channel your hotel needs, in one studio</h2>
        </div>
        <div style={{ flex: "1 1 360px", maxWidth: 440, display: "flex", flexDirection: "column", gap: 14 }}>
          <p className="lead">Tell us about your hotel once. The studio writes every email, caption and review reply in your voice, and plans the year around US holidays.</p>
          <Link href="/signup" style={{ alignSelf: "flex-start", fontWeight: 500, fontSize: 17, textDecoration: "none", borderBottom: "1.5px solid var(--ink)" }}>Take a tour →</Link>
        </div>
      </div>

      <article ref={mailCard} className="sh lift anim-layer" style={{ background: "var(--mint)", borderRadius: 29, padding: "32px 32px 0", display: "flex", flexDirection: "column", gap: 22, overflow: "hidden" }}>
        <CardHead title="Email campaigns" desc="Designed in your brand, written in your voice, ready for US inboxes." href="/signup" ink="#003d3d" deep="#bdebf0" icon={ico("M3 5h18v14H3zM3 7l9 6 9-6", "#003d3d")} />
        <div className="sh grid-2" style={{ background: "#fff", borderRadius: "22px 22px 0 0", padding: 24, gridTemplateColumns: "minmax(0,1fr) minmax(0,1.15fr)", gap: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}><span className="label">Pick a subject line</span><span className="pill" style={{ background: "var(--lav)", color: "var(--iris)" }}>✦ Warm and intimate</span></span>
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
      </article>

      <div className="grid-2">
        <article className="sh lift anim-layer" style={{ background: "var(--lime)", borderRadius: 29, padding: "30px 30px 0", display: "flex", flexDirection: "column", gap: 20, overflow: "hidden" }}>
          <CardHead title="Campaign calendar" desc="Every US holiday with a send date, drafted ahead." href="/signup" ink="#515c0b" deep="#e6efb8" icon={ico("M3 5h18v16H3zM3 10h18M8 3v4M16 3v4", "#515c0b")} />
          <div className="sh" style={{ background: "#fff", borderRadius: "22px 22px 0 0", padding: "20px 20px 24px", display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
            <div style={{ position: "relative", height: 58 }}>
              <div style={{ position: "absolute", left: 0, right: 0, top: 30, height: 2, background: "#eeeadf" }} />
              <div style={{ position: "absolute", left: 0, top: 30, height: 2, width: "34%", background: "#a9c23f", transformOrigin: "left", animation: "grow 2s ease both .3s" }} />
              <div className="label" style={{ position: "absolute", left: 0, right: 0, top: 40, display: "flex", justifyContent: "space-between" }}><span>Dec</span><span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span><span>May</span></div>
              <span style={{ position: "absolute", left: "4%", top: 24, width: 14, height: 14, borderRadius: "50%", background: "#515c0b" }} />
              <span style={{ position: "absolute", left: "4%", top: 24, width: 14, height: 14, borderRadius: "50%", background: "#515c0b", animation: "ping 1.8s ease-out infinite" }} />
              <span className="pill" style={{ position: "absolute", left: "12%", top: 0, background: "var(--ink)", color: "#fff", fontSize: 11, padding: "2px 8px" }}>NYE</span>
            </div>
            {[["Dec 31", "New Year's Eve", "Send now", "var(--ink)", "#fff"], ["Feb 14", "Valentine's Day", "Drafted ✓", "var(--meadow)", "var(--forest)"], ["May 9", "Mother's Day", "By Apr 11", "#f3f1ea", "var(--slate)"]].map(([d, n, s, bg, fg], i) => (
              <div key={n} style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", padding: "10px 12px", borderRadius: 12, background: i ? "#fff" : "var(--lime)", fontSize: 14, opacity: 0, animation: `fadeUp .5s ease forwards ${0.3 + i * 0.2}s` }}>
                <span style={{ display: "flex", gap: 10 }}><b style={{ fontWeight: 500, width: 48, color: "#515c0b" }}>{d}</b>{n}</span>
                <span className="pill" style={{ background: bg, color: fg }}>{s}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="sh lift anim-layer" style={{ background: "var(--petal)", borderRadius: 29, padding: "30px 30px 0", display: "flex", flexDirection: "column", gap: 20, overflow: "hidden" }}>
          <CardHead title="Guest lists" desc="Import past guests and send to the right segment." href="/signup" ink="#7a2251" deep="#f5c7f8" icon={ico("M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5", "#7a2251")} />
          <div className="sh" style={{ background: "#fff", borderRadius: "22px 22px 0 0", padding: "20px 20px 24px", display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <span style={{ display: "flex", alignItems: "center", paddingLeft: 8 }}>
                {[["S", "var(--butter)"], ["J", "var(--mint)"], ["P", "var(--lav)"], ["T", "var(--meadow)"], ["G", "var(--petal)"]].map(([i, bg]) => <span key={i} style={{ width: 30, height: 30, borderRadius: "50%", background: bg, border: "2px solid #fff", marginLeft: -8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 500 }}>{i}</span>)}
                <span style={{ marginLeft: 10, fontSize: 22, fontWeight: 500 }}>2,418</span><span className="muted" style={{ marginLeft: 6, fontSize: 13 }}>guests</span>
              </span>
              <span className="pill" style={{ background: "var(--meadow)", color: "var(--forest)" }}>✓ CSV imported</span>
            </div>
            {[["Came via OTA", "1,140", "47%", "#e48fd8"], ["Lapsed 12 months", "644", "27%", "#c79ee8"], ["Repeat guests", "312", "13%", "#f2a7c9"], ["VIP", "86", "4%", "#7a2251"]].map(([n, c, w, col], i) => (
              <div key={n} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}><span>{n}</span><b style={{ fontWeight: 500, color: "#7a2251" }}>{c}</b></span>
                <span style={{ height: 8, borderRadius: 4, background: "#f7eef8", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: w, borderRadius: 4, background: col, transformOrigin: "left", animation: `grow 1.4s cubic-bezier(.2,.8,.2,1) both ${0.3 + i * 0.15}s` }} /></span>
              </div>
            ))}
          </div>
        </article>

        <article ref={reviewCard} className="sh lift anim-layer" style={{ background: "var(--blush)", borderRadius: 29, padding: "30px 30px 0", display: "flex", flexDirection: "column", gap: 20, overflow: "hidden" }}>
          <CardHead title="Review replies" desc="Thoughtful answers to every Google and Tripadvisor review." href="/signup" ink="#652ea3" deep="#efd9f5" icon={<span style={{ fontSize: 15 }}>★</span>} />
          <div className="sh" style={{ background: "#fff", borderRadius: "22px 22px 0 0", padding: "20px 20px 24px", display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
            <div style={{ display: "flex", gap: 10 }}>
              <span style={{ flex: "none", width: 32, height: 32, borderRadius: "50%", background: "var(--butter)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 500 }}>J</span>
              <div style={{ background: "var(--parch)", borderRadius: "4px 14px 14px 14px", padding: "10px 14px", display: "flex", flexDirection: "column", gap: 4, fontSize: 14 }}><span className="muted" style={{ fontSize: 12 }}><b style={{ fontWeight: 500, color: "var(--ink)" }}>Jordan P.</b> Google · <span style={{ color: "var(--saffron)" }}>★★★★☆</span></span>The soaking tubs were incredible. Dinner on Saturday was slow though.</div>
            </div>
            <div style={{ display: "flex", gap: 10, flexDirection: "row-reverse" }}>
              <span style={{ flex: "none", width: 32, height: 32, borderRadius: "50%", background: "var(--lav)", color: "var(--iris)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>✦</span>
              <div style={{ background: "var(--lav)", borderRadius: "14px 4px 14px 14px", padding: "10px 14px", fontSize: 14, lineHeight: 1.4, maxWidth: "86%", minHeight: 100, contain: "content" }}><Typer run={reviewVisible && !reduced} /><span style={{ display: "inline-block", width: 1.5, height: 14, background: "var(--iris)", marginLeft: 2, verticalAlign: -2, animation: "blink 1s steps(1) infinite" }} /></div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}><span className="pill" style={{ border: "1.5px solid var(--ink)", padding: "6px 12px" }}>Edit</span><span className="pill" style={{ background: "var(--ink)", color: "#fff", padding: "7px 13px" }}>Post reply</span></div>
          </div>
        </article>

        <article className="sh lift anim-layer" style={{ background: "var(--leaf)", borderRadius: 29, padding: "30px 30px 0", display: "flex", flexDirection: "column", gap: 20, overflow: "hidden" }}>
          <CardHead title="Social posts" desc="Instagram captions and Google posts for every occasion." href="/signup" ink="#2a4e1c" deep="#c4efc8" icon={ico("M4 4h16v16H4zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", "#2a4e1c")} />
          <div className="sh grid-2" style={{ background: "#fff", borderRadius: "22px 22px 0 0", padding: "16px 16px 20px", gap: 14, flex: 1 }}>
            <div style={{ background: "#fbf7f0", borderRadius: 12, overflow: "hidden" }}>
              <div style={{ background: "#eef6e6" }}><WillowArt color="#2a4e1c" height={120} /></div>
              <span style={{ display: "flex", justifyContent: "space-between", padding: "8px 10px", fontSize: 16 }}><span style={{ color: "#d6336c", animation: "heart 2.4s ease-in-out infinite", display: "inline-block" }}>♥</span><span className="muted" style={{ fontSize: 12 }}>186 likes</span></span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 13, lineHeight: 1.4 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}><span style={{ width: 26, height: 26, borderRadius: "50%", background: "var(--oxblood)", color: "#fbf7f0", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--serif)", fontStyle: "italic" }}>W</span><b style={{ fontWeight: 500 }}>thewillowhouse</b></span>
              <span>First frost on the vines this morning. The fire pit&apos;s lit at four, cider&apos;s warm. Come find your chair.</span>
              <span style={{ color: "var(--forest)" }}>#healdsburg #winecountry #boutiquehotel</span>
              <span className="pill" style={{ marginTop: "auto", alignSelf: "flex-start", background: "var(--meadow)", color: "var(--forest)" }}>Scheduled · Fri 6:00 PM</span>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
