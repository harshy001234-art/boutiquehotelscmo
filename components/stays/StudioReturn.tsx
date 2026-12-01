"use client";
import { useEffect, useState } from "react";

const KEY = "bhc-from-studio";
/** Where each studio page sends the hotelier back to. Only studio paths are allowed. */
const safe = (p: string | null) => (p && /^\/(events|dashboard|hotel-page|calendar)$/.test(p) ? p : "/events");

/** A small bar on public pages opened from the studio, so the hotelier can close the preview and get back. */
export function StudioReturn() {
  const [back, setBack] = useState<string | null>(null);
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.get("from") === "studio") {
        const b = safe(q.get("back"));
        sessionStorage.setItem(KEY, b);
        // Keep the shared URL clean: drop the studio markers from the address bar.
        q.delete("from"); q.delete("back");
        const rest = q.toString();
        window.history.replaceState(window.history.state, "", window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash);
      }
      const s = sessionStorage.getItem(KEY);
      if (s) setBack(safe(s));
    } catch {}
  }, []);
  useEffect(() => {
    if (!back) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  if (!back) return null;

  const close = () => {
    try { sessionStorage.removeItem(KEY); } catch {}
    // A tab the studio opened can close itself; if the browser refuses, go back to the studio here.
    window.close();
    setTimeout(() => window.location.assign(back), 250);
  };
  const label = back === "/dashboard" ? "Dashboard" : back === "/hotel-page" ? "Hotel page" : back === "/calendar" ? "Holidays" : "Events";

  return (
    <div className="sr" role="region" aria-label="Studio preview">
      <span className="sr-t"><i aria-hidden />Previewing as a guest</span>
      <button type="button" className="sr-x" onClick={close} aria-label={`Close preview and go back to ${label}`}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
        Back to {label}
      </button>
    </div>
  );
}
