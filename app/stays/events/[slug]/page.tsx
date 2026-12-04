import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eventBySlug, upcomingEvents } from "@/lib/eventsServer";
import { publishedListings } from "@/lib/staysServer";
import { noCity, countryName, dist, distShort, photoUrl } from "@/lib/stays";
import { fmtDay, fmtTime } from "@/components/stays/EventStays";
import { DirectBookingBenefits } from "@/components/stays/HubParts";
import { SITE, jsonLdScript } from "@/lib/seo";
import { citySlug, eventHubs, homeTeam, venueSlug } from "@/lib/eventHubs";

export const revalidate = 1800;


export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [e, published] = await Promise.all([eventBySlug(slug), publishedListings()]);
  if (!e) return { title: "Event not found", robots: { index: false } };
  const past = e.at < Date.now();
  const day = fmtDay(e.date);
  const venue = noCity(e.venue, e.city), evName = noCity(e.name, e.city);
  const matched = new Set(e.hotels.map((hotel) => hotel.slug));
  const hasBooking = !past && published.some((listing) => listing.bookingUrl && matched.has(listing.slug));
  return {
    title: hasBooking ? `Hotels for ${evName} in ${e.city}` : `${evName} at ${venue} | ${day.replace(/^\w+, /, "")}`,
    description: (hasBooking
      ? `Compare independent hotels near ${venue} for ${evName} on ${day}. Check rates and availability directly with each hotel.`
      : `${evName} on ${day} at ${venue}, ${e.city}. Find the venue, directions and the official event listing.`).slice(0, 158),
    alternates: { canonical: `/stays/events/${e.slug}` },
    robots: past ? { index: false, follow: true } : undefined,
    openGraph: { title: `${evName} at ${venue}`, description: `${venue}, ${e.city} · ${day}`, url: `/stays/events/${e.slug}` },
  };
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [event, published, allEvents] = await Promise.all([eventBySlug(slug), publishedListings(), upcomingEvents()]);
  if (!event) notFound();
  if (event.slug !== slug) redirect(`/stays/events/${event.slug}`);
  const e = event;
  const listings = new Map(published.map((l) => [l.slug, l]));
  const hotels = e.hotels.flatMap((hotel) => {
    const listing = listings.get(hotel.slug);
    return listing ? [{ ...hotel, l: listing }] : [];
  }).sort((a, b) => Number(!!b.l.bookingUrl) - Number(!!a.l.bookingUrl) || Number(!!b.featured) - Number(!!a.featured) || a.miles - b.miles);
  const past = e.at < Date.now();
  const bookable = past ? [] : hotels.filter((hotel) => hotel.l.bookingUrl);
  const primaryHotel = bookable[0];
  const country = e.country || "US";
  const cityHotels = published.some((hotel) =>
    hotel.town.toLowerCase() === e.city.toLowerCase() &&
    (hotel.country || "US") === country &&
    (country !== "US" || !e.state || hotel.state === e.state),
  );
  const browseHotelsHref = cityHotels ? `/stays?${new URLSearchParams({ q: [e.city, e.state].filter(Boolean).join(" ") })}#hotels` : "/stays#hotels";
  const day = fmtDay(e.date);
  const venue = noCity(e.venue, e.city), evName = noCity(e.name, e.city);
  const location = [e.city, e.country && e.country !== "US" ? countryName(e.country) : e.state].filter(Boolean).join(", ");
  const eventUrl = `${SITE}/stays/events/${e.slug}`;
  const sourceUrl = /^https?:\/\//i.test(e.ticketUrl || "") ? e.ticketUrl : "";
  const upcoming = allEvents.filter((item) => item.slug !== e.slug && item.at > Date.now());
  const cityEvents = upcoming.filter((item) => citySlug(item) === citySlug(e));
  const nearbySlugs = new Set(hotels.map((hotel) => hotel.slug));
  const more = upcoming.filter((item) => item.hotels.some((hotel) => nearbySlugs.has(hotel.slug))).slice(0, 4);
  const related = (more.length ? more : cityEvents).slice(0, 4);
  const currentInDirectory = !past && allEvents.some((item) => item.slug === e.slug);
  const cityPageHref = cityEvents.length || currentInDirectory ? `/stays/whats-on/${citySlug(e)}` : "";
  const venuePageHref = currentInDirectory || cityEvents.some((item) => venueSlug(item) === venueSlug(e)) ? `/stays/near/${venueSlug(e)}` : "";
  const home = homeTeam(e);
  const teamPage = home ? (await eventHubs()).teams.find((team) => team.name === home &&
    team.events.some((item) => venueSlug(item) === venueSlug(e) && citySlug(item) === citySlug(e)),
  ) : undefined;
  const placeLinks = <>
    {venuePageHref && <Link href={venuePageHref}>Hotels near {venue}</Link>}
    {teamPage && <Link href={`/stays/team/${teamPage.slug}`}>Where to stay for {teamPage.name} games</Link>}
    {cityPageHref && <Link href={cityPageHref}>What&apos;s on in {e.city}</Link>}
  </>;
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
  const checkIn = new Date(`${e.date}T12:00:00Z`);
  const checkOut = new Date(checkIn.getTime() + 864e5);
  const nights = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).formatRange(checkIn, checkOut);
  const bookingHref = (hotelSlug: string) => `/go/${hotelSlug}?${new URLSearchParams({
    from: "event", e: e.slug, in: e.date, out: checkOut.toISOString().slice(0, 10),
  })}`;
  const detailHero = (
    <div className="container">
      <Link href="/stays/events" className="travel-back"><span aria-hidden>←</span> All events</Link>
      <header className="travel-hero travel-detail-hero travel-booking-hero">
        <div>
          <span className="travel-kicker">{past ? "Past event" : e.segment}</span>
          <h1>{evName}</h1>
          {past && <p>This event has passed.</p>}
          <div className="travel-hero-actions">
            {past ? (
              <Link className="btn btn-sm travel-light-btn" href="/stays/events">See upcoming events <span aria-hidden>→</span></Link>
            ) : hotels.length ? (
              <a className="btn btn-sm travel-light-btn" href="#nearby-hotels">{primaryHotel ? "Compare hotels for these dates" : "See nearby hotels"} <span aria-hidden>↓</span></a>
            ) : (
              <Link className="btn btn-sm travel-light-btn" href={browseHotelsHref}>{cityHotels ? `Browse hotels in ${e.city}` : "Browse boutique hotels"} <span aria-hidden>→</span></Link>
            )}
            {!past && sourceUrl && <a className="travel-hero-link" href={sourceUrl} target="_blank" rel="noopener">Official event listing <span aria-hidden>↗</span></a>}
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
              <p>We don’t have a hotel listed near this venue yet. Use the venue directions to plan your trip, or keep looking in the hotel directory.</p></div>
            <Link href={browseHotelsHref} className="btn btn-sm">{cityHotels ? `Hotels in ${e.city}` : "Explore hotels"} <span aria-hidden>→</span></Link>
          </div>
          {(venuePageHref || cityPageHref || teamPage) && <nav className="travel-directory-links" aria-label="Explore the area">{placeLinks}</nav>}
        </section>
        {relatedEvents}
      </div>
    );
  }
  const nearest = [...hotels].sort((a, b) => a.miles - b.miles)[0];
  const walk = (mi: number) => Math.max(1, Math.round(mi * 25)); // straight line × 1.25 for streets, at 3 mph
  const ride = (mi: number) => Math.max(5, Math.round(mi * 3.2 + 5)); // city driving, rough
  const howFar = (mi: number) => (mi <= 1.5 ? `about ${walk(mi)} min on foot` : `about ${ride(mi)} min by taxi`);
  const walkable = hotels.filter((h) => h.miles <= 1.5);
  const faqs = [
    { q: `What is the closest hotel to ${venue}?`, a: `${nearest.l.name} is the closest independent hotel we list, ${dist(nearest.miles, e.country)} from ${venue} in a straight line (${howFar(nearest.miles)}).` },
    ...(walkable.length ? [{ q: `Which hotels are within walking distance of ${venue}?`, a: `${walkable.map((h) => `${h.l.name} (${dist(h.miles, e.country)})`).join(", ")}. Walking times are estimates; allow extra time on the night of a big event.` }] : []),
    ...(!past ? [{ q: `Which night should I book for ${evName}?`, a: `The suggested stay is ${nights}. If you need to arrive the day before, adjust your dates with the hotel.` }] : []),
  ];
  const ld = [{
    "@context": "https://schema.org", "@type": "ItemList", name: `Hotels near ${venue} for ${evName}`,
    itemListElement: hotels.map((h, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "Hotel", name: h.l.name, url: `${SITE}/stays/hotel/${h.slug}`,
      address: { "@type": "PostalAddress", addressLocality: h.l.town, ...(h.l.state ? { addressRegion: h.l.state } : {}), addressCountry: h.l.country || "US" } } })),
  }, ...(eventSchema ? [eventSchema] : [])];

  return (
    <div className="ex travel-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />
      {detailHero}

      <section className="container ex-sec" id="nearby-hotels" aria-labelledby="nearby-hotels-title">
        <div className="ex-sec-h"><h2 id="nearby-hotels-title">Hotels near {venue}</h2></div>
        {primaryHotel ? (
          <div className="event-stay-dates"><span><b>{nights}</b> · suggested stay</span><p>Check live rates and availability on the hotel’s booking site. Confirm your dates there.</p></div>
        ) : !past && <p className="ex-src">These hotels are nearby. Open a hotel’s page for its details.</p>}
        {primaryHotel && <DirectBookingBenefits />}
        <div className="ex-hotels">
          {hotels.map((h, i) => {
            const cover = h.l.photos[0];
            return (
              <article key={h.slug} className="ex-hotel">
                <Link href={`/stays/hotel/${h.slug}`} className="ex-img" aria-label={`View ${h.l.name}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {cover && <img src={photoUrl(h.slug, cover)} alt={cover.alt || h.l.name} loading={i ? "lazy" : "eager"} />}
                  {h.featured ? <span className="ex-badge">Featured</span> : h.slug === nearest.slug ? <span className="ex-badge">Closest</span> : null}
                </Link>
                <div className="ex-body">
                  <h3 className="ex-row"><Link href={`/stays/hotel/${h.slug}`} className="ex-name">{h.l.name}</Link></h3>
                  <span className="ex-dist">{distShort(h.miles, e.country)} · {howFar(h.miles)}</span>
                  {h.l.tagline && <p>{h.l.tagline}</p>}
                  {(h.l.highlights || []).length > 0 && <ul className="ex-high">{(h.l.highlights || []).slice(0, 2).map((x) => <li key={x}>{x}</li>)}</ul>}
                  <div className="ex-acts">
                    {!past && h.l.bookingUrl && <a className="ex-btn sm" href={bookingHref(h.slug)} target="_blank" rel="noopener nofollow" aria-label={`Check rooms at ${h.l.name} for ${nights} (opens in a new tab)`}>Check rooms <span aria-hidden>↗</span></a>}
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
          {placeLinks}
        </div>
        <p className="ex-src">Distances are measured in a straight line. Confirm route and travel time before you go.</p>
      </section>

      {primaryHotel && <div className="hx-bar ex-bar">
        <div><b>{nights}</b><small>{bookable.length === 1 ? primaryHotel.l.name : `${bookable.length} nearby hotels with booking links`}</small></div>
        <a href="#nearby-hotels">See hotels</a>
      </div>}

      {relatedEvents}
    </div>
  );
}
