import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { publishedListings } from "@/lib/staysServer";
import { upcomingEvents } from "@/lib/eventsServer";
import { countryName, stateName, noCity } from "@/lib/stays";
import { fmtDay, fmtTime } from "@/components/stays/EventStays";
import { eventHubs } from "@/lib/eventHubs";
import { eventSearchText, normalizeEventQuery } from "@/lib/eventSearch";
import { StaysSearch } from "@/components/stays/StaysSearch";
import { localizedAlternates } from "@/lib/locales";
import { LanguageLinks } from "@/components/LanguageLinks";

export const revalidate = 1800;

type Params = { s?: string; q?: string; category?: string; stay?: string; page?: string };
const path = "/stays/events";
const pageSize = 24;
const region = (event: { state?: string; country?: string }) => !event.country || event.country === "US"
  ? event.state || "" : `c-${event.country}`;
const regionName = (value: string) => value.startsWith("c-") ? countryName(value.slice(2)) : stateName(value);
const read = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 100) : "";
const pageNumber = (value: unknown) => /^\d{1,5}$/.test(read(value)) ? Math.max(1, Number(value)) : 1;

export async function generateMetadata({ searchParams }: { searchParams: Promise<Params> }): Promise<Metadata> {
  const params = await searchParams;
  const filtered = Boolean(read(params.s) || read(params.q) || read(params.category) || params.stay === "bookable");
  const page = pageNumber(params.page);
  return {
    title: `Upcoming Concerts, Sports and Shows${!filtered && page > 1 ? ` (Page ${page})` : ""}`,
    description: "Find upcoming concerts, games and theatre. Check event dates and venues, and discover nearby independent hotels where available.",
    alternates: filtered ? { canonical: path } : localizedAlternates(path, "en", page),
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function EventsHub({ searchParams }: { searchParams: Promise<Params> }) {
  const [params, events, listings, hubs] = await Promise.all([searchParams, upcomingEvents(), publishedListings(), eventHubs()]);
  const now = Date.now();
  const all = events.filter((event) => event.at > now);
  const regions = [...new Set(all.map(region))].filter(Boolean).sort((a, b) => regionName(a).localeCompare(regionName(b)));
  const categories = [...new Set(all.map((event) => event.segment))].filter(Boolean).sort();
  const q = read(params.q), s = read(params.s), category = read(params.category);
  const onlyBookable = params.stay === "bookable";
  const published = new Set(listings.map((listing) => listing.slug));
  const bookingSlugs = new Set(listings.filter((listing) => listing.bookingUrl).map((listing) => listing.slug));
  const hasBooking = (event: typeof all[number]) => event.hotels.some((hotel) => bookingSlugs.has(hotel.slug));
  const canFilterByBooking = onlyBookable || all.some(hasBooking);
  const terms = normalizeEventQuery(q).split(" ").filter(Boolean);
  const list = all.filter((event) => {
    if ((s && region(event) !== s) || (category && event.segment !== category)) return false;
    const searchable = terms.length ? eventSearchText(event) : "";
    return (!onlyBookable || hasBooking(event)) && terms.every((term) => searchable.includes(term));
  });
  const highlighted = list.find(hasBooking) ?? list[0];
  const pages = Math.max(1, Math.ceil(list.length / pageSize));
  const current = Math.min(pages, pageNumber(params.page));
  const visible = list.slice((current - 1) * pageSize, current * pageSize);
  const cities = [...hubs.cities].sort((a, b) => b.events.length - a.events.length).slice(0, 8);
  const venues = [...hubs.venues].sort((a, b) => b.events.length - a.events.length).slice(0, 8);
  const href = (number: number, bookable = onlyBookable) => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (s) query.set("s", s);
    if (category) query.set("category", category);
    if (bookable) query.set("stay", "bookable");
    if (number > 1) query.set("page", String(number));
    return `${path}${query.size ? `?${query}` : ""}#event-results`;
  };
  if (pageNumber(params.page) > pages) redirect(href(pages));

  return (
    <div className="travel-page events-hub">
      <section className="container" aria-labelledby="events-hub-title">
        <div className="events-masthead">
          <div className="events-intro">
            <span className="events-kicker">Event calendar</span>
            <h1 id="events-hub-title">Find your next night out.</h1>
            <p>Find a concert, game or show, then explore boutique hotels near the venue.</p>
            <Link href="/stays" className="events-hotel-link">Explore boutique hotels <span aria-hidden>↗</span></Link>
          </div>
          <div className="travel-event-search">
            <StaysSearch key={`${q}:${s}:${category}:${onlyBookable}`} initialQuery={q} action="/stays/events#event-results"
              label="Event, city or venue" button="Find events" title="Explore these cities" lookupUrl="/api/event-suggestions"
              suggestions={cities.slice(0, 5).map((city) => ({ label: city.name, detail: city.label, href: `/stays/whats-on/${city.slug}` }))}>
              <div className="travel-event-selects">
                <label>
                  <span>Region</span>
                  <select name="s" defaultValue={s}>
                    <option value="">All regions</option>
                    {s && !regions.includes(s) && <option value={s}>{regionName(s)}</option>}
                    {regions.map((item) => <option key={item} value={item}>{regionName(item)}</option>)}
                  </select>
                </label>
                <label>
                  <span>Category</span>
                  <select name="category" defaultValue={category}>
                    <option value="">All categories</option>
                    {categories.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
              </div>
              {onlyBookable && <input type="hidden" name="stay" value="bookable" />}
            </StaysSearch>
          </div>
          {highlighted && (
            <Link href={`${path}/${highlighted.slug}`} className="events-feature">
              <div className="events-feature-top">
                <span>Coming up</span>
                <span className="events-feature-arrow" aria-hidden>↗</span>
              </div>
              <time dateTime={highlighted.date}>
                {fmtDay(highlighted.date)}{highlighted.time ? ` · ${fmtTime(highlighted.time)}` : ""}
              </time>
              <strong>{noCity(highlighted.name, highlighted.city)}</strong>
              <span className="events-feature-place">{[noCity(highlighted.venue, highlighted.city), highlighted.city].filter(Boolean).join(" · ")}</span>
            </Link>
          )}
        </div>
      </section>
      <div className="container stays-language-switch"><LanguageLinks path="/stays/events" page={q || s || category || onlyBookable ? 1 : current} /></div>
      <section className="container travel-results" id="event-results" aria-labelledby="travel-results-title">
        <div className="travel-section-head">
          <div><h2 id="travel-results-title">{q ? `Events matching “${q}”` : "Upcoming events"}</h2>
            <p>{list.length ? `Showing ${(current - 1) * pageSize + 1}–${Math.min(current * pageSize, list.length)} of ${list.length}` : "No matching events"}</p></div>
          <div className="event-result-actions">
            {canFilterByBooking && <Link className="btn btn-o btn-sm" href={href(1, !onlyBookable)}>{onlyBookable ? "Show all events" : "Nearby hotels with booking links"}</Link>}
            {(q || s || category || onlyBookable) && <Link href={`${path}#event-results`}>Clear filters</Link>}
          </div>
        </div>
        {visible.length ? <div className="travel-event-grid">{visible.map((event) => {
          const count = event.hotels.filter((hotel) => published.has(hotel.slug)).length;
          return <Link key={event.slug} className="travel-event-card" href={`${path}/${event.slug}`}>
            <div className="events-card-meta">
              {event.segment && <span>{event.segment}</span>}
              <time dateTime={event.date}>{fmtDay(event.date)}{event.time ? ` · ${fmtTime(event.time)}` : ""}</time>
            </div>
            <h3>{noCity(event.name, event.city)}</h3>
            <p>{[noCity(event.venue, event.city), event.city].filter(Boolean).join(" · ")}</p>
            <span>{hasBooking(event) ? "See nearby stays" : count ? `${count} ${count === 1 ? "hotel" : "hotels"} nearby` : "Event details"} <span className="events-card-arrow" aria-hidden>→</span></span>
          </Link>;
        })}</div> : <div className="stays-empty-card"><p>{onlyBookable ? "No events match these filters with a nearby hotel booking link. Show all events to keep exploring." : all.length ? "Try a different city, region or category." : "There are no upcoming events listed right now."}</p>
          <Link href={all.length ? path : "/stays"} className="btn btn-sm">{all.length ? "See all events" : "Explore boutique hotels"}</Link>
        </div>}
        {pages > 1 && <nav className="travel-pagination" aria-label="Event result pages">
          {current > 1 && <Link href={href(current - 1)} rel="prev">← Previous</Link>}
          <span>Page {current} of {pages}</span>
          {current < pages && <Link href={href(current + 1)} rel="next">Next →</Link>}
        </nav>}
      </section>
      {(cities.length > 0 || venues.length > 0) && <section className="container travel-directory">
        {cities.length > 0 && <div><h2>Browse by city</h2><div className="travel-directory-links">{cities.map((city) => <Link key={city.slug} href={`/stays/whats-on/${city.slug}`}>{city.label} <span aria-hidden>↗</span></Link>)}</div></div>}
        {venues.length > 0 && <div><h2>Browse by venue</h2><div className="travel-directory-links">{venues.map((venue) => <Link key={venue.slug} href={`/stays/near/${venue.slug}`}>{venue.name} <span aria-hidden>↗</span></Link>)}</div></div>}
      </section>}
    </div>
  );
}
