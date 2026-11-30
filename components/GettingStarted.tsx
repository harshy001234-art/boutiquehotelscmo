"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Demand } from "@/lib/useDemand";

type Item = { id: string; done: boolean; title: string; why: string; href: string; cta: string };

/**
 * Four setup steps as a list. Rows appear one by one, each "checking" for a moment before it settles,
 * like an assistant working through it. Skipped steps fold away and never come back.
 */
export function GettingStarted({ d, inbox, emailed, skipped, onSkip, onHide }: {
  d: Demand | null; inbox: boolean; emailed: boolean; skipped: string[]; onSkip: (id: string) => void; onHide: () => void;
}) {
  const [shown, setShown] = useState(0);          // rows revealed so far
  const [settled, setSettled] = useState(0);      // rows done "checking"
  const [leaving, setLeaving] = useState<string | null>(null);

  const items: Item[] = d ? [
    { id: "page", done: d.published, title: d.published ? "Your hotel page is live" : d.building ? "Building your hotel page…" : "Publish your hotel page",
      why: d.problems?.length && !d.building ? d.problems[0] : "Travellers find you through it and the event pages near you.", href: d.published && d.slug ? `/stays/hotel/${d.slug}` : "/hotel-page", cta: "Finish page" },
    { id: "booking", done: d.bookingUrl, title: d.bookingUrl ? "Booking link added" : "Add your booking link", why: "So every traveller we send can book with you directly.", href: "/hotel-page#booking", cta: "Add link" },
    { id: "inbox", done: inbox, title: inbox ? "Inbox connected" : "Connect your inbox", why: "See guest enquiries that never got a reply, and what they're worth.", href: "/inbox", cta: "Connect" },
    { id: "email", done: emailed, title: emailed ? "First email sent" : "Email your past guests", why: "Write a short email to bring past guests back, ready in minutes.", href: "/campaigns/new", cta: "Write email" },
  ].filter((i) => i.done || !skipped.includes(i.id)) : [];

  // Reveal one row every 260 ms; each row "checks" for 380 ms after it appears.
  useEffect(() => {
    if (!items.length || shown >= items.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), shown ? 260 : 120);
    return () => clearTimeout(t);
  }, [shown, items.length]);
  useEffect(() => {
    if (settled >= shown) return;
    const t = setTimeout(() => setSettled((n) => n + 1), 380);
    return () => clearTimeout(t);
  }, [settled, shown]);

  if (!d || !items.length) return null;
  const done = items.filter((i) => i.done).length;
  if (done === items.length) return null;
  const next = items.find((i) => !i.done);
  const pct = settled >= items.length ? (done / items.length) * 100 : 0;

  const skip = (id: string) => { setLeaving(id); setTimeout(() => { onSkip(id); setLeaving(null); }, 420); };

  return (
    <section className="card gs" aria-label="Getting started">
      <div className="gs-head">
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span className="label">Getting started · {done} of {items.length}</span>
          <h2 style={{ fontSize: 22 }}>{settled < items.length ? <span className="gs-thinking">Checking your setup<i>.</i><i>.</i><i>.</i></span> : done === 0 ? "Set up your studio" : items.length - done === 1 ? "One step left" : "Nicely done. Keep going"}</h2>
        </div>
        <button type="button" className="auth-link" style={{ fontSize: 13 }} onClick={onHide}>Hide</button>
      </div>
      <div className="gs-bar" aria-hidden><span style={{ width: `${Math.max(pct, settled ? 4 : 0)}%` }} /></div>
      <ol className="gs-list">
        {items.slice(0, shown).map((i, k) => {
          const checking = k >= settled;
          return (
            <li key={i.id} className={`gs-row${i.done && !checking ? " gs-done" : ""}${i === next && !checking ? " gs-next" : ""}${leaving === i.id ? " gs-leave" : ""}`}>
              <span className={`gs-dot${checking ? " gs-spin" : ""}`} aria-hidden>{!checking && i.done ? "✓" : ""}</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, flex: 1 }}>
                <b>{checking ? <span className="gs-shimmer">{i.title}</span> : i.title}</b>
                {!i.done && !checking && <span className="muted gs-why" style={{ fontSize: 13.5 }}>{i.why}</span>}
              </div>
              {!checking && !i.done && <span className="gs-actions">
                <button type="button" className="gs-skip" onClick={() => skip(i.id)} aria-label={`Skip: ${i.title}`}>Skip</button>
                <Link href={i.href} className={i === next ? "btn btn-sm" : "btn btn-o btn-sm"}>{i.cta}</Link>
              </span>}
              {!checking && i.done && i.id === "page" && d.slug && <Link href={i.href} target="_blank" style={{ fontSize: 13 }}>View ↗</Link>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
