import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eventBySlug, upcomingEvents } from "@/lib/eventsServer";
import { publishedListings } from "@/lib/staysServer";
import { noCity, countryName, dist, distShort, money, photoUrl } from "@/lib/stays";
import { fmtDay, fmtTime } from "@/components/stays/EventStays";
import { SITE, jsonLdScript } from "@/lib/seo";
import { citySlug, eventHubs, homeTeam, venueSlug } from "@/lib/eventHubs";

export const revalidate = 1800;


export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const e = await eventBySlug(slug);
  if (!e) return { title: "Event not found", robots: { index: false } };
  const past = e.at < Date.now();
  const day = fmtDay(e.date);
  const venue = noCity(e.venue, e.city), evName = noCity(e.name, e.city);
  return {
    title: `${evName} at ${venue} | ${day.replace(/^\w+, /, "")}`,
    description: `${evName} on ${day} at ${venue}, ${e.city}. Find event details and nearby independent hotels when available.`.slice(0, 158),
    alternates: { canonical: `/stays/events/${e.slug}` },
    robots: past ? { index: false, follow: true } : undefined,
    openGraph: { title: `${evName} at ${venue}`, description: `${venue}, ${e.city} · ${day}`, url: `/stays/events/${e.slug}` },
  };
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [event, published] = await Promise.all([eventBySlug(slug), publishedListings()]);
  if (!event) notFound();
  const e = event;
  const listings = new Map(published.map((l) => [l.slug, l]));
  const hotels = e.hotels.flatMap((hotel) => {
    const listing = listings.get(hotel.slug);
    return listing ? [{ ...hotel, l: listing }] : [];
  });
  const past = e.at < Date.now();
  const day = fmtDay(e.date);
  const venue = noCity(e.venue, e.city), evName = noCity(e.name, e.city);
  const location = [e.city, e.country && e.country !== "US" ? countryName(e.country) : e.state].filter(Boolean).join(", ");
  const eventUrl = `${SITE}/stays/events/${e.slug}`;
  const sourceUrl = /^https?:\/\//i.test(e.ticketUrl || "") ? e.ticketUrl : "";
  const upcoming = (await upcomingEvents()).filter((item) => item.slug !== e.slug && item.at > Date.now());
  const cityEvents = upcoming.filter((item) => citySlug(item) === citySlug(e));
  const nearbySlugs = new Set(hotels.map((hotel) => hotel.slug));
  const more = upcoming.filter((item) => item.hotels.some((hotel) => nearbySlugs.has(hotel.slug))).slice(0, 4);
  const related = (more.length ? more : cityEvents).slice(0, 4);
  const startDate = e.time && Number.isFinite(e.at) ? new Date(e.at).toISOString() : e.date;
  const eventSchema = !past && e.venueAddress && e.city && Number.isFinite(e.at) ? {
    "@context": "https://schema.org", "@type": "Event", name: evName, url: eventUrl, startDate,
    location: { "@type": "Place", name: venue, address: {
      "@type": "PostalAddress", streetAddress: e.venueAddress, addressLocality: e.city,
      ...(e.state ? { addressRegion: e.state } : {}), addressCountry: e.country || "US",
    } },
  } : null;
  const date = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${e.date}T12:00:00Z`));
  const venueAddress = [e.venueAddress, location].filter(Boolean).join(", ");
  const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([venue, venueAddress].filter(Boolean).join(", "))}`;
  const detailHero = (
    <div className="container">
      <Link href="/stays/events" className="travel-back"><span aria-hidden>←</span> All events</Link>
      <header className="travel-hero travel-detail-hero">
        <div>
          <span className="travel-kicker">{past ? "Past event" : e.segment}</span>
          <h1>{evName}</h1>
          {past && <p>This event has passed.</p>}
          <div className="travel-hero-actions">
            {!past && sourceUrl && <a className="btn btn-sm travel-light-btn" href={sourceUrl} target="_blank" rel="noopener">Official event listing <span aria-hidden>↗</span></a>}
            {hotels.length > 0 && <a className="travel-hero-link" href="#nearby-hotels">See nearby hotels <span aria-hidden>↓</span></a>}
            {past && <Link className="travel-hero-link" href="/stays/events">See upcoming events <span aria-hidden>→</span></Link>}
          </div>
        </div>
        <dl className="travel-event-facts">
          <div><dt>Date and time</dt><dd><time dateTime={startDate}>{date}</time>{e.time && <small>{fmtTime(e.time)} local time</small>}</dd></div>
          <div><dt>Venue</dt><dd>{venue}<small>{venueAddress}</small><a href={mapHref} target="_blank" rel="noopener">Directions <span aria-hidden>↗</span></a></dd></div>
        </dl>
      </header>
    </div>
  );
  const relatedEvents = related.length > 0 && (
    <section className="container travel-results" aria-labelledby="more-events-title">
      <div className="travel-section-head"><h2 id="more-events-title">{more.length ? "More events near these hotels" : `More events in ${e.city}`}</h2></div>
      <div className="travel-event-grid">{related.map((item) => (
        <Link key={item.slug} href={`/stays/events/${item.slug}`} className="travel-event-card">
          <time dateTime={item.date}>{fmtDay(item.date)}</time><h3>{noCity(item.name, item.city)}</h3>
          <p>{noCity(item.venue, item.city)}</p><span>Event details <span aria-hidden>→</span></span>
        </Link>
      ))}</div>
    </section>
  );
  if (!hotels.length) {
    return (
      <div className="travel-page">
        {eventSchema && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(eventSchema)} />}
        {detailHero}
        <section className="container travel-results" aria-labelledby="event-stay-title">
          <div className="stays-empty-card travel-stay-panel">
            <div><h2 id="event-stay-title">Where to stay near {venue}</h2>
              <p>There are no independent hotels listed for this venue yet. Browse the hotel directory to look for another area.</p></div>
            <Link href="/stays#hotels" className="btn btn-sm">Explore hotels <span aria-hidden>→</span></Link>
          </div>
        </section>
        {relatedEvents}
      </div>
    );
  }
  const top = hotels[0]; // featured hotels lead, then nearest
  const nearest = [...hotels].sort((a, b) => a.miles - b.miles)[0];
  const anyFeatured = hotels.some((h) => h.featured);
  const team = homeTeam(e);
  const teamPage = team ? (await eventHubs().catch(() => ({ teams: [] as { slug: string; name: string }[] }))).teams.find((t) => t.name === team) : undefined;
  const checkIn = new Date(`${e.date}T12:00:00Z`), checkOut = new Date(checkIn.getTime() + 864e5);
  const nights = `${checkIn.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} – ${checkOut.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
  const shortN = (d: Date) => d.toISOString().slice(0, 10);
  const inISO = shortN(checkIn), outISO = shortN(checkOut);
  const walk = (mi: number) => Math.max(1, Math.round(mi * 25)); // straight line × 1.25 for streets, at 3 mph
  const ride = (mi: number) => Math.max(5, Math.round(mi * 3.2 + 5)); // city driving, rough
  const howFar = (mi: number) => (mi <= 1.5 ? `about ${walk(mi)} min on foot` : `about ${ride(mi)} min by taxi`);
  const cheapest = hotels.filter((h) => h.l.priceFrom).sort((a, b) => (a.l.priceFrom || 0) - (b.l.priceFrom || 0))[0];
  const walkable = hotels.filter((h) => h.miles <= 1.5);
  const faqs = [
    { q: `What is the closest hotel to ${venue}?`, a: `${nearest.l.name} is the closest independent hotel we list, ${dist(nearest.miles, e.country)} from ${venue} in a straight line (${howFar(nearest.miles)}).` },
    ...(walkable.length ? [{ q: `Which hotels are within walking distance of ${venue}?`, a: `${walkable.map((h) => `${h.l.name} (${dist(h.miles, e.country)})`).join(", ")}. Walking times are estimates; allow extra time on the night of a big event.` }] : []),
    ...(cheapest ? [{ q: `How much is a hotel near ${venue}?`, a: `Rooms at ${cheapest.l.name} start from ${money(cheapest.l.priceFrom!)} a night. Rates for ${day} depend on availability, so check your exact dates with the hotel.` }] : []),
    { q: `Which night should I book for ${evName}?`, a: `For an evening event on ${day}, book the night of ${nights}, checking out the next morning, so you don't have to travel home after the show.` },
  ];
  const ld = [{
    "@context": "https://schema.org", "@type": "ItemList", name: `Hotels near ${venue} for ${evName}`,
    itemListElement: hotels.map((h, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "Hotel", name: h.l.name, url: `${SITE}/stays/hotel/${h.slug}`,
      address: { "@type": "PostalAddress", addressLocality: h.l.town, ...(h.l.state ? { addressRegion: h.l.state } : {}), addressCountry: h.l.country || "US" }, ...(h.l.priceFrom ? { priceRange: `From ${money(h.l.priceFrom)}` } : {}) } })),
  }, ...(eventSchema ? [eventSchema] : [])];

  return (
    <div className="ex travel-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />
      {detailHero}

      <section className="container ex-sec" id="nearby-hotels">
        <div className="ex-sec-h"><h2>Hotels near {venue}</h2><span>{anyFeatured ? "Featured first, then nearest" : "Nearest first"}</span></div>
        <div className="ex-hotels">
          {hotels.map((h, i) => {
            const cover = h.l.photos[0];
            return (
              <article key={h.slug} className="ex-hotel">
                <Link href={`/stays/hotel/${h.slug}`} className="ex-img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {cover && <img src={photoUrl(h.slug, cover)} alt={cover.alt || h.l.name} loading={i ? "lazy" : "eager"} />}
                  {h.featured ? <span className="ex-badge">Featured</span> : h.slug === nearest.slug ? <span className="ex-badge">Closest</span> : null}
                </Link>
                <div className="ex-body">
                  <div className="ex-row"><Link href={`/stays/hotel/${h.slug}`} className="ex-name">{h.l.name}</Link>{h.l.priceFrom ? <span className="ex-from"><small>from</small> {money(h.l.priceFrom)}</span> : null}</div>
                  <span className="ex-dist">{distShort(h.miles, e.country)} · {howFar(h.miles)}</span>
                  {h.l.tagline && <p>{h.l.tagline}</p>}
                  {(h.l.highlights || []).length > 0 && <ul className="ex-high">{(h.l.highlights || []).slice(0, 2).map((x) => <li key={x}>{x}</li>)}</ul>}
                  <div className="ex-acts">
                    {!past && <a className="ex-btn sm" href={`/go/${h.slug}?from=event&e=${e.slug}&in=${inISO}&out=${outISO}`} target="_blank" rel="noopener nofollow">Book now</a>}
                    <Link className="ex-link" href={`/stays/hotel/${h.slug}`}>View hotel</Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="container ex-sec ex-faq">
        <h2>Good to know</h2>
        {faqs.map((f) => <details key={f.q} className="stay-faq"><summary>{f.q}</summary><p>{f.a}</p></details>)}
      </section>

      <section className="container ex-sec">
        <div className="ex-links">
          {cityEvents.some((item) => venueSlug(item) === venueSlug(e)) && <Link href={`/stays/near/${venueSlug(e)}`}>Explore {venue}</Link>}
          {teamPage && <Link href={`/stays/team/${teamPage.slug}`}>Where to stay for {teamPage.name} games</Link>}
          {cityEvents.length > 0 && <Link href={`/stays/whats-on/${citySlug(e)}`}>What&apos;s on in {e.city}</Link>}
        </div>
        <p className="ex-src">Distances are measured in a straight line. Confirm route and travel time before you go.</p>
      </section>

      {!past && <div className="hx-bar ex-bar">
        <div><b>{top.l.name}</b><small>{distShort(top.miles, e.country)} from {venue}{top.l.priceFrom ? ` · from ${money(top.l.priceFrom)}` : ""}</small></div>
        <a href={`/go/${top.slug}?from=event&e=${e.slug}&in=${inISO}&out=${outISO}`} target="_blank" rel="noopener nofollow">Book now</a>
      </div>}

      {relatedEvents}
    </div>
  );
}
