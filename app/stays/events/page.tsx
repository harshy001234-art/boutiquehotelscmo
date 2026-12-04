import type { Metadata } from "next";
import Link from "next/link";
import { publishedListings } from "@/lib/staysServer";
import { upcomingEvents } from "@/lib/eventsServer";
import { countryName, stateName, noCity } from "@/lib/stays";
import { fmtDay, fmtTime, segColor } from "@/components/stays/EventStays";
import { eventHubs } from "@/lib/eventHubs";

export const revalidate = 1800;
export const metadata: Metadata = {
  title: "Upcoming Concerts, Games and Shows: Where to Stay Nearby",
  description: "Concerts, games, shows and festivals coming up, each with independent boutique hotels nearby that you can book direct.",
  alternates: { canonical: "/stays/events" },
};
const serif = { fontFamily: "var(--display)", fontWeight: 652, letterSpacing: "-0.03em" } as const;

export default async function EventsHub({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const [events, listings, hubs] = await Promise.all([upcomingEvents(), publishedListings(), eventHubs()]);
  const published = new Set(listings.map((l) => l.slug));
  const all = events.filter((e) => e.at > Date.now());
  const reg = (e: { state?: string; country?: string }) => (!e.country || e.country === "US" ? e.state || "" : `c-${e.country}`);
  const regLabel = (r: string) => (r.startsWith("c-") ? countryName(r.slice(2)) : stateName(r));
  const states = [...new Set(all.map(reg))].filter(Boolean).sort((a, b) => regLabel(a).localeCompare(regLabel(b)));
  const list = s ? all.filter((e) => reg(e) === s) : all;
  const topVenues = [...hubs.venues].sort((a, b) => b.events.length - a.events.length).slice(0, 12);
  const months = new Map<string, typeof list>();
  for (const e of list.slice(0, 300)) { const k = e.date.slice(0, 7); months.set(k, [...(months.get(k) || []), e]); }
  return (
    <>
      <section className="container" style={{ padding: "48px 24px 18px", display: "flex", flexDirection: "column", gap: 14 }}>
        <span className="st-kicker">Event Radar</span>
        <h1 style={{ ...serif, fontSize: "clamp(36px,5vw,62px)", lineHeight: 1.02 }}>Find events near your stay</h1>
        <p className="lead" style={{ maxWidth: 600 }}>Browse upcoming concerts, games and shows. When a nearby hotel is listed, you can book directly with the property.</p>
        {states.length > 1 && <nav className="chips" aria-label="Filter events by region">
          <Link href="/stays/events" aria-current={!s ? "page" : undefined} className="pill" style={{ background: !s ? "var(--ink)" : "#f0ece2", color: !s ? "#fff" : "inherit", textDecoration: "none" }}>All</Link>
          {states.map((st) => <Link key={st} href={`/stays/events?s=${st}`} aria-current={s === st ? "page" : undefined} className="pill" style={{ background: s === st ? "var(--ink)" : "#f0ece2", color: s === st ? "#fff" : "inherit", textDecoration: "none" }}>{regLabel(st)}</Link>)}
        </nav>}
      </section>
      {!s && (hubs.cities.length > 0 || topVenues.length > 0) && <section className="container" style={{ padding: "0 24px 24px", display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="chips">{hubs.cities.map((c) => <Link key={c.slug} href={`/stays/whats-on/${c.slug}`} className="pill" style={{ background: "#e6f2ec", color: "#1e5c3d", textDecoration: "none" }}>What&apos;s on in {c.name}</Link>)}</div>
        <div className="chips">{topVenues.map((v) => <Link key={v.slug} href={`/stays/near/${v.slug}`} className="pill" style={{ background: "#f0ece2", textDecoration: "none" }}>Hotels near {v.name}</Link>)}</div>
      </section>}
      <section className="container" style={{ padding: "8px 24px 70px" }}>
        {!list.length && <p className="muted">{s ? "No upcoming events in this region." : "No upcoming events are listed right now."}</p>}
        {[...months].map(([m, evs]) => (
          <div key={m} style={{ marginBottom: 30 }}>
            <h2 className="stay-h2" style={{ marginBottom: 12 }}>{new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
            <div className="ev-list">{evs.map((e) => {
                const count = e.hotels.filter((hotel) => published.has(hotel.slug)).length;
                return (
                  <Link key={e.slug} href={`/stays/events/${e.slug}`} className="ev-line" style={{ ["--ev" as string]: segColor(e.segment) }}>
                    <span className="ev-when"><b>{fmtDay(e.date)}</b>{e.time && <small>{fmtTime(e.time)}</small>}</span>
                    <span className="ev-what"><b>{noCity(e.name, e.city)}</b><small className="muted">{noCity(e.venue, e.city)}, {e.city}{e.country && e.country !== "US" ? `, ${countryName(e.country)}` : e.state ? `, ${e.state}` : ""}</small></span>
                    <span className="ev-n">{count ? `${count} ${count === 1 ? "hotel" : "hotels"} nearby` : "Event details"} <span aria-hidden>→</span></span>
                  </Link>
                );
              })}</div>
          </div>
        ))}
      </section>
    </>
  );
}
