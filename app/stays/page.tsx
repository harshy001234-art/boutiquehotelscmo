import type { Metadata } from "next";
import Link from "next/link";
import { publishedListings } from "@/lib/staysServer";
import { upcomingEvents } from "@/lib/eventsServer";
import { COLLECTIONS, FOCUS_STATES, noCity, countryName, countrySlug, distShort, photoUrl, placeName, stateName, stateSlug } from "@/lib/stays";
import { Browse } from "@/components/stays/Browse";
import { StaysSearch, type StaySuggestion } from "@/components/stays/StaysSearch";
import { eventHubs } from "@/lib/eventHubs";
import { fmtDay, fmtTime, segColor } from "@/components/stays/EventStays";
import { jsonLdScript } from "@/lib/seo";
import { localizedAlternates } from "@/lib/locales";
import { LanguageLinks } from "@/components/LanguageLinks";

export const revalidate = 300;
const metadata: Metadata = {
  title: { absolute: "Independent Boutique Hotels, Booked Direct | boutiquehotelscmo" },
  description: "Find independent boutique hotels, inns and B&Bs by destination. Explore nearby events and book directly with the property.",
  alternates: localizedAlternates("/stays"),
  openGraph: { title: "Independent boutique hotels", description: "Explore boutique stays and book directly with the hotel.", url: "/stays" },
};

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ c?: string; q?: string }> }): Promise<Metadata> {
  const { c, q } = await searchParams;
  return c || q ? { ...metadata, alternates: { canonical: "/stays" }, robots: { index: false, follow: true } } : metadata;
}

