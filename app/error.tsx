"use client";
import { useEffect } from "react";

/** Shown instead of a blank page if something on a page crashes. Retries once by itself. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    const chunk = /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module/i.test(error.message);
    const key = "bhcmo-recovered";
    let tried = false;
    try { tried = sessionStorage.getItem(key) === location.pathname; sessionStorage.setItem(key, location.pathname); } catch {}
    if (!tried) {
      // A new version was deployed while the page was open, or a browser extension changed the page: reload cleanly.
      if (chunk) location.reload(); else reset();
    }
    const t = setTimeout(() => { try { sessionStorage.removeItem(key); } catch {} }, 10000);
    return () => clearTimeout(t);
  }, [error, reset]);
  return (
    <div style={{ minHeight: "70vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div className="card" style={{ maxWidth: 440, padding: 32, display: "flex", flexDirection: "column", gap: 12, textAlign: "center", alignItems: "center" }}>
        <h1 style={{ fontSize: 28 }}>Something didn&apos;t load</h1>
        <p className="muted">Please reload the page. If you use a translation or grammar extension, try turning it off for this site.</p>
        <button type="button" className="btn" onClick={() => location.reload()}>Reload page</button>
      </div>
    </div>
  );
}
