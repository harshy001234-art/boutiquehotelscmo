import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { citySlug, eventHubs, hotelsNear, reach, venueSlug } from "@/lib/eventHubs";
import { dist, placeName } from "@/lib/stays";
import { fmtDay } from "@/components/stays/EventStays";
import { EventList, Faq, HotelsByDistance, faqLd } from "@/components/stays/HubParts";
import { jsonLdScript } from "@/lib/seo";

export const revalidate = 1800;
const find = async (slug: string) => (await eventHubs()).teams.find((t) => t.slug === slug) || null;

export async function generateMetadata({ params }: { params: Promise<{ team: string }> }): Promise<Metadata> {
  const t = await find((await params).team);
  if (!t) return { title: "Not found", robots: { index: false } };
  return {
    title: `Where to Stay for ${t.name} Home Games at ${t.venue}`,
    description: `${t.events.length} upcoming ${t.name} home games at ${t.venue}, ${t.city}, with venue details and nearby hotel options when listed.`.slice(0, 158),
    alternates: { canonical: `/stays/team/${t.slug}` },
  };
}

export default async function TeamPage({ params }: { params: Promise<{ team: string }> }) {
  const t = await find((await params).team);
  if (!t) notFound();
  const e0 = t.events[0];
  const near = await hotelsNear(e0.lat, e0.lng);
  const place = placeName({ town: t.city, state: e0.state, country: e0.country });
  const venues = [...new Map(t.events.map((event) => [venueSlug(event), event.venue])).entries()];
  const faq: [string, string][] = [
    [`When is the next ${t.name} home game?`, `${e0.name} on ${fmtDay(e0.date)} at ${t.venue}.`],
    ...(near[0] ? [[`Which hotel is closest to ${t.venue}?`, `${near[0].h.name}, ${dist(near[0].mi, e0.country)} away (${reach(near[0].mi)}).`] as [string, string]] : []),
    [`Where do ${t.name} play?`, `${t.venue} in ${t.city}.`],
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript([faqLd(faq)])} />
      <section className="container region-heading">
        <Link href={`/stays/near/${t.venueSlug}`} className="travel-back region-back"><span aria-hidden>←</span> {t.venue}</Link>
        <h1 className="region-title">Where to stay for {t.name} home games</h1>
        <p className="lead" style={{ maxWidth: 680 }}>{t.events.length} upcoming {t.league ? `${t.league} ` : ""}home games at {t.venue}, {place}.{near[0] ? ` The closest independent hotel is ${dist(near[0].mi, e0.country)} away.` : ""}</p>
        <nav className="travel-directory-links region-links" aria-label="Explore venues and city events">
          {venues.map(([slug, name]) => <Link key={slug} href={`/stays/near/${slug}`}>Hotels near {name}</Link>)}
          <Link href={`/stays/whats-on/${citySlug(e0)}`}>What&apos;s on in {t.city}</Link>
        </nav>
      </section>
      <section className="container event-guide-section">
        <h2 className="stay-h2">Home games</h2>
        <p className="region-guide-note">Pick a game to see its exact venue, start time and nearby hotel options for that date.</p>
        <EventList events={t.events.slice(0, 40)} />
      </section>
      <section className="container event-guide-section">
        <h2 className="stay-h2">Hotels near {t.venue}</h2>
        {near.length ? <HotelsByDistance hotels={near} from={t.venue} track="team" /> : <p className="region-guide-note">No hotels are listed near this venue yet. <Link href="/stays#hotels">Browse the hotel directory</Link>.</p>}
      </section>
      <section className="container" style={{ padding: "0 24px 60px", maxWidth: 860 }}><Faq items={faq} /></section>
    </>
  );
}
