import type { Metadata } from "next";
import Link from "next/link";
import { publishedListings } from "@/lib/staysServer";
import { upcomingEvents } from "@/lib/eventsServer";
import { COLLECTIONS, noCity, countryName, countrySlug, money, photoUrl, placeName, stateName, stateSlug } from "@/lib/stays";
import { Browse } from "@/components/stays/Browse";
import { fmtDay, fmtTime, segColor } from "@/components/stays/EventStays";
import { jsonLdScript } from "@/lib/seo";

export const revalidate = 300;
export const metadata: Metadata = {
  title: { absolute: "Independent Boutique Hotels, Booked Direct | boutiquehotelscmo" },
  description: "Hand-picked independent hotels, described by the people who run them. See what's on nearby and book on the hotel's own website, with no middleman.",
  alternates: { canonical: "/stays" },
  openGraph: { title: "Independent hotels, booked direct", description: "Hand-picked boutique hotels, described by the people who run them.", url: "/stays" },
};

export default async function StaysHome({ searchParams }: { searchParams: Promise<{ c?: string; q?: string }> }) {
  const [listings, events] = await Promise.all([publishedListings(), upcomingEvents()]);
  const { c, q } = await searchParams;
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
  const kinds = COLLECTIONS.filter((x) => listings.some((l) => l.collections.includes(x.id)));
  const covers = listings.filter((l) => l.photos[0]).slice(0, 3);
  const filtering = !!(c || q);
  const ld = { "@context": "https://schema.org", "@type": "CollectionPage", name: "Independent boutique hotels", url: "https://boutiquehotelscmo.com/stays",
    mainEntity: { "@type": "ItemList", itemListElement: listings.slice(0, 30).map((l, i) => ({ "@type": "ListItem", position: i + 1, url: `https://boutiquehotelscmo.com/stays/hotel/${l.slug}`, name: l.name })) } };

  return (
    <div className="shm">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />

      <section className="container sh-hero">
        <div className="sh-copy">
          <span className="sh-kick">Independent hotels · Booked direct</span>
          <h1>Find an independent boutique hotel</h1>
          <p>Hand-picked boutique hotels, described by the people who run them. Find one near the show, the game or the weekend you have in mind, then book on the hotel&apos;s own website.</p>
          <form action="/stays#hotels" method="get" className="sh-search" role="search">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input name="q" defaultValue={q || ""} placeholder="City, state or hotel name" aria-label="Where are you going" />
            <button type="submit">Search</button>
          </form>
          <div className="sh-proof">
            {listings.length > 0 && <span><b>{listings.length}</b> {listings.length === 1 ? "hotel" : "hotels"}</span>}
            {soon.length > 0 && <span><b>{soon.length}</b> upcoming events nearby</span>}
            <span><b>0</b> fees added by us</span>
          </div>
        </div>
        {covers.length > 0 && (
          <div className={`sh-pics n${covers.length}`}>
            {covers.map((l, i) => (
              <Link key={l.slug} href={`/stays/hotel/${l.slug}`} className="sh-pic">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(l.slug, l.photos[0])} alt={l.photos[0].alt || l.name} {...(i === 0 ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} />
                <span><b>{l.name}</b>{placeName(l)}{l.priceFrom ? ` · from ${money(l.priceFrom)}` : ""}</span>
              </Link>
            ))}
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
          ? <Browse listings={listings} hideSearch initialQuery={q || ""} initialCollection={c && kinds.some((x) => x.id === c) ? c : ""} />
          : <div className="stays-empty-card"><h3>No hotels are listed right now</h3><p>You can still browse upcoming events by venue or city.</p><Link href="/stays/events" className="btn btn-sm">Browse events</Link></div>}
      </section>

      {places.size > 0 && (
        <section className="container sh-sec">
          <div className="sh-sec-h"><div><span className="sh-kick">Destinations</span><h2>Where our hotels are</h2></div></div>
          <div className="sh-places">{[...places.values()].sort((a, b) => b.n - a.n).map((p) => (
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
