import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eventBySlug, upcomingEvents } from "@/lib/eventsServer";
import { publishedListings } from "@/lib/staysServer";
import { countryName, money, photoUrl, placeName, stateName, stateSlug } from "@/lib/stays";
import { fmtDay, fmtTime, segColor } from "@/components/stays/EventStays";
import { jsonLdScript } from "@/lib/seo";
import { citySlug, eventHubs, homeTeam, venueSlug } from "@/lib/eventHubs";

export const revalidate = 1800;
const SITE = "https://boutiquehotelscmo.com";
const serif = { fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 400 } as const;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const e = await eventBySlug(slug);
  if (!e) return { title: "Event not found", robots: { index: false } };
  const past = e.at < Date.now() - 864e5;
  const day = fmtDay(e.date);
  return {
    title: `Where to Stay for ${e.name} at ${e.venue} (${day})`,
    description: `Boutique hotels near ${e.venue}, ${e.city} for ${e.name} on ${day}: distance to the venue, rates and direct booking with no booking fees.`.slice(0, 158),
    alternates: { canonical: `/stays/events/${e.slug}` },
    robots: past ? { index: false, follow: true } : undefined,
    openGraph: { title: `Where to stay for ${e.name}`, description: `${e.venue}, ${e.city} · ${day}`, url: `/stays/events/${e.slug}` },
  };
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const e = await eventBySlug(slug);
  if (!e) notFound();
  const listings = new Map((await publishedListings()).map((l) => [l.slug, l]));
  const hotels = e.hotels.map((h) => ({ ...h, l: listings.get(h.slug)! })).filter((h) => h.l);
  if (!hotels.length) notFound(); // no published hotel near it any more
  const past = e.at < Date.now() - 864e5;
  const day = fmtDay(e.date);
  const more = (await upcomingEvents()).filter((x) => x.slug !== e.slug && x.at > Date.now() && x.hotels.some((h) => hotels.some((y) => y.slug === h.slug))).slice(0, 6);
  const nearest = hotels[0];
  const team = homeTeam(e);
  const teamPage = team ? (await eventHubs().catch(() => ({ teams: [] as { slug: string; name: string }[] }))).teams.find((t) => t.name === team) : undefined;
  const checkIn = new Date(`${e.date}T12:00:00Z`), checkOut = new Date(checkIn.getTime() + 864e5);
  const nights = `${checkIn.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} – ${checkOut.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
  const c = segColor(e.segment);
  const ld = [{
    "@context": "https://schema.org", "@type": "ItemList", name: `Hotels near ${e.venue} for ${e.name}`,
    itemListElement: hotels.map((h, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "Hotel", name: h.l.name, url: `${SITE}/stays/hotel/${h.slug}`,
      address: { "@type": "PostalAddress", addressLocality: h.l.town, ...(h.l.state ? { addressRegion: h.l.state } : {}), addressCountry: h.l.country || "US" }, ...(h.l.priceFrom ? { priceRange: `From ${money(h.l.priceFrom)}` } : {}) } })),
  }, { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Stays", item: `${SITE}/stays` },
    { "@type": "ListItem", position: 2, name: "Events", item: `${SITE}/stays/events` },
    { "@type": "ListItem", position: 3, name: e.name, item: `${SITE}/stays/events/${e.slug}` },
  ] }];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />
      <div className="container" style={{ padding: "26px 24px 0" }}>
        <nav aria-label="Breadcrumb" className="muted" style={{ fontSize: 13 }}><Link href="/stays">Stays</Link> / <Link href="/stays/events">Events</Link> / {e.state && (!e.country || e.country === "US") && <><Link href={`/stays/${stateSlug(e.state)}`}>{stateName(e.state)}</Link> / </>}{e.name}</nav>
      </div>

      <section className="container ev-hero" style={{ ["--ev" as string]: c }}>
        <div className="ev-ticket">
          <span className="ev-month">{checkIn.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</span>
          <span className="ev-day">{Number(e.date.slice(8, 10))}</span>
          <span className="ev-wd">{checkIn.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
          <span className="ev-tag">{e.genre && e.genre.toLowerCase() !== e.segment.toLowerCase() ? `${e.segment} · ${e.genre}` : e.segment}</span>
          <h1 style={{ ...serif, fontSize: "clamp(30px,4.4vw,52px)", lineHeight: 1.04, letterSpacing: "-0.015em" }}>Where to stay for {e.name}</h1>
          <p className="muted" style={{ fontSize: 17 }}>{e.venue}{e.venueAddress ? `, ${e.venueAddress}` : ""}, {e.city}{e.state ? `, ${e.state}` : e.country && e.country !== "US" ? `, ${countryName(e.country)}` : ""} · {day}{e.time ? ` at ${fmtTime(e.time)}` : ""}</p>
          {past ? <p className="notice">This event has passed. See what&apos;s coming up below.</p>
            : <p style={{ fontSize: 16, lineHeight: 1.55, maxWidth: 620 }}>
                {hotels.length} independent {hotels.length === 1 ? "hotel" : "hotels"} within {Math.ceil(Math.max(...hotels.map((h) => h.miles), 1))} miles of {e.venue}{nearest ? <>, the closest <b>{nearest.miles < 1 ? "under a mile" : `${nearest.miles} miles`}</b> away</> : ""}. Rooms near big events go early: book the night of {nights} directly with the hotel, with no booking fees.
              </p>}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {nearest && !past && <a className="btn" href={`/go/${nearest.slug}?from=event&e=${e.slug}`} rel="nofollow">Check rooms at {nearest.l.name}</a>}
            {e.ticketUrl && <a className="btn btn-o" href={e.ticketUrl} target="_blank" rel="noopener nofollow">{e.source === "espn" ? "Game details ↗" : "Event tickets ↗"}</a>}
          </div>
        </div>
      </section>

      <section className="container" style={{ padding: "8px 24px 40px" }}>
        <h2 className="stay-h2" style={{ marginBottom: 16 }}>Hotels near {e.venue}</h2>
        <div className="ev-hotels">
          {hotels.map((h, i) => {
            const cover = h.l.photos[0];
            return (
              <article key={h.slug} className="ev-hotel">
                <Link href={`/stays/hotel/${h.slug}`} className="ev-img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {cover && <img src={photoUrl(h.slug, cover)} alt={cover.alt || h.l.name} loading={i ? "lazy" : "eager"} />}
                  <span className="ev-dist">{h.miles < 1 ? "< 1 mi" : `${h.miles} mi`} to venue</span>
                </Link>
                <div className="ev-body">
                  <Link href={`/stays/hotel/${h.slug}`} style={{ color: "inherit", textDecoration: "none" }}><b style={{ fontSize: 18, fontWeight: 600 }}>{h.l.name}</b></Link>
                  <span className="muted" style={{ fontSize: 14 }}>{placeName(h.l)}{h.l.priceFrom ? ` · from ${money(h.l.priceFrom)}/night` : ""}</span>
                  {h.l.tagline && <span style={{ fontSize: 14.5, lineHeight: 1.45 }}>{h.l.tagline}</span>}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: "auto", paddingTop: 6 }}>
                    {!past && <a className="btn btn-sm" href={`/go/${h.slug}?from=event&e=${e.slug}`} rel="nofollow">Book direct</a>}
                    <Link className="btn btn-o btn-sm" href={`/stays/hotel/${h.slug}#enquire`}>Ask the hotel</Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <p className="muted" style={{ fontSize: 12.5, marginTop: 16 }}>Distances are straight-line from the hotel to the venue. Event details from {e.source === "espn" ? "ESPN" : e.source === "seatgeek" ? "SeatGeek" : e.source === "ticketmaster" ? "Ticketmaster" : "public listings"}; check the official listing before you travel.</p>
      </section>

      <section className="container" style={{ padding: "0 24px 30px" }}>
        <div className="chips">
          <Link href={`/stays/near/${venueSlug(e)}`} className="pill" style={{ background: "#f0ece2", textDecoration: "none" }}>All hotels near {e.venue}</Link>
          {teamPage && <Link href={`/stays/team/${teamPage.slug}`} className="pill" style={{ background: "#f0ece2", textDecoration: "none" }}>Where to stay for {teamPage.name} games</Link>}
          <Link href={`/stays/whats-on/${citySlug(e)}`} className="pill" style={{ background: "#f0ece2", textDecoration: "none" }}>What&apos;s on in {e.city}</Link>
        </div>
      </section>
      {more.length > 0 && <section className="container" style={{ padding: "0 24px 60px" }}>
        <h2 className="stay-h2" style={{ marginBottom: 14 }}>More events near these hotels</h2>
        <div className="ev-more">{more.map((x) => (
          <Link key={x.slug} href={`/stays/events/${x.slug}`} className="ev-chip" style={{ ["--ev" as string]: segColor(x.segment) }}>
            <span>{fmtDay(x.date)}</span><b>{x.name}</b><small className="muted">{x.venue}</small>
          </Link>))}</div>
      </section>}
    </>
  );
}
