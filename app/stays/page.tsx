import type { Metadata } from "next";
import Link from "next/link";
import { publishedListings } from "@/lib/staysServer";
import { upcomingEvents } from "@/lib/eventsServer";
import { COLLECTIONS, FOCUS_STATES, noCity, countryName, countrySlug, money, photoUrl, placeName, stateName, stateSlug } from "@/lib/stays";
import { Browse } from "@/components/stays/Browse";
import { StaysSearch, type StaySuggestion } from "@/components/stays/StaysSearch";
import { eventHubs } from "@/lib/eventHubs";
import { fmtDay, fmtTime, segColor } from "@/components/stays/EventStays";
import { jsonLdScript } from "@/lib/seo";

export const revalidate = 300;
const metadata: Metadata = {
  title: { absolute: "Independent Boutique Hotels, Booked Direct | boutiquehotelscmo" },
  description: "Hand-picked independent hotels, described by the people who run them. See what's on nearby and book on the hotel's own website, with no middleman.",
  alternates: { canonical: "/stays" },
  openGraph: { title: "Independent hotels, booked direct", description: "Hand-picked boutique hotels, described by the people who run them.", url: "/stays" },
};

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ c?: string; q?: string }> }): Promise<Metadata> {
  const { c, q } = await searchParams;
  return c || q ? { ...metadata, robots: { index: false, follow: true } } : metadata;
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
  const covers = listings.filter((l) => l.photos[0]).slice(0, 3);
  const filtering = !!(c || q);
  const ld = { "@context": "https://schema.org", "@type": "CollectionPage", name: "Independent boutique hotels", url: "https://boutiquehotelscmo.com/stays",
    mainEntity: { "@type": "ItemList", itemListElement: listings.slice(0, 30).map((l, i) => ({ "@type": "ListItem", position: i + 1, url: `https://boutiquehotelscmo.com/stays/hotel/${l.slug}`, name: l.name })) } };

  return (
    <div className="shm">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />

      <section className={`container sh-hero${covers.length ? "" : " sh-hero-editorial"}`}>
        <div className="sh-copy">
          <span className="sh-kick">Independent hotel directory</span>
          <h1>Find your next boutique stay</h1>
          <p>Search independent hotels by city, region or name. When you find the right stay, book directly with the property.</p>
          <StaysSearch key={q} initialQuery={q} suggestions={suggestions} />
          <div className="sh-guest-actions"><a href="#hotels">Browse hotels <span aria-hidden>↓</span></a><Link href="/stays/events">Find events <span aria-hidden>↗</span></Link></div>
          <div className="sh-proof">
            {listings.length > 0 && <span><b>{listings.length}</b> {listings.length === 1 ? "hotel" : "hotels"}</span>}
            {soon.length > 0 && <span><b>{soon.length}</b> upcoming events nearby</span>}
            <span><b>0</b> fees added by us</span>
          </div>
        </div>
        {covers.length > 0 ? (
          <div className={`sh-pics n${covers.length}`}>
            {covers.map((l, i) => (
              <Link key={l.slug} href={`/stays/hotel/${l.slug}`} className="sh-pic">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(l.slug, l.photos[0])} alt={l.photos[0].alt || l.name} {...(i === 0 ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} />
                <span><b>{l.name}</b>{placeName(l)}{l.priceFrom ? ` · from ${money(l.priceFrom)}` : ""}</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="sh-explore">
            <span className="sh-kick light">Plan your trip</span>
            <h2>Start with a destination</h2>
            <ul>
              {suggestions.slice(0, 3).map((item) => (
                <li key={item.href}><Link href={item.href}><span><b>{item.label}</b><small>{item.detail}</small></span><span aria-hidden>↗</span></Link></li>
              ))}
            </ul>
            <Link href="/stays/events" className="sh-explore-all">See all upcoming events <span aria-hidden>→</span></Link>
          </div>
        )}
      </section>

      {picks.length > 0 && !filtering && (
        <section className="container sh-sec">
          <div className="sh-sec-h"><div><span className="sh-kick">Going to something?</span><h2>Stay close to the night out</h2></div><Link href="/stays/events" className="sh-more">All events →</Link></div>
          <div className="sh-events">
            {picks.map((e) => {
              const h = bySlug.get(e.hotels[0].slug)!;
              return (
                <Link key={e.slug} href={`/stays/events/${e.slug}`} className="sh-ev" style={{ ["--ev" as string]: segColor(e.segment) }}>
                  <span className="sh-ev-d"><b>{Number(e.date.slice(8, 10))}</b>{new Date(`${e.date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</span>
                  <span className="sh-ev-t">
                    <small>{fmtDay(e.date)}{e.time ? ` · ${fmtTime(e.time)}` : ""}</small>
                    <b>{noCity(e.name, e.city)}</b>
                    <em>{noCity(e.venue, e.city)} · stay at {h.name}, {e.hotels[0].miles} mi</em>
                  </span>
                  <span className="sh-ev-go" aria-hidden>→</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="container sh-sec" id="hotels">
        <div className="sh-sec-h"><div><span className="sh-kick">{filtering ? "Your search" : "The hotels"}</span><h2>{filtering ? `Results${q ? ` for “${q}”` : ""}` : "Where to stay"}</h2></div>{filtering && <Link href="/stays#hotels" className="sh-more">Clear search</Link>}</div>
        {listings.length
          ? <Browse key={`${q}:${c}`} listings={listings} hideSearch initialQuery={q} initialCollection={c && kinds.some((x) => x.id === c) ? c : ""} />
          : <div className="stays-empty-card"><h3>No hotels are listed right now</h3><p>You can still browse upcoming events by venue or city.</p><Link href="/stays/events" className="btn btn-sm">Browse events</Link></div>}
      </section>

      {places.size > 0 && (
        <section className="container sh-sec">
          <div className="sh-sec-h"><div><span className="sh-kick">Destinations</span><h2>Where our hotels are</h2></div></div>
          <div className="sh-places">{destinations.map((p) => (
            <Link key={p.href} href={p.href} className="sh-place"><b>{p.label}</b><span>{p.n} {p.n === 1 ? "hotel" : "hotels"}</span></Link>
          ))}</div>
        </section>
      )}

      <section className="container sh-sec">
        <div className="sh-how">
          {[["1", "Pick a place", "Every page is written by the hotel: the rooms, the street, the people. No stock photos of somewhere else."],
            ["2", "Book on their website", "Book now takes you to the hotel's own booking page, so your reservation and payment go to them."],
            ["3", "Talk to real people", "Ask about late check-in, a quiet room or the dog. Your question lands with the hotel team, who reply by email."]].map(([n, t, d]) => (
            <div key={n}><span>{n}</span><b>{t}</b><p>{d}</p></div>
          ))}
        </div>
      </section>

      <section className="container sh-sec">
        <div className="sh-host">
          <div>
            <span className="sh-kick light">For hotel owners</span>
            <h2>Get your hotel on this page.</h2>
            <p>Your page is free, for good. Hotels that join from here also get 30 days of every feature: an inbox that finds unanswered enquiries, proposals guests accept online, and emails to past guests.</p>
          </div>
          <div className="sh-host-cta">
            <Link href="/signup?from=stays" className="sh-host-btn">List your hotel free <span aria-hidden>→</span></Link>
            <span>30 days of everything · no card needed</span>
          </div>
        </div>
      </section>
    </div>
  );
}
