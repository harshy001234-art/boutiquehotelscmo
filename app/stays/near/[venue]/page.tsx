import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eventHubs, homeTeam, hotelsNear, reach } from "@/lib/eventHubs";
import { dist } from "@/lib/stays";
import { fmtDay } from "@/components/stays/EventStays";
import { EventList, Faq, HotelsByDistance, faqLd, serif } from "@/components/stays/HubParts";
import { jsonLdScript } from "@/lib/seo";

export const revalidate = 1800;
const SITE = "https://boutiquehotelscmo.com";
const find = async (slug: string) => { const h = await eventHubs(); const v = h.venues.find((x) => x.slug === slug); return v ? { ...v, teamPages: h.teams.filter((t) => t.venueSlug === slug) } : null; };

export async function generateMetadata({ params }: { params: Promise<{ venue: string }> }): Promise<Metadata> {
  const v = await find((await params).venue);
  if (!v) return { title: "Venue not found", robots: { index: false } };
  const near = await hotelsNear(v.lat, v.lng);
  return {
    title: `Hotels Near ${v.name}, ${v.city}: Independent Stays, Book Direct`,
    description: `${near.length} independent hotel${near.length === 1 ? "" : "s"} near ${v.name} in ${v.city}${near[0] ? `, the closest ${dist(near[0].mi, v.country)} away` : ""}. Distances, upcoming events and direct booking with no fees.`.slice(0, 158),
    alternates: { canonical: `/stays/near/${v.slug}` },
    robots: near.length ? undefined : { index: false, follow: true },
  };
}

export default async function VenuePage({ params }: { params: Promise<{ venue: string }> }) {
  const v = await find((await params).venue);
  if (!v) notFound();
  const near = await hotelsNear(v.lat, v.lng);
  const teams = [...new Set(v.events.map(homeTeam).filter(Boolean))] as string[];
  const teamPages = v.teamPages;
  const next = v.events[0];
  const faq: [string, string][] = [
    ...(near[0] ? [[`What is the closest independent hotel to ${v.name}?`, `${near[0].h.name} is ${dist(near[0].mi, v.country)} from ${v.name}, ${reach(near[0].mi)}.${near[1] ? ` ${near[1].h.name} is ${dist(near[1].mi, v.country)} away.` : ""}`] as [string, string]] : []),
    ...near.slice(0, 3).map(({ h, mi }) => [`How far is ${h.name} from ${v.name}?`, `${dist(mi, v.country)} in a straight line, ${reach(mi)}.`] as [string, string]),
    [`What's on at ${v.name}?`, `${v.events.length} upcoming event${v.events.length === 1 ? "" : "s"}, starting with ${next.name} on ${fmtDay(next.date)}.${teams.length ? ` Home games for ${teams.slice(0, 3).join(", ")}.` : ""}`],
    [`When should I book a hotel near ${v.name}?`, "As soon as you have tickets. Rooms close to big venues sell out first on event nights, and booking directly with the hotel avoids booking fees."],
  ];
  const ld = [{ "@context": "https://schema.org", "@type": "ItemList", name: `Hotels near ${v.name}`, itemListElement: near.map(({ h }, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/stays/hotel/${h.slug}`, name: h.name })) },
    faqLd(faq), { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Stays", item: `${SITE}/stays` }, { "@type": "ListItem", position: 2, name: "Events", item: `${SITE}/stays/events` },
      { "@type": "ListItem", position: 3, name: `Hotels near ${v.name}`, item: `${SITE}/stays/near/${v.slug}` }] }];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />
      <section className="container" style={{ padding: "34px 24px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
        <nav aria-label="Breadcrumb" className="muted" style={{ fontSize: 13 }}><Link href="/stays">Stays</Link> / <Link href="/stays/events">Events</Link> / {v.name}</nav>
        <h1 style={{ ...serif, fontSize: "clamp(34px,4.8vw,58px)", lineHeight: 1.02 }}>Hotels near {v.name}</h1>
        <p className="lead" style={{ maxWidth: 680 }}>{v.address ? `${v.address}, ` : ""}{v.city}. {near.length ? `${near.length} independent hotel${near.length === 1 ? "" : "s"} within ${dist(Math.ceil(near[near.length - 1].mi), v.country)}, the closest ${dist(near[0].mi, v.country)} away.` : ""} {v.events.length} upcoming event{v.events.length === 1 ? "" : "s"} here.</p>
        {teamPages.length > 0 && <div className="chips">{teamPages.map((t) => <Link key={t.slug} href={`/stays/team/${t.slug}`} className="pill" style={{ background: "#f0ece2", textDecoration: "none" }}>{t.name} home games</Link>)}</div>}
      </section>
      {near.length > 0 && <section className="container" style={{ padding: "0 24px 34px" }}>
        <h2 className="stay-h2" style={{ marginBottom: 14 }}>Closest hotels</h2>
        <HotelsByDistance hotels={near} from={v.name} track="venue" />
      </section>}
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
