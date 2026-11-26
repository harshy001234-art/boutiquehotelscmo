"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { WillowArt } from "../WillowArt";

function useCountUp(ms = 1800) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setT(1); return; }
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      setT(1 - Math.pow(1 - k, 3));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ms]);
  return t;
}

const spark = (arr: number[]) => {
  const mx = Math.max(...arr), mn = Math.min(...arr);
  return arr.map((v, i) => `${i ? "L" : "M"}${((i * 120) / (arr.length - 1)).toFixed(1)} ${(28 - ((v - mn) / (mx - mn || 1)) * 24).toFixed(1)}`).join("");
};

export function HeroFrame() {
  const t = useCountUp();
  const kpis = [
    { l: "Direct bookings", v: `$${(18.4 * t).toFixed(1)}k`, d: "↑ 22%", bg: "var(--mint)", ink: "#003d3d", s: spark([4, 6, 5, 8, 7, 10, 12, 11, 15, 18]) },
    { l: "Enquiries answered", v: `${Math.round(96 * t)}%`, d: "↑ 31 pts", bg: "var(--lime)", ink: "#515c0b", s: spark([40, 42, 41, 45, 44, 47, 49, 48, 51]) },
    { l: "Guests", v: Math.round(2418 * t).toLocaleString("en-US"), d: "+164", bg: "var(--lav)", ink: "#652ea3", s: spark([1800, 1900, 1950, 2050, 2100, 2200, 2260, 2350, 2418]) },
    { l: "OTA fees saved", v: `$${(3.3 * t).toFixed(1)}k`, d: "↑ 18%", bg: "var(--blush)", ink: "#7a2251", s: spark([1, 1.4, 1.3, 1.9, 2.2, 2.1, 2.7, 3, 3.3]) },
  ];
  const camps = [
    { n: "Thanksgiving by the fire", b: "$7,960", w: "76%", c: "#67e2eb", d: ".4s" },
    { n: "Fall harvest weekends", b: "$10,460", w: "100%", c: "#a9eba9", d: ".6s" },
    { n: "Pre-arrival welcome", b: "$2,180", w: "21%", c: "#dcc2eb", d: ".8s" },
  ];
  return (
    <section aria-label="Product" className="container" style={{ paddingBottom: 116 }}>
      <div className="anim-layer" style={{ position: "relative", borderRadius: 29, padding: "72px clamp(16px,5vw,80px) 0", background: "linear-gradient(100deg,#fbd5ef 0%,#fde9f6 30%,#e4f7f9 62%,#9fe9e4 100%)", overflow: "hidden" }}>
        <div aria-hidden style={{ position: "absolute", width: 520, height: 520, left: -120, top: -180, borderRadius: "50%", background: "radial-gradient(circle,rgba(250,180,230,.7),rgba(250,180,230,0) 65%)", animation: "blobA 14s ease-in-out infinite" }} />
        <div aria-hidden style={{ position: "absolute", width: 560, height: 560, right: -140, bottom: -220, borderRadius: "50%", background: "radial-gradient(circle,rgba(103,226,235,.65),rgba(103,226,235,0) 65%)", animation: "blobB 16s ease-in-out infinite" }} />
        <FloatCard style={{ left: "clamp(8px,2vw,28px)", top: 150 }} bg="var(--meadow)" icon="$" title="New direct booking" sub="3 nights · $1,140 · no OTA fee" />
        <FloatCard style={{ right: "clamp(8px,2vw,28px)", top: 330, animationDelay: "4s", opacity: 0 }} bg="var(--lav)" icon="★" title="Review reply posted" sub="Google · 4 stars" />

        <div className="sh hero-frame" style={{ position: "relative", zIndex: 2, background: "#fff", borderRadius: "22px 22px 0 0", padding: "26px 26px 30px", display: "flex", flexDirection: "column", gap: 18, animation: "rise 1s cubic-bezier(.2,.8,.2,1) both" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--butter)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 500 }}>M</span>
              <span style={{ display: "flex", flexDirection: "column" }}><span style={{ fontSize: 22, fontWeight: 500 }}>Good morning, Maya</span><span className="muted" style={{ fontSize: 13 }}>The Willow House · Tuesday, Nov 24</span></span>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span className="pill" style={{ background: "var(--meadow)", fontSize: 14, padding: "8px 14px", gap: 8 }}>
                <span style={{ position: "relative", width: 8, height: 8 }}><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--forest)" }} /><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--forest)", animation: "ping 1.6s ease-out infinite" }} /></span>
                3 guests waiting for a reply
              </span>
              <Link href="/signup" className="btn btn-sm">+ New campaign</Link>
            </div>
          </div>
          <div className="grid-4">
            {kpis.map((k) => (
              <div key={k.l} className="lift" style={{ background: k.bg, borderRadius: 16, padding: "16px 16px 10px", display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ display: "flex", justifyContent: "space-between", gap: 6 }}><span className="label" style={{ color: "var(--slate)" }}>{k.l}</span><span className="pill" style={{ background: "rgba(255,255,255,.7)", color: k.ink, padding: "2px 7px", fontSize: 11 }}>{k.d}</span></span>
                <span style={{ fontSize: 32, fontWeight: 500, letterSpacing: "-0.024em", fontVariantNumeric: "tabular-nums" }}>{k.v}</span>
                <svg viewBox="0 0 120 32" preserveAspectRatio="none" style={{ width: "100%", height: 32 }} aria-hidden><path d={k.s} fill="none" stroke={k.ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ strokeDasharray: 200, strokeDashoffset: 200, animation: "draw 1.8s ease .5s forwards" }} /></svg>
              </div>
            ))}
          </div>
          <div className="grid-2" style={{ gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1fr)", gap: 12 }}>
            <div style={{ border: "1px solid #ece9e1", borderRadius: 16, padding: "16px 18px" }}>
              <span style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}><span className="label">Recent campaigns</span><span className="label">Bookings</span></span>
              {camps.map((c) => (
                <div key={c.n} style={{ display: "flex", flexDirection: "column", gap: 7, padding: "11px 0", borderTop: "1px solid #f0eee8" }}>
                  <span style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}><span>{c.n}</span><span style={{ color: "var(--forest)", fontWeight: 500 }}>{c.b}</span></span>
                  <span style={{ height: 6, borderRadius: 3, background: "#f3f1ea", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: c.w, borderRadius: 3, background: c.c, transformOrigin: "left", animation: `grow 1.4s cubic-bezier(.2,.8,.2,1) both ${c.d}` }} /></span>
                </div>
              ))}
            </div>
            <div style={{ background: "#f4f1ec", borderRadius: 16, padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ background: "#fbf7f0", fontFamily: "var(--serif)", textAlign: "center", borderRadius: 8, overflow: "hidden" }}>
                <div style={{ padding: 9, fontSize: 15, fontStyle: "italic", fontWeight: 500, color: "var(--oxblood)" }}>The Willow House</div>
                <WillowArt height={74} />
                <div style={{ padding: 9, fontSize: 16, fontWeight: 600 }}>December slows down here</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--slate)" }}><span>Sending to past guests</span><b style={{ fontWeight: 500, color: "var(--ink)" }}>2,418</b></span>
                <span style={{ height: 6, borderRadius: 3, background: "#e6e2d8", overflow: "hidden" }}><span style={{ display: "block", height: "100%", borderRadius: 3, background: "linear-gradient(90deg,#67e2eb,#a9eba9)", transformOrigin: "left", animation: "sendx 5s ease-in-out infinite" }} /></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FloatCard({ style, bg, icon, title, sub }: { style: React.CSSProperties; bg: string; icon: string; title: string; sub: string }) {
  return (
    <div aria-hidden className="sh hide-sm" style={{ position: "absolute", zIndex: 3, background: "#fff", borderRadius: 14, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10, animation: "pop 8s ease-in-out infinite", ...style }}>
      <span style={{ width: 32, height: 32, borderRadius: "50%", background: bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>{icon}</span>
      <span style={{ display: "flex", flexDirection: "column" }}><span style={{ fontSize: 13, fontWeight: 500 }}>{title}</span><span className="muted" style={{ fontSize: 12 }}>{sub}</span></span>
    </div>
  );
}
