import type { Metadata } from "next";
import Link from "next/link";
import { upcomingEvents } from "@/lib/eventsServer";
import { countryName, stateName } from "@/lib/stays";
import { fmtDay, fmtTime, segColor } from "@/components/stays/EventStays";

export const revalidate = 1800;
export const metadata: Metadata = {
  title: "Upcoming Concerts, Games and Shows: Where to Stay Nearby",
  description: "Concerts, games, shows and festivals coming up across the US, each with independent boutique hotels nearby that you can book direct.",
  alternates: { canonical: "/stays/events" },
};
const serif = { fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 400 } as const;

export default async function EventsHub({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const all = (await upcomingEvents().catch(() => [])).filter((e) => e.at > Date.now());
  const reg = (e: { state?: string; country?: string }) => (!e.country || e.country === "US" ? e.state || "" : `c-${e.country}`);
  const regLabel = (r: string) => (r.startsWith("c-") ? countryName(r.slice(2)) : stateName(r));
  const states = [...new Set(all.map(reg))].filter(Boolean).sort((a, b) => regLabel(a).localeCompare(regLabel(b)));
  const list = s ? all.filter((e) => reg(e) === s) : all;
  const months = new Map<string, typeof list>();
  for (const e of list.slice(0, 300)) { const k = e.date.slice(0, 7); months.set(k, [...(months.get(k) || []), e]); }
  return (
    <>
      <section className="container" style={{ padding: "48px 24px 18px", display: "flex", flexDirection: "column", gap: 14 }}>
        <span className="st-kicker">Event Radar</span>
        <h1 style={{ ...serif, fontSize: "clamp(36px,5vw,62px)", lineHeight: 1.02 }}>Going to a show?<br />Stay somewhere <em style={{ color: "#2a8a7f" }}>better</em>.</h1>
        <p className="lead" style={{ maxWidth: 600 }}>Concerts, games and festivals coming up, each with small independent hotels close by. Book on the hotel&apos;s own site, with no booking fees.</p>
        {states.length > 1 && <nav className="chips" aria-label="Filter by state">
          <Link href="/stays/events" className="pill" style={{ background: !s ? "var(--ink)" : "#f0ece2", color: !s ? "#fff" : "inherit", textDecoration: "none" }}>All</Link>
          {states.map((st) => <Link key={st} href={`/stays/events?s=${st}`} className="pill" style={{ background: s === st ? "var(--ink)" : "#f0ece2", color: s === st ? "#fff" : "inherit", textDecoration: "none" }}>{regLabel(st)}</Link>)}
        </nav>}
      </section>
      <section className="container" style={{ padding: "8px 24px 70px" }}>
        {!list.length && <p className="muted">New events appear here every day. Check back soon.</p>}
        {[...months].map(([m, evs]) => (
          <div key={m} style={{ marginBottom: 30 }}>
            <h2 className="stay-h2" style={{ marginBottom: 12 }}>{new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
            <div className="ev-list">{evs.map((e) => (
              <Link key={e.slug} href={`/stays/events/${e.slug}`} className="ev-line" style={{ ["--ev" as string]: segColor(e.segment) }}>
                <span className="ev-when"><b>{fmtDay(e.date)}</b>{e.time && <small>{fmtTime(e.time)}</small>}</span>
                <span className="ev-what"><b>{e.name}</b><small className="muted">{e.venue}, {e.city}{e.country && e.country !== "US" ? `, ${countryName(e.country)}` : e.state ? `, ${e.state}` : ""}</small></span>
                <span className="ev-n">{e.hotels.length} {e.hotels.length === 1 ? "hotel" : "hotels"} nearby →</span>
              </Link>))}</div>
          </div>
        ))}
      </section>
    </>
  );
}
