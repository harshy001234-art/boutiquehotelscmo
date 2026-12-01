import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eventBySlug, upcomingEvents } from "@/lib/eventsServer";
import { publishedListings } from "@/lib/staysServer";
import { countryName, dist, distShort, money, photoUrl, placeName, stateName, stateSlug } from "@/lib/stays";
import { fmtDay, fmtTime, segColor } from "@/components/stays/EventStays";
import { jsonLdScript } from "@/lib/seo";
import { citySlug, eventHubs, homeTeam, venueSlug } from "@/lib/eventHubs";

export const revalidate = 1800;
const SITE = "https://boutiquehotelscmo.com";

/** "Ambassador Theatre - New York" → "Ambassador Theatre": the city is said once, elsewhere. */
const noCity = (t: string, city: string) => t.replace(new RegExp(`\\s+[-–—]\\s+${city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"), "").trim() || t;

/** A short, honest pitch for staying close, in the language of the kind of night it is. */
function pitch(segment: string, genre: string | undefined, venue: string, hotel: string) {
  const g = `${segment} ${genre || ""}`.toLowerCase();
  if (/sport|nba|nfl|nhl|mlb|soccer|football|hockey|baseball|basketball/.test(g)) return `Skip the post-game crush on the roads and trains. Stay at ${hotel}, watch every minute, and be back in your room while the crowds are still queuing to leave ${venue}.`;
  if (/theat|broadway|musical|opera|ballet|dance/.test(g)) return `Make a proper night of it: an early dinner, the show at ${venue}, then a short trip back to ${hotel} instead of a late journey home.`;
  if (/comedy/.test(g)) return `Laugh late, sleep close. ${hotel} is near ${venue}, so the night ends with a short trip back, not a long drive.`;
  if (/music|concert|rock|pop|jazz|festival|hip|country|electronic/.test(g)) return `Stay for the encore. With a room at ${hotel}, you won't have to leave ${venue} early to catch the last train home.`;
  return `Stay close to ${venue} at ${hotel}: arrive relaxed, enjoy the event, and be back in your room in minutes.`;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const e = await eventBySlug(slug);
  if (!e) return { title: "Event not found", robots: { index: false } };
  const past = e.at < Date.now() - 864e5;
  const day = fmtDay(e.date);
  const venue = noCity(e.venue, e.city), evName = noCity(e.name, e.city);
  return {
    title: `Hotels near ${venue}, ${e.city} for ${evName} (${day.replace(/^\w+, /, "")})`,
    description: `Independent hotels near ${venue}, ${e.city} for ${evName} on ${day}: how far each is from the venue, rates from the hotel and direct booking for the night of the show.`.slice(0, 158),
    alternates: { canonical: `/stays/events/${e.slug}` },
    robots: past ? { index: false, follow: true } : undefined,
    openGraph: { title: `Hotels near ${venue} for ${evName}`, description: `${venue}, ${e.city} · ${day}`, url: `/stays/events/${e.slug}` },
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
  const venue = noCity(e.venue, e.city), evName = noCity(e.name, e.city);
  const more = (await upcomingEvents()).filter((x) => x.slug !== e.slug && x.at > Date.now() && x.hotels.some((h) => hotels.some((y) => y.slug === h.slug))).slice(0, 6);
  const nearest = hotels[0];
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
    { q: `Can I book these hotels directly?`, a: `Yes. Each hotel's button takes you to its own booking page on your dates, so you book with the hotel itself and can contact the team directly with any questions.` },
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

      <header className={nearest.l.photos[0] ? "container ex-hero has-pic" : "container ex-hero"}>
        <div className="ex-date" aria-label={when}>
          <span>{checkIn.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</span>
          <b>{Number(e.date.slice(8, 10))}</b>
          <span>{checkIn.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}{e.time ? ` · ${fmtTime(e.time)}` : ""}</span>
        </div>
        <div className="ex-head">
          <span className="ex-tag">{e.genre && e.genre.toLowerCase() !== e.segment.toLowerCase() ? `${e.segment} · ${e.genre}` : e.segment}</span>
          <h1>Hotels near {venue} for {evName}</h1>
          {!past && <p className="ex-pitch">{pitch(e.segment, e.genre, venue, nearest.l.name)}</p>}
          <p className="ex-meta">{venue}{e.venueAddress ? `, ${e.venueAddress}` : ""}, {place} · {when}</p>
          {past ? <p className="notice">This event has passed. See what&apos;s coming up below.</p> : (
            <div className="ex-answer">
              <span>Closest stay</span>
              <p><b>{nearest.l.name}</b> is {dist(nearest.miles, e.country)} from {venue}, {howFar(nearest.miles)}. {hotels.length > 1 ? `${hotels.length} independent hotels are within ${dist(Math.ceil(Math.max(...hotels.map((h) => h.miles), 1)), e.country)}. ` : ""}Book the night of {nights} directly with the hotel.</p>
            </div>
          )}
          <div className="ex-ctas">
            {!past && <a className="ex-btn" href={`/go/${nearest.slug}?from=event&e=${e.slug}&in=${inISO}&out=${outISO}`} target="_blank" rel="noopener nofollow">Book {nearest.l.name} <span aria-hidden>→</span></a>}
            {e.ticketUrl && <a className="ex-btn ghost" href={e.ticketUrl} target="_blank" rel="noopener nofollow">{e.source === "espn" ? "Game details" : "Event tickets"} ↗</a>}
          </div>
        </div>
        {nearest.l.photos[0] && (
          <Link href={`/stays/hotel/${nearest.slug}`} className="ex-pic">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(nearest.slug, nearest.l.photos[0])} alt={nearest.l.photos[0].alt || nearest.l.name} fetchPriority="high" />
            <span><b>{nearest.l.name}</b>{distShort(nearest.miles, e.country)} from {venue}{nearest.l.priceFrom ? ` · from ${money(nearest.l.priceFrom)}` : ""}</span>
          </Link>
        )}
      </header>

      <section className="container ex-sec">
        <div className="ex-sec-h"><h2>Where to stay near {venue}</h2><span>Nearest first · distances in a straight line</span></div>
        <div className="ex-hotels">
          {hotels.map((h, i) => {
            const cover = h.l.photos[0];
            return (
              <article key={h.slug} className="ex-hotel">
                <Link href={`/stays/hotel/${h.slug}`} className="ex-img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {cover && <img src={photoUrl(h.slug, cover)} alt={cover.alt || h.l.name} loading={i ? "lazy" : "eager"} />}
                  {i === 0 && <span className="ex-badge">Closest</span>}
                </Link>
                <div className="ex-body">
                  <div className="ex-row"><Link href={`/stays/hotel/${h.slug}`} className="ex-name">{h.l.name}</Link>{h.l.priceFrom ? <span className="ex-from"><small>from</small> {money(h.l.priceFrom)}</span> : null}</div>
                  <span className="ex-dist"><b>{distShort(h.miles, e.country)}</b> to {venue} · {howFar(h.miles)}</span>
                  {h.l.tagline && <p>{h.l.tagline}</p>}
                  {(h.l.highlights || []).length > 0 && <ul className="ex-high">{(h.l.highlights || []).slice(0, 3).map((x) => <li key={x}>{x}</li>)}</ul>}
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

      {!past && <section className="container ex-sec ex-plan">
        <h2>Planning your night</h2>
        <div className="ex-cols">
          <div><h3>When</h3><p>{evName} is on {when} at {venue}{e.venueAddress ? `, ${e.venueAddress}` : ""}. Check the time on your ticket, as start times can change.</p></div>
          <div><h3>Which night to book</h3><p>Stay the night of {nights}. You can walk or ride back after the show and check out the next morning, instead of travelling home late.</p></div>
          <div><h3>Getting there</h3><p>{walkable.length ? `${walkable.length === hotels.length ? "Every hotel here is" : `${walkable.length} of these hotels are`} within walking distance, under ${dist(1.5, e.country)}.` : `The nearest hotel is ${howFar(nearest.miles)}.`} Leave extra time on event nights, when streets and transit near the venue are busier.</p></div>
        </div>
      </section>}

      <section className="container ex-sec ex-faq">
        <h2>Questions people ask</h2>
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
        <div><b>{nearest.l.name}</b><small>{distShort(nearest.miles, e.country)} from {venue}{nearest.l.priceFrom ? ` · from ${money(nearest.l.priceFrom)}` : ""}</small></div>
        <a href={`/go/${nearest.slug}?from=event&e=${e.slug}&in=${inISO}&out=${outISO}`} target="_blank" rel="noopener nofollow">Book now</a>
      </div>}

      {more.length > 0 && <section className="container ex-sec">
        <h2>More events near these hotels</h2>
        <div className="ex-more">{more.map((x) => (
          <Link key={x.slug} href={`/stays/events/${x.slug}`} className="ex-ev" style={{ ["--ev" as string]: segColor(x.segment) }}>
            <span>{fmtDay(x.date)}</span><b>{x.name}</b><small>{x.venue}</small>
          </Link>))}</div>
      </section>}
    </div>
  );
}