export default async function StaysHome({ searchParams }: { searchParams: Promise<{ c?: string; q?: string }> }) {
  const [listings, events, hubs, params] = await Promise.all([publishedListings(), upcomingEvents(), eventHubs(), searchParams]);
  const c = typeof params.c === "string" ? params.c : "";
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const bySlug = new Map(listings.map((l) => [l.slug, l]));
  const soon = events.filter((e) => e.at > Date.now()).map((e) => ({ ...e, hotels: e.hotels.filter((h) => bySlug.has(h.slug)) })).filter((e) => e.hotels.length > 0);
  // One event per name, the soonest, so a long run doesn't fill the list.
  const seen = new Set<string>();
  const picks = soon.filter((e) => { const k = e.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6);
  const places = new Map<string, { label: string; href: string; n: number }>();
  for (const l of listings) {
    const us = !l.country || l.country === "US";
    const key = us ? `us-${l.state}` : l.country!;
    const cur = places.get(key) || { label: us ? stateName(l.state) : countryName(l.country), href: us ? `/stays/${stateSlug(l.state)}` : `/stays/in/${countrySlug(l.country!)}`, n: 0 };
    cur.n++; places.set(key, cur);
  }
  const destinations = [...places.values()].sort((a, b) => b.n - a.n);
  const popular: StaySuggestion[] = [
    ...destinations.map(({ label, href, n }) => ({ label, href, detail: `${n} ${n === 1 ? "hotel" : "hotels"} listed` })),
    ...listings.filter((hotel) => hotel.town).map((hotel) => ({
      label: placeName(hotel), href: `/stays?${new URLSearchParams({ q: hotel.town + " " + (hotel.state || countryName(hotel.country)) })}#hotels`, detail: "Hotels in this area",
    })),
    ...hubs.cities.map((city) => ({ label: city.label, href: `/stays/whats-on/${city.slug}`, detail: "Upcoming events" })),
    ...FOCUS_STATES.map((state) => ({ label: stateName(state), href: `/stays/${stateSlug(state)}`, detail: "Hotel directory", keywords: state })),
  ];
  const unique = new Map<string, StaySuggestion>();
  for (const item of popular) {
    if (!unique.has(item.href)) unique.set(item.href, item);
  }
  const suggestions: StaySuggestion[] = [
    ...unique.values(),
    ...listings.map((hotel) => ({
      label: hotel.name, detail: placeName(hotel), href: `/stays/hotel/${hotel.slug}`,
      keywords: [hotel.town, hotel.state, stateName(hotel.state), countryName(hotel.country), hotel.area].filter(Boolean).join(" "),
    })),
  ];
  const kinds = COLLECTIONS.filter((x) => listings.some((l) => l.collections.includes(x.id)));
  const featured = listings.find((hotel) => hotel.slug === "the-dewberry-charleston-charleston" && hotel.photos.length)
    ?? listings.find((hotel) => hotel.bookingUrl && hotel.photos.length)
    ?? listings.find((hotel) => hotel.photos.length);
  const cover = featured?.photos[0];
  const filtering = !!(c || q);
  const ld = { "@context": "https://schema.org", "@type": "CollectionPage", name: "Independent boutique hotels", url: "https://boutiquehotelscmo.com/stays",
    mainEntity: { "@type": "ItemList", itemListElement: listings.slice(0, 30).map((l, i) => ({ "@type": "ListItem", position: i + 1, url: `https://boutiquehotelscmo.com/stays/hotel/${l.slug}`, name: l.name })) } };

  return (
    <div className="shm">
      <div className="container stays-language-switch"><LanguageLinks path="/stays" /></div>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />

      <section className="container sh-hero" aria-labelledby="stays-title">
        <div className="sh-copy">
          <span className="sh-eyebrow">Independent hotels, inns & B&Bs</span>
          <h1 id="stays-title">Find a stay <em>worth the trip.</em></h1>
          <p>Explore boutique hotels and book directly with the property. Search by destination or hotel name.</p>
          <StaysSearch key={q} initialQuery={q} suggestions={suggestions} label="City, region or hotel name" />
          <div className="sh-guest-actions">
            <a href="#hotels">Browse hotels <span aria-hidden>↓</span></a>
            <Link href="/stays/events">Find nearby events <span aria-hidden>↗</span></Link>
          </div>
        </div>
        {featured && cover ? (
          <Link href={`/stays/hotel/${featured.slug}`} className="sh-pic">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(featured.slug, cover)} alt={cover.alt === featured.name ? "" : cover.alt || ""} fetchPriority="high" />
            <span className="sh-pic-info">
              <span><small>{placeName(featured)}</small><b>{featured.name}</b></span>
              <span className="sh-pic-arrow" aria-hidden>↗</span>
            </span>
          </Link>
        ) : (
          <div className="sh-explore">
            <h2>Explore a destination</h2>
            <ul>
              {suggestions.slice(0, 3).map((item) => (
                <li key={item.href}><Link href={item.href}><span><b>{item.label}</b><small>{item.detail}</small></span><span aria-hidden>↗</span></Link></li>
              ))}
            </ul>
            <Link href="/stays/events" className="sh-explore-all">See all upcoming events <span aria-hidden>→</span></Link>
          </div>
        )}
      </section>

      <section className="container sh-sec" id="hotels" aria-labelledby="stays-results-title">
        <div className="sh-sec-h">
          <div>
            <h2 id="stays-results-title">{filtering ? `Hotels${q ? ` matching “${q}”` : ""}` : "Browse boutique hotels"}</h2>
            {!filtering && <p>See where each hotel is, what it offers and how to book.</p>}
          </div>
          {filtering && <Link href="/stays#hotels" className="sh-more">Clear search</Link>}
        </div>
        {listings.length
          ? <Browse key={`${q}:${c}`} listings={listings} hideSearch initialQuery={q} initialCollection={c && kinds.some((x) => x.id === c) ? c : ""} />
          : <div className="stays-empty-card"><h3>No hotels are listed right now</h3><p>You can still browse upcoming events by venue or city.</p><Link href="/stays/events" className="btn btn-sm">Browse events</Link></div>}
      </section>

      {picks.length > 0 && !filtering && (
        <section className="container sh-sec" aria-labelledby="stays-events-title">
          <div className="sh-event-panel">
            <div className="sh-sec-h">
              <div><h2 id="stays-events-title">Plan a stay around an event</h2><p>Find a hotel near the venue before you make the trip.</p></div>
              <Link href="/stays/events" className="sh-more">See all events <span aria-hidden>→</span></Link>
            </div>
            <div className="sh-events">
              {picks.map((e) => {
                const nearby = e.hotels[0];
                const hotel = bySlug.get(nearby.slug)!;
                return (
                  <Link key={e.slug} href={`/stays/events/${e.slug}`} className="sh-ev" style={{ ["--ev" as string]: segColor(e.segment) }}>
                    <time className="sh-ev-d" dateTime={e.date} aria-label={fmtDay(e.date)}>
                      <b>{Number(e.date.slice(8, 10))}</b>{new Date(`${e.date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}
                    </time>
                    <span className="sh-ev-t">
                      {e.time && <small>{fmtTime(e.time)}</small>}
                      <b>{noCity(e.name, e.city)}</b>
                      <em>{[noCity(e.venue, e.city), e.city].filter(Boolean).join(" · ")}</em>
                      <em>{hotel.name} is {distShort(nearby.miles, e.country)} away</em>
                    </span>
                    <span className="sh-ev-go" aria-hidden>→</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {places.size > 0 && (
        <section className="container sh-sec" aria-labelledby="stays-destinations-title">
          <div className="sh-sec-h"><h2 id="stays-destinations-title">Browse by destination</h2></div>
          <div className="sh-places">{destinations.map((p) => (
            <Link key={p.href} href={p.href} className="sh-place">
              <span><b>{p.label}</b><small>{p.n} {p.n === 1 ? "hotel" : "hotels"}</small></span>
              <span aria-hidden>↗</span>
            </Link>
          ))}</div>
        </section>
      )}

    </div>
  );
}
