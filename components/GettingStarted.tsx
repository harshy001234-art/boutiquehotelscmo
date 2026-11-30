"use client";
import Link from "next/link";
import type { Demand } from "@/lib/useDemand";

export type Item = { id: string; done: boolean; title: string; why: string; href: string; cta: string };

/** Five steps from sign-up to a fully working studio. Shows the next one first. */
export function GettingStarted({ d, inbox, googleDone, emailed, onHide }: { d: Demand | null; inbox: boolean; googleDone: boolean; emailed: boolean; onHide: () => void }) {
  if (!d) return null;
  const items: Item[] = [
    { id: "page", done: d.published, title: d.published ? "Your hotel page is live" : d.building ? "Building your hotel page…" : "Publish your hotel page", why: d.problems?.length && !d.building ? d.problems[0] : "Travellers find you through it and the event pages near you.", href: d.published ? `/stays/hotel/${d.slug}` : "/hotel-page", cta: d.published ? "View" : "Finish page" },
    { id: "inbox", done: inbox, title: "Connect your inbox", why: "See guest enquiries that never got a reply, and what they're worth.", href: "/inbox", cta: "Connect" },
    { id: "booking", done: d.bookingUrl, title: "Add your booking link", why: "So every traveller we send can book with you directly.", href: "/hotel-page", cta: "Add link" },
    { id: "google", done: googleDone, title: "Get booked from Google", why: "Put your own rate next to the OTAs on Google, free per click.", href: "/google", cta: "Start" },
    { id: "email", done: emailed, title: "Email your past guests", why: "Import your list and send the first email, ready in minutes.", href: "/guests", cta: "Import guests" },
  ];
  const n = items.filter((i) => i.done).length;
  if (n === items.length) return null;
  const next = items.find((i) => !i.done)!;
  return (
    <section className="card gs" aria-label="Getting started">
      <div className="gs-head">
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span className="label">Getting started · {n} of {items.length}</span>
          <h2 style={{ fontSize: 22 }}>{n <= 1 ? "Set up your studio" : n === items.length - 1 ? "One step left" : "Keep going"}</h2>
        </div>
        <button type="button" className="auth-link" style={{ fontSize: 13 }} onClick={onHide}>Hide</button>
      </div>
      <div className="gs-bar" aria-hidden><span style={{ width: `${Math.max(8, (n / items.length) * 100)}%` }} /></div>
      <ol className="gs-list">
        {items.map((i) => (
          <li key={i.id} className={i.done ? "gs-done" : i === next ? "gs-next" : ""}>
            <span className="gs-dot" aria-hidden>{i.done ? "✓" : ""}</span>
            <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, flex: 1 }}>
              <b>{i.title}</b>
              {!i.done && <span className="muted" style={{ fontSize: 13.5 }}>{i.why}</span>}
            </div>
            {!i.done ? <Link href={i.href} className={i === next ? "btn btn-sm" : "btn btn-o btn-sm"}>{i.cta}</Link>
              : i.id === "page" ? <Link href={i.href} target="_blank" style={{ fontSize: 13 }}>View ↗</Link> : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
