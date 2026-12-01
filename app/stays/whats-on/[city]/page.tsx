import type { Metadata } from "next";
import { noCity } from "@/lib/stays";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eventHubs, hotelsNear, venueSlug } from "@/lib/eventHubs";
import { EventList, HotelsByDistance, serif } from "@/components/stays/HubParts";

export const revalidate = 1800;
const find = async (slug: string) => (await eventHubs()).cities.find((c) => c.slug === slug) || null;
const month = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

export async function generateMetadata({ params }: { params: Promise<{ city: string }> }): Promise<Metadata> {
  const c = await find((await params).city);
  if (!c) return { title: "Not found", robots: { index: false } };
  return {
    title: `What's On in ${c.name}: Concerts, Games and Shows, and Where to Stay`,
    description: `${c.events.length} upcoming concerts, games and shows in ${c.label}, with independent hotels nearby you can book direct.`.slice(0, 158),
    alternates: { canonical: `/stays/whats-on/${c.slug}` },
    robots: c.events.length >= 3 ? undefined : { index: false, follow: true },
  };
}

export default async function CityPage({ params }: { params: Promise<{ city: string }> }) {
  const c = await find((await params).city);
  if (!c) notFound();
  const groups: [string, string][] = [["Sports", "Games"], ["Music", "Concerts"], ["Arts & Theatre", "Theatre and shows"], ["Miscellaneous", "Other events"]];
  const e0 = c.events[0];
  const near = await hotelsNear(e0.lat, e0.lng, 25);
  const venues = [...new Map(c.events.map((e) => [e.venue, e])).values()].slice(0, 12);
  return (
    <>
      <section className="container" style={{ padding: "34px 24px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
        <nav aria-label="Breadcrumb" className="muted" style={{ fontSize: 13 }}><Link href="/stays">Stays</Link> / <Link href="/stays/events">Events</Link> / {c.name}</nav>
        <h1 style={{ ...serif, fontSize: "clamp(34px,4.8vw,58px)", lineHeight: 1.02 }}>What&apos;s on in {c.name}</h1>
        <p className="lead" style={{ maxWidth: 680 }}>{c.events.length} concerts, games and shows coming up in {c.label}, from {month(c.events[0].date)}. Pick an event to see the closest independent hotels.</p>
        <div className="chips">{venues.map((e) => <Link key={e.venue} href={`/stays/near/${venueSlug(e)}`} className="pill" style={{ background: "#f0ece2", textDecoration: "none" }}>Hotels near {noCity(e.venue, e.city)}</Link>)}</div>
      </section>
      {groups.map(([seg, title]) => { const ev = c.events.filter((e) => e.segment === seg); return ev.length ? (
        <section key={seg} className="container" style={{ padding: "0 24px 30px" }}>
          <h2 className="stay-h2" style={{ marginBottom: 14 }}>{title} in {c.name}</h2>
          <EventList events={ev.slice(0, 30)} />
        </section>) : null; })}
      {near.length > 0 && <section className="container" style={{ padding: "0 24px 60px" }}>
        <h2 className="stay-h2" style={{ marginBottom: 14 }}>Independent hotels in {c.name}</h2>
        <HotelsByDistance hotels={near} from={`${c.events[0].venue}`} track="city" />
      </section>}
    </>
  );
}
