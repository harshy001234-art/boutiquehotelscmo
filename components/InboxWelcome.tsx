"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

/** Shown once per account: invites the hotel to connect its reservations inbox. */
export function InboxWelcome({ onClose }: { onClose: () => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShow(true), 400); return () => clearTimeout(t); }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  if (!show) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="iw-title" data-lenis-prevent
      style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(0,31,31,.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, animation: "fadeUp .3s ease both" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card" style={{ maxWidth: 520, width: "100%", padding: "32px 30px", display: "flex", flexDirection: "column", gap: 16 }}>
        <span className="badge" style={{ paddingRight: 12 }}>New · Booking recovery</span>
        <h2 id="iw-title" style={{ fontSize: 30, lineHeight: 1.05 }}>Are bookings waiting in your inbox?</h2>
        <p className="muted" style={{ lineHeight: 1.5 }}>Connect your reservations email once. We&apos;ll find guest enquiries from the last 30 days, show which never got a reply, and keep watching every hour, so you never have to check by hand.</p>
        <ul style={{ display: "grid", gap: 8, padding: 0, listStyle: "none", fontSize: 15 }}>
          {["Unanswered enquiries and quiet quotes, in one list", "What each one could be worth at your rate", "Replies drafted for you to check and send"].map((t) => <li key={t}>✓ {t}</li>)}
        </ul>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
          <Link href="/inbox" className="btn" onClick={onClose}>Connect my inbox</Link>
          <button type="button" className="btn btn-o" onClick={onClose}>Not now</button>
        </div>
        <span className="muted" style={{ fontSize: 12 }}>You can do this any time from Inbox in the menu.</span>
      </div>
    </div>
  );
}
