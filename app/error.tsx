"use client";
import Link from "next/link";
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
    <section className="page-recovery">
      <div className="page-recovery-card">
        <h1>Something didn&apos;t load</h1>
        <p className="muted">Try reloading the page, or return to the homepage.</p>
        <div className="region-actions"><button type="button" className="btn btn-sm" onClick={() => location.reload()}>Reload page</button><Link href="/" className="btn btn-o btn-sm">Go to homepage</Link></div>
      </div>
    </section>
  );
}
