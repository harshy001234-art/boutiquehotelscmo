import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eventHubs, hotelsNear, reach } from "@/lib/eventHubs";
import { dist } from "@/lib/stays";
import { fmtDay } from "@/components/stays/EventStays";
import { EventList, Faq, HotelsByDistance, faqLd, serif } from "@/components/stays/HubParts";
import { jsonLdScript } from "@/lib/seo";

export const revalidate = 1800;
const find = async (slug: string) => (await eventHubs()).teams.find((t) => t.slug === slug) || null;

export async function generateMetadata({ params }: { params: Promise<{ team: string }> }): Promise<Metadata> {
  const t = await find((await params).team);
  if (!t) return { title: "Not found", robots: { index: false } };
  return {
    title: `Where to Stay for ${t.name} Home Games at ${t.venue}`,
    description: `${t.events.length} upcoming ${t.name} home games at ${t.venue}, ${t.city}, with independent hotels nearby, distances and direct booking.`.slice(0, 158),
    alternates: { canonical: `/stays/team/${t.slug}` },
  };
}

export default async function TeamPage({ params }: { params: Promise<{ team: string }> }) {
  const t = await find((await params).team);
  if (!t) notFound();
  const e0 = t.events[0];
  const near = await hotelsNear(e0.lat, e0.lng);
  const faq: [string, string][] = [
    [`When is the next ${t.name} home game?`, `${e0.name} on ${fmtDay(e0.date)} at ${t.venue}.`],
    ...(near[0] ? [[`Which hotel is closest to ${t.venue}?`, `${near[0].h.name}, ${dist(near[0].mi, e0.country)} away (${reach(near[0].mi)}).`] as [string, string]] : []),
    [`Where do ${t.name} play?`, `${t.venue} in ${t.city}.`],
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript([faqLd(faq)])} />
      <section className="container" style={{ padding: "34px 24px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
        <nav aria-label="Breadcrumb" className="muted" style={{ fontSize: 13 }}><Link href="/stays">Stays</Link> / <Link href="/stays/events">Events</Link> / <Link href={`/stays/near/${t.venueSlug}`}>{t.venue}</Link> / {t.name}</nav>
        <h1 style={{ ...serif, fontSize: "clamp(34px,4.8vw,58px)", lineHeight: 1.02 }}>Where to stay for {t.name} home games</h1>
        <p className="lead" style={{ maxWidth: 680 }}>{t.events.length} upcoming {t.league ? `${t.league} ` : ""}home games at {t.venue}, {t.city}.{near[0] ? ` The closest independent hotel is ${dist(near[0].mi, e0.country)} away.` : ""}</p>
      </section>
      <section className="container" style={{ padding: "0 24px 34px" }}>
        <h2 className="stay-h2" style={{ marginBottom: 14 }}>Home games</h2>
        <EventList events={t.events.slice(0, 40)} />
      </section>
      {near.length > 0 && <section className="container" style={{ padding: "0 24px 34px" }}>
        <h2 className="stay-h2" style={{ marginBottom: 14 }}>Hotels near {t.venue}</h2>
        <HotelsByDistance hotels={near} from={t.venue} track="team" />
      </section>}
      <section className="container" style={{ padding: "0 24px 60px", maxWidth: 860 }}><Faq items={faq} /></section>
    </>
  );
}
