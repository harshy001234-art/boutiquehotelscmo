import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { citySlug, eventHubs, homeTeam, hotelsNear, reach } from "@/lib/eventHubs";
import { dist, placeName } from "@/lib/stays";
import { fmtDay } from "@/components/stays/EventStays";
import { EventList, Faq, HotelsByDistance, faqLd } from "@/components/stays/HubParts";
import { jsonLdScript } from "@/lib/seo";

export const revalidate = 1800;
const SITE = "https://boutiquehotelscmo.com";
const find = async (slug: string) => {
  const hubs = await eventHubs();
  const venue = hubs.venues.find((item) => item.slug === slug);
  if (!venue) return null;
  const eventSlugs = new Set(venue.events.map((event) => event.slug));
  return { ...venue, teamPages: hubs.teams.filter((team) => team.events.some((event) => eventSlugs.has(event.slug))) };
};

export async function generateMetadata({ params }: { params: Promise<{ venue: string }> }): Promise<Metadata> {
  const v = await find((await params).venue);
  if (!v) return { title: "Venue not found", robots: { index: false } };
  const near = await hotelsNear(v.lat, v.lng);
  return {
    title: `Hotels Near ${v.name}, ${v.city}: Independent Stays, Book Direct`,
    description: (near.length
      ? `Compare independent hotels near ${v.name} in ${v.city}. Find distances, upcoming events and direct booking links where available.`
      : `See upcoming events at ${v.name} in ${v.city}, get venue directions and plan where to stay.`).slice(0, 158),
    alternates: { canonical: `/stays/near/${v.slug}` },
    robots: near.length || v.events.length >= 3 ? undefined : { index: false, follow: true },
  };
}

export default async function VenuePage({ params }: { params: Promise<{ venue: string }> }) {
  const v = await find((await params).venue);
  if (!v) notFound();
  const near = await hotelsNear(v.lat, v.lng);
  const teams = [...new Set(v.events.map(homeTeam).filter(Boolean))] as string[];
  const teamPages = v.teamPages;
  const next = v.events[0];
  const place = placeName({ town: v.city, state: v.state, country: v.country });
  const directions = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([v.name, v.address, place].filter(Boolean).join(", "))}`;
  const faq: [string, string][] = [
    ...(near[0] ? [[`What is the closest independent hotel to ${v.name}?`, `${near[0].h.name} is ${dist(near[0].mi, v.country)} from ${v.name}, ${reach(near[0].mi)}.${near[1] ? ` ${near[1].h.name} is ${dist(near[1].mi, v.country)} away.` : ""}`] as [string, string]] : []),
    ...near.slice(0, 3).map(({ h, mi }) => [`How far is ${h.name} from ${v.name}?`, `${dist(mi, v.country)} in a straight line, ${reach(mi)}.`] as [string, string]),
    [`What's on at ${v.name}?`, `${v.events.length} upcoming event${v.events.length === 1 ? "" : "s"}, starting with ${next.name} on ${fmtDay(next.date)}.${teams.length ? ` Home games for ${teams.slice(0, 3).join(", ")}.` : ""}`],
    [`When should I book a hotel near ${v.name}?`, "Check the hotel’s own rate and cancellation terms once you know your dates. Some hotels offer perks for booking direct."],
  ];
  const ld = [{ "@context": "https://schema.org", "@type": "ItemList", name: `Hotels near ${v.name}`, itemListElement: near.map(({ h }, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/stays/hotel/${h.slug}`, name: h.name })) },
    faqLd(faq), { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Stays", item: `${SITE}/stays` }, { "@type": "ListItem", position: 2, name: "Events", item: `${SITE}/stays/events` },
      { "@type": "ListItem", position: 3, name: `Hotels near ${v.name}`, item: `${SITE}/stays/near/${v.slug}` }] }];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />
      <section className="container region-heading">
        <Link href="/stays/events" className="travel-back region-back"><span aria-hidden>←</span> All events</Link>
        <h1 className="region-title">Hotels near {v.name}</h1>
        <p className="lead" style={{ maxWidth: 680 }}>{v.address ? `${v.address}, ` : ""}{place}. {near.length ? `${near.length} independent hotel${near.length === 1 ? "" : "s"} within ${dist(Math.ceil(near[near.length - 1].mi), v.country)}, the closest ${dist(near[0].mi, v.country)} away.` : ""} {v.events.length} upcoming event{v.events.length === 1 ? "" : "s"} here.</p>
        <nav className="travel-directory-links region-links" aria-label="Plan your trip">
          <a href={directions} target="_blank" rel="noopener">Venue directions <span aria-hidden>↗</span></a>
          <Link href={`/stays/whats-on/${citySlug(next)}`}>What&apos;s on in {v.city}</Link>
          {teamPages.map((t) => <Link key={t.slug} href={`/stays/team/${t.slug}`}>{t.name} home games</Link>)}
        </nav>
      </section>
      <section className="container event-guide-section">
        <h2 className="stay-h2">Closest hotels</h2>
        {near.length ? <HotelsByDistance hotels={near} from={v.name} track="venue" /> : <p className="region-guide-note">No hotels are listed near this venue yet. <Link href="/stays#hotels">Browse the hotel directory</Link>.</p>}
      </section>
      <section className="container" style={{ padding: "0 24px 34px" }}>
        <h2 className="stay-h2" style={{ marginBottom: 14 }}>Coming up at {v.name}</h2>
        <EventList events={v.events.slice(0, 40)} showVenue={false} />
      </section>
      <section className="container" style={{ padding: "0 24px 60px", maxWidth: 860 }}>
        <h2 className="stay-h2" style={{ marginBottom: 10 }}>Good to know</h2>
        <Faq items={faq} />
        <p className="muted" style={{ fontSize: 12.5, marginTop: 14 }}>Distances are straight-line. Walking and taxi times are rough guides.</p>
      </section>
    </>
  );
}
