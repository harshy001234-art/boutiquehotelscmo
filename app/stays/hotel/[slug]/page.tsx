import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listingBySlug, publishedListings } from "@/lib/staysServer";
import { COLLECTIONS, SECTIONS, money, photoUrl, placeName, regionHref, regionName, sameRegion } from "@/lib/stays";
import { EnquiryForm } from "@/components/stays/EnquiryForm";
import { HotelCard } from "@/components/stays/HotelCard";
import { jsonLdScript } from "@/lib/seo";
import { EventStays } from "@/components/stays/EventStays";
import { BookingBox } from "@/components/stays/BookingBox";

export const revalidate = 300;
const SITE = "https://boutiquehotelscmo.com";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const l = await listingBySlug(slug);
  if (!l) return { title: "Hotel not found", robots: { index: false } };
  const where = placeName(l);
  const desc = (l.tagline ? `${l.tagline}. ` : "") + l.description.replace(/\s+/g, " ").slice(0, 150);
  return {
    title: `${l.name}, ${l.town}${l.state ? `, ${l.state}` : ""} · Rooms${l.priceFrom ? ` from ${money(l.priceFrom)}` : ""}, Book Direct`,
    description: desc.slice(0, 158),
    alternates: { canonical: `/stays/hotel/${l.slug}` },
    openGraph: { title: `${l.name} · ${where}`, description: desc.slice(0, 200), url: `/stays/hotel/${l.slug}`, type: "website", images: l.photos[0] ? [{ url: `${SITE}${photoUrl(l.slug, l.photos[0])}`, alt: l.photos[0].alt || l.name }] : undefined },
  };
}

