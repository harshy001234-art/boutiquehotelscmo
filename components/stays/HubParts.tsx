import Link from "next/link";
import { dist, distShort, photoUrl, placeName, type Listing, noCity } from "@/lib/stays";
import { reach } from "@/lib/eventHubs";
import type { StayEvent } from "@/lib/eventsServer";
import { fmtDay, fmtTime, segColor } from "./EventStays";

export function DirectBookingBenefits() {
  return (
    <aside className="direct-stay-benefits" aria-label="Benefits of booking direct">
      <strong>Check the hotel’s direct rate</strong>
      <p>Some hotels offer a lower rate, breakfast or more flexible terms when you book direct. Compare the total for the same room and dates.</p>
    </aside>
  );
}

export function HotelsByDistance({ hotels, from, from2, track }: { hotels: { h: Listing; mi: number }[]; from: string; from2?: string; track: string }) {
  return (
    <>
      {hotels.some(({ h }) => h.bookingUrl) && <DirectBookingBenefits />}
      <div className="ev-hotels">
        {hotels.map(({ h, mi }, i) => {
          const cover = h.photos[0];
          return (
            <article key={h.slug} className="ev-hotel">
              <Link href={`/stays/hotel/${h.slug}`} className="ev-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {cover && <img src={photoUrl(h.slug, cover)} alt={cover.alt || h.name} loading={i ? "lazy" : "eager"} />}
                <span className="ev-dist">{distShort(mi, h.country)} to {from2 || from}</span>
              </Link>
              <div className="ev-body">
                <Link href={`/stays/hotel/${h.slug}`} style={{ color: "inherit", textDecoration: "none" }}><b style={{ fontSize: 18, fontWeight: 600 }}>{h.name}</b></Link>
                <span className="muted" style={{ fontSize: 14 }}>{placeName(h)}</span>
                <span style={{ fontSize: 14, color: "#1e7a46" }}>{dist(mi, h.country)} from {from}: {reach(mi)}</span>
                {h.tagline && <span style={{ fontSize: 14.5, lineHeight: 1.45 }}>{h.tagline}</span>}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: "auto", paddingTop: 6 }}>
                  {h.bookingUrl && <a className="btn btn-sm" href={`/go/${h.slug}?from=${track}`} rel="nofollow">Check direct rate</a>}
                  <Link className="btn btn-o btn-sm" href={`/stays/hotel/${h.slug}#enquire`}>Ask the hotel</Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

export function EventList({ events, showVenue = true }: { events: StayEvent[]; showVenue?: boolean }) {
  return (
    <div className="ev-list regional-event-list">{events.map((e) => (
      <Link key={e.slug} href={`/stays/events/${e.slug}`} className="ev-line" style={{ ["--ev" as string]: segColor(e.segment) }}>
        <time className="ev-when" dateTime={e.date}><b>{fmtDay(e.date)}</b>{e.time && <small>{fmtTime(e.time)}</small>}</time>
        <span className="ev-what"><b>{noCity(e.name, e.city)}</b><small className="muted">{showVenue ? `${noCity(e.venue, e.city)}, ${e.city}` : e.genre && e.genre.toLowerCase() !== e.segment.toLowerCase() ? `${e.segment} · ${e.genre}` : e.segment}</small></span>
        <span className="ev-n">Dates and stays <span aria-hidden>→</span></span>
      </Link>))}
    </div>
  );
}

export function Faq({ items }: { items: [string, string][] }) {
  return <div>{items.map(([q, a]) => <details key={q} className="stay-faq"><summary>{q}</summary><p>{a}</p></details>)}</div>;
}
export const faqLd = (items: [string, string][]) => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });
