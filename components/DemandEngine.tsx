"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";

type D = { published: boolean; slug: string | null; bookingUrl: boolean; clicksMonth: number; fromEvents: number; clicksTotal: number; events: { slug: string; name: string; date: string; venue: string; miles: number | null }[] };
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Dashboard card: what the Demand Engine did this month, with nothing for the hotel to do except publish its page once. */
export function DemandEngine() {
  const { user, getToken } = useAuth();
  const [d, setD] = useState<D | null>(null);
  useEffect(() => {
    if (!user) return;
    (async () => {
      const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "demand", idToken: await getToken() }) }).catch(() => null);
      if (r?.ok) setD(await r.json());
    })();
  }, [user, getToken]);
  if (!d) return null;

  const on = d.published;
  return (
    <section className="card demand" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ display: "inline-flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 600, letterSpacing: ".08em", textTransform: "uppercase", color: on ? "#1e7a46" : "var(--slate)" }}>
            <span className={on ? "demand-dot on" : "demand-dot"} />Demand Engine · {on ? "On" : "Off"}
          </span>
          <h2 style={{ fontSize: 22 }}>{on ? "New travellers, found for you" : "Get found by new travellers"}</h2>
          <p className="muted" style={{ fontSize: 14, maxWidth: 560 }}>{on
            ? "Every day we find concerts, games and shows near your hotel and publish a “where to stay” page for each one. Travellers land there and go straight to your booking page."
            : "Publish your free hotel page once. From then on we find events near you every day and send their travellers to your own booking page."}</p>
        </div>
        {!on && <Link href="/hotel-page" className="btn">Publish my hotel page</Link>}
      </div>
      {on && <>
        <div className="demand-stats">
          <div><b>{d.events.length}</b><span>events near you, with a page</span></div>
          <div><b>{d.clicksMonth}</b><span>travellers sent to your booking page this month</span></div>
          <div><b>{d.fromEvents}</b><span>of them from event pages</span></div>
        </div>
        {!d.bookingUrl && <p className="notice" style={{ margin: 0 }}>Add your booking link on <Link href="/hotel-page">Hotel page</Link> so travellers can book directly. Until then they reach your page and can send a question.</p>}
        {d.events.length > 0 ? <ul className="demand-list">{d.events.slice(0, 4).map((e) => (
          <li key={e.slug}><a href={`/stays/events/${e.slug}`} target="_blank" rel="noopener">
            <span className="muted">{day(e.date)}</span><b>{e.name}</b><span className="muted">{e.venue}{e.miles != null ? ` · ${e.miles} mi` : ""}</span><span aria-hidden>↗</span>
          </a></li>))}</ul>
          : <p className="muted" style={{ fontSize: 14 }}>Looking for events near you. New ones show up here within a day.</p>}
      </>}
    </section>
  );
}