export default async function HotelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = await listingBySlug(slug);
  if (!l) notFound();
  const c = l.color || "#1f3b33";
  const where = placeName(l);
  const more = (await publishedListings()).filter((x) => sameRegion(x, l) && x.slug !== l.slug).slice(0, 3);
  const pol = l.policies;
  const policyRows = [["Check-in", pol.checkIn], ["Check-out", pol.checkOut], ["Cancellation", pol.cancellation], ["Breakfast", pol.breakfast], ["Parking", pol.parking], ["Pets", pol.pets]].filter(([, v]) => v) as [string, string][];
  const ld = [{
    "@context": "https://schema.org", "@type": "Hotel", name: l.name, url: `${SITE}/stays/hotel/${l.slug}`, description: l.description.slice(0, 500),
    image: l.photos.map((p) => `${SITE}${photoUrl(l.slug, p)}`),
    address: { "@type": "PostalAddress", ...(l.address ? { streetAddress: l.address } : {}), addressLocality: l.town, ...(l.state ? { addressRegion: l.state } : {}), addressCountry: l.country || "US" },
    ...(l.priceFrom ? { priceRange: `From ${money(l.priceFrom)} per night` } : {}),
    ...(l.amenities.length ? { amenityFeature: l.amenities.map((a) => ({ "@type": "LocationFeatureSpecification", name: a, value: true })) } : {}),
    ...(pol.checkIn ? { checkinTime: pol.checkIn } : {}), ...(pol.checkOut ? { checkoutTime: pol.checkOut } : {}),
    ...(l.website ? { sameAs: [l.website] } : {}),
    ...(l.bookingUrl ? { potentialAction: { "@type": "ReserveAction", target: { "@type": "EntryPoint", urlTemplate: l.bookingUrl, actionPlatform: ["http://schema.org/DesktopWebPlatform", "http://schema.org/MobileWebPlatform"] }, result: { "@type": "LodgingReservation", name: `Stay at ${l.name}` } } } : {}),
  }, {
    "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Stays", item: `${SITE}/stays` },
      { "@type": "ListItem", position: 2, name: regionName(l), item: `${SITE}${regionHref(l)}` },
      { "@type": "ListItem", position: 3, name: l.name, item: `${SITE}/stays/hotel/${l.slug}` },
    ] }, ...((l.faqs || []).length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: (l.faqs || []).map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : [])];
  const [cover, ...rest] = l.photos;
  const sections = SECTIONS.filter((x) => l.sections?.[x.id]);
  const facts = [["Check-in", pol.checkIn], ["Check-out", pol.checkOut], ["Cancellation", pol.cancellation], ["Breakfast", pol.breakfast]].filter(([, v]) => v) as [string, string][];
  const toc = [["about", "Overview"], ...(l.rooms.length ? [["rooms-list", "Rooms"]] : []), ...sections.map((x) => [x.id, x.title]), ...(l.amenities.length ? [["amenities", "Amenities"]] : []), ...((l.nearby || []).length ? [["nearby", "Nearby"]] : []), ...(policyRows.length ? [["know", "Policies"]] : []), ...((l.faqs || []).length ? [["faq", "FAQ"]] : []), ["enquire", "Contact"]];
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.name} ${l.address || where}`)}`;
  return (
    <div className="hx">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />
      <div className="container hx-top">
        <Link href="/stays#hotels" className="travel-back hotel-directory-back"><span aria-hidden>←</span> Browse hotels</Link>
        <div className="hx-head">
          <div>
            <h1>{l.name}</h1>
            <p className="hx-where">{where}{l.area ? ` · ${l.area}` : ""}{l.address ? <> · <a href={maps} target="_blank" rel="noopener noreferrer">Show on map</a></> : null}{l.website ? <> · <a href={`/go/${l.slug}?from=website&to=site`} target="_blank" rel="noopener nofollow">Hotel website ↗</a></> : null}</p>
          </div>
          {l.collections.some((x) => COLLECTIONS.some((y) => y.id === x)) && <div className="hx-tags">{l.collections.map((x) => COLLECTIONS.find((y) => y.id === x)).filter(Boolean).map((y) => <Link key={y!.id} href={`/stays?c=${y!.id}`}>{y!.label}</Link>)}</div>}
        </div>
      </div>

      <section className="container">
        <div className="stay-gallery hx-gallery">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {cover && <img src={photoUrl(l.slug, cover)} alt={cover.alt || l.name} className="g-main" fetchPriority="high" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {rest.slice(0, 4).map((p) => <img key={p.id} src={photoUrl(l.slug, p)} alt={p.alt || l.name} loading="lazy" />)}
        </div>
      </section>

      <section className="container hx-grid">
        <div className="hx-main">
          {l.tagline && <p className="hx-lead">{l.tagline}</p>}
          {facts.length > 0 && <dl className="hx-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
          {(l.highlights || []).length > 0 && <ul className="hx-high">{(l.highlights || []).map((h) => <li key={h}>{h}</li>)}</ul>}
          <nav aria-label="On this page" className="hx-toc">{toc.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}</nav>

          <section id="about" className="hx-sec"><h2>About {l.name}</h2><div className="hx-prose">{l.description}</div></section>

          {l.rooms.length > 0 && <section id="rooms-list" className="hx-sec">
            <h2>Rooms</h2>
            <div className="hx-rooms">{l.rooms.map((r) => (
              <div key={r.label} className="hx-room">
                <div><b>{r.label}</b>{r.detail && <span>{r.detail}</span>}</div>
                <div className="hx-room-r">{r.price ? <span><small>from</small> {money(r.price)}<small> / night</small></span> : null}{l.bookingUrl && <a href={`/go/${l.slug}?from=room`} target="_blank" rel="noopener nofollow">Book</a>}</div>
              </div>))}</div>
          </section>}

          {sections.map((x) => <section key={x.id} id={x.id} className="hx-sec"><h2>{x.title}</h2><div className="hx-prose">{l.sections![x.id]}</div></section>)}

          {rest.length > 4 && <div className="hx-more-photos">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {rest.slice(4).map((p) => <img key={p.id} src={photoUrl(l.slug, p)} alt={p.alt || l.name} loading="lazy" />)}
          </div>}

          {l.amenities.length > 0 && <section id="amenities" className="hx-sec">
            <h2>Amenities</h2>
            <ul className="hx-amen">{l.amenities.map((a) => <li key={a}>{a}</li>)}</ul>
          </section>}

          {(l.nearby || []).length > 0 && <section id="nearby" className="hx-sec">
            <h2>What&apos;s nearby</h2>
            <div className="hx-near">{(l.nearby || []).map((n) => <div key={n.name}><span>{n.name}</span><span>{n.distance}</span></div>)}</div>
          </section>}

          {policyRows.length > 0 && <section id="know" className="hx-sec">
            <h2>Policies</h2>
            <dl className="hx-pol">{policyRows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </section>}

          {(l.faqs || []).length > 0 && <section id="faq" className="hx-sec">
            <h2>Questions guests ask</h2>
            {(l.faqs || []).map((f) => <details key={f.q} className="stay-faq"><summary>{f.q}</summary><p>{f.a}</p></details>)}
          </section>}

          <EventStays hotel={l.slug} title={`Events near ${l.name}`} limit={5} />

          <section id="enquire" className="hx-sec hx-enq" aria-labelledby="hotel-enquiry-title">
            <div className="hx-enq-heading">
              <span className="hx-enq-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></svg></span>
              <div>
                <h2 id="hotel-enquiry-title">Ask the hotel a question</h2>
                <p>Send a message to {l.name}. Their team can reply by email.</p>
              </div>
            </div>
            <EnquiryForm slug={l.slug} hotel={l.name} />
          </section>
          <p className="hx-addr">{l.name}{l.address ? ` · ${l.address}` : ""}{l.address ? <> · <a href={maps} target="_blank" rel="noopener noreferrer">Google Maps</a></> : null}{l.website ? <> · <a href={`/go/${l.slug}?from=website&to=site`} target="_blank" rel="noopener nofollow">{l.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a></> : null}</p>
        </div>
        <aside className="hx-aside">
          <BookingBox slug={l.slug} hotel={l.name} priceFrom={l.priceFrom} bookable={!!l.bookingUrl} website={l.website} />
        </aside>
      </section>

      <div className="hx-bar">
        <div>{l.priceFrom ? <><b>{money(l.priceFrom)}</b><span> / night</span></> : <b>{l.name}</b>}<small>Book with the hotel directly</small></div>
        <a href={l.bookingUrl ? `/go/${l.slug}?from=page` : "#enquire"} {...(l.bookingUrl ? { target: "_blank", rel: "noopener nofollow" } : {})}>{l.bookingUrl ? "Book now" : "Ask the hotel"}</a>
      </div>

      {more.length > 0 && <section className="container hx-related">
        <h2>More boutique hotels in {regionName(l)}</h2>
        <div className="hx-related-g">{more.map((x) => <HotelCard key={x.slug} l={x} />)}</div>
      </section>}
    </div>
  );
}
