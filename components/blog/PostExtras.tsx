"use client";
import { useEffect, useRef, useState } from "react";

/** Thin bar at the top that fills as you read. */
export function ReadingProgress() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const a = document.querySelector(".prose");
      if (a && bar.current) {
        const r = a.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (innerHeight * 0.35 - r.top) / Math.max(1, r.height - innerHeight * 0.4)));
        bar.current.style.transform = `scaleX(${p})`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <div aria-hidden style={{ position: "fixed", top: 0, left: 0, right: 0, height: 3, zIndex: 60, pointerEvents: "none" }}><div ref={bar} style={{ height: "100%", background: "var(--forest)", transform: "scaleX(0)", transformOrigin: "left" }} /></div>;
}

/** Copy link and share to LinkedIn, X, Facebook, WhatsApp. */
export function Share({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url), t = encodeURIComponent(title);
  const links: [string, string, string][] = [
    ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, "M4 9h3v11H4zM5.5 4a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5zM10 9h3v1.6c.5-.9 1.7-1.8 3.4-1.8 3.2 0 3.6 2.1 3.6 4.8V20h-3v-5.6c0-1.4 0-3-1.9-3s-2.1 1.4-2.1 2.9V20h-3z"],
    ["X", `https://twitter.com/intent/tweet?url=${u}&text=${t}`, "M4 4l16 16M20 4L4 20"],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`, "M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"],
    ["WhatsApp", `https://wa.me/?text=${t}%20${u}`, "M4 20l1.3-4A8 8 0 1 1 8 19zM9 9c0 3 3 6 6 6l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z"],
  ];
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <span className="label" style={{ marginRight: 4 }}>Share</span>
      {links.map(([n, href, d]) => (
        <a key={n} href={href} target="_blank" rel="noopener" aria-label={`Share on ${n}`} title={n} className="share-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d={d} /></svg>
        </a>
      ))}
      <button type="button" className="share-btn" style={{ width: "auto", padding: "0 12px", fontSize: 13 }} onClick={() => navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); })}>{copied ? "✓ Copied" : "Copy link"}</button>
    </div>
  );
}
