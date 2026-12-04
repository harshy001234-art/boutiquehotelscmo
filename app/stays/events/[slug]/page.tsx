import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eventBySlug, upcomingEvents } from "@/lib/eventsServer";
import { publishedListings } from "@/lib/staysServer";
import { noCity, countryName, dist, distShort, money, photoUrl, placeName, stateName, stateSlug } from "@/lib/stays";
import { fmtDay, fmtTime, segColor } from "@/components/stays/EventStays";
import { jsonLdScript } from "@/lib/seo";
import { citySlug, eventHubs, homeTeam, venueSlug } from "@/lib/eventHubs";

export const revalidate = 1800;
const SITE = "https://boutiquehotelscmo.com";


export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const e = await eventBySlug(slug);
  if (!e) return { title: "Event not found", robots: { index: false } };
  const past = e.at < Date.now();
  const day = fmtDay(e.date);
  const venue = noCity(e.venue, e.city), evName = noCity(e.name, e.city);
  return {
    title: `Hotels near ${venue}, ${e.city} for ${evName} (${day.replace(/^\w+, /, "")})`,
    description: `${evName} on ${day} at ${venue}, ${e.city}. Find event details and nearby independent hotels when available.`.slice(0, 158),
    alternates: { canonical: `/stays/events/${e.slug}` },
    robots: past ? { index: false, follow: true } : undefined,
    openGraph: { title: `Hotels near ${venue} for ${evName}`, description: `${venue}, ${e.city} · ${day}`, url: `/stays/events/${e.slug}` },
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
  if (!hotels.length) {
    return (
      <section className="container stays-event-empty">
        <nav className="hx-crumbs" aria-label="Breadcrumb">
          <Link href="/stays">Stays</Link><span aria-hidden>/</span><Link href="/stays/events">Events</Link>
        </nav>
        <span className="st-kicker">{e.segment} · {day}{e.time ? `, ${fmtTime(e.time)}` : ""}</span>
        <h1>{evName}</h1>
        <p className="ex-meta">{[venue, e.city, e.state].filter(Boolean).join(", ")}</p>
        <div className="stays-empty-card">
          <h2>{past ? "This event has passed" : "No nearby hotels are listed for this event"}</h2>
          <p>{past ? "See what’s coming up in the events directory." : "Check the event organizer for venue and ticket information, or browse other upcoming events."}</p>
          <div className="ex-ctas">
            <Link href="/stays/events" className="btn btn-sm">{past ? "See upcoming events" : "Browse other events"}</Link>
            {e.ticketUrl && <a href={e.ticketUrl} className="btn btn-o btn-sm" target="_blank" rel="noopener nofollow">Official event listing ↗</a>}
          </div>
        </div>
      </section>
    );
  }
  const more = (await upcomingEvents()).filter((x) => x.slug !== e.slug && x.at > Date.now() && x.hotels.some((h) => hotels.some((y) => y.slug === h.slug))).slice(0, 6);
  const top = hotels[0]; // featured hotels lead, then nearest
  const nearest = [...hotels].sort((a, b) => a.miles - b.miles)[0];
  const anyFeatured = hotels.some((h) => h.featured);
  const team = homeTeam(e);
  const teamPage = team ? (await eventHubs().catch(() => ({ teams: [] as { slug: string; name: string }[] }))).teams.find((t) => t.name === team) : undefined;
  const checkIn = new Date(`${e.date}T12:00:00Z`), checkOut = new Date(checkIn.getTime() + 864e5);
  const nights = `${checkIn.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} – ${checkOut.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
  const c = segColor(e.segment);
  const shortN = (d: Date) => d.toISOString().slice(0, 10);
  const inISO = shortN(checkIn), outISO = shortN(checkOut);
  const walk = (mi: number) => Math.max(1, Math.round(mi * 25)); // straight line × 1.25 for streets, at 3 mph
  const ride = (mi: number) => Math.max(5, Math.round(mi * 3.2 + 5)); // city driving, rough
  const howFar = (mi: number) => (mi <= 1.5 ? `about ${walk(mi)} min on foot` : `about ${ride(mi)} min by taxi`);
  const place = `${e.city}${e.state ? `, ${e.state}` : e.country && e.country !== "US" ? `, ${countryName(e.country)}` : ""}`;
  const when = `${day}${e.time ? ` at ${fmtTime(e.time)}` : ""}`;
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
  }, { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Stays", item: `${SITE}/stays` },
    { "@type": "ListItem", position: 2, name: "Events", item: `${SITE}/stays/events` },
    { "@type": "ListItem", position: 3, name: evName, item: `${SITE}/stays/events/${e.slug}` },
  ] }, { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ...(!past ? [{ "@context": "https://schema.org", "@type": "Event", name: evName, startDate: e.time ? `${e.date}T${e.time}` : e.date, eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: { "@type": "Place", name: venue, address: { "@type": "PostalAddress", ...(e.venueAddress ? { streetAddress: e.venueAddress } : {}), addressLocality: e.city, ...(e.state ? { addressRegion: e.state } : {}), addressCountry: e.country || "US" } },
    ...(e.ticketUrl ? { offers: { "@type": "Offer", url: e.ticketUrl, availability: "https://schema.org/InStock" } } : {}) }] : [])];

  return (
    <div className="ex" style={{ ["--ev" as string]: c }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />
      <div className="container ex-top">
        <nav aria-label="Breadcrumb" className="hx-crumbs"><Link href="/stays">Stays</Link><span>/</span><Link href="/stays/events">Events</Link><span>/</span>{e.state && (!e.country || e.country === "US") && <><Link href={`/stays/${stateSlug(e.state)}`}>{stateName(e.state)}</Link><span>/</span></>}<span aria-current="page">{evName}</span></nav>
      </div>

      <header className={top.l.photos[0] ? "container ex-hero has-pic" : "container ex-hero"}>
        <div className="ex-head">
          <span className="ex-kick"><i style={{ background: c }} />{e.genre && e.genre.toLowerCase() !== e.segment.toLowerCase() ? e.genre : e.segment} · {fmtDay(e.date)}{e.time ? `, ${fmtTime(e.time)}` : ""}</span>
          <h1>{evName}</h1>
          <p className="ex-meta">{venue}{e.venueAddress ? `, ${e.venueAddress}` : ""}, {place}</p>
          {past ? <p className="notice">This event has passed. See what&apos;s coming up below.</p> : (
            <p className="ex-lead">{hotels.length === 1 ? "One independent hotel" : `${hotels.length} independent hotels`} near {venue}. The closest, <Link href={`/stays/hotel/${nearest.slug}`}>{nearest.l.name}</Link>, is {dist(nearest.miles, e.country)} away, {howFar(nearest.miles)}.</p>
          )}
          <div className="ex-ctas">
            {!past && <a className="ex-btn" href={`/go/${top.slug}?from=event&e=${e.slug}&in=${inISO}&out=${outISO}`} target="_blank" rel="noopener nofollow">Book {top.l.name}</a>}
            {e.ticketUrl && <a className="ex-btn ghost" href={e.ticketUrl} target="_blank" rel="noopener nofollow">{e.source === "espn" ? "Game details" : "Tickets"} ↗</a>}
          </div>
        </div>
        {top.l.photos[0] && (
          <Link href={`/stays/hotel/${top.slug}`} className="ex-pic">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(top.slug, top.l.photos[0])} alt={top.l.photos[0].alt || top.l.name} fetchPriority="high" />
            <span><b>{top.l.name}</b>{distShort(top.miles, e.country)} from {venue}{top.l.priceFrom ? ` · from ${money(top.l.priceFrom)}` : ""}</span>
          </Link>
        )}
      </header>

      <section className="container ex-sec">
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
          <Link href={`/stays/near/${venueSlug(e)}`}>All hotels near {venue}</Link>
          {teamPage && <Link href={`/stays/team/${teamPage.slug}`}>Where to stay for {teamPage.name} games</Link>}
          <Link href={`/stays/whats-on/${citySlug(e)}`}>What&apos;s on in {e.city}</Link>
        </div>
        <p className="ex-src">Distances are straight-line from each hotel to the venue; times are estimates. Event details from {e.source === "espn" ? "ESPN" : e.source === "seatgeek" ? "SeatGeek" : e.source === "ticketmaster" ? "Ticketmaster" : "public listings"}; check the official listing before you travel.</p>
      </section>

      {!past && <div className="hx-bar ex-bar">
        <div><b>{top.l.name}</b><small>{distShort(top.miles, e.country)} from {venue}{top.l.priceFrom ? ` · from ${money(top.l.priceFrom)}` : ""}</small></div>
        <a href={`/go/${top.slug}?from=event&e=${e.slug}&in=${inISO}&out=${outISO}`} target="_blank" rel="noopener nofollow">Book now</a>
      </div>}

      {more.length > 0 && <section className="container ex-sec">
        <h2>More events near these hotels</h2>
        <div className="ex-more">{more.map((x) => (
          <Link key={x.slug} href={`/stays/events/${x.slug}`} className="ex-ev" style={{ ["--ev" as string]: segColor(x.segment) }}>
            <span>{fmtDay(x.date)}</span><b>{noCity(x.name, x.city)}</b><small>{noCity(x.venue, x.city)}</small>
          </Link>))}</div>
      </section>}
    </div>
  );
}
