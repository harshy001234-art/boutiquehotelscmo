import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listingBySlug, publishedListings } from "@/lib/staysServer";
import { COLLECTIONS, SECTIONS, money, photoUrl, stateName, stateSlug } from "@/lib/stays";
import { EnquiryForm } from "@/components/stays/EnquiryForm";
import { HotelCard } from "@/components/stays/HotelCard";
import { jsonLdScript } from "@/lib/seo";
import { EventStays } from "@/components/stays/EventStays";

export const revalidate = 300;
const SITE = "https://boutiquehotelscmo.com";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const l = await listingBySlug(slug);
  if (!l) return { title: "Hotel not found", robots: { index: false } };
  const where = `${l.town}, ${stateName(l.state)}`;
  const desc = (l.tagline ? `${l.tagline}. ` : "") + l.description.replace(/\s+/g, " ").slice(0, 150);
  return {
    title: `${l.name}, ${where}: Boutique Hotel, Book Direct`,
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
  const where = `${l.town}, ${stateName(l.state)}`;
  const more = (await publishedListings()).filter((x) => x.state === l.state && x.slug !== l.slug).slice(0, 3);
  const pol = l.policies;
  const policyRows = [["Check-in", pol.checkIn], ["Check-out", pol.checkOut], ["Cancellation", pol.cancellation], ["Breakfast", pol.breakfast], ["Parking", pol.parking], ["Pets", pol.pets]].filter(([, v]) => v) as [string, string][];
  const ld = [{
    "@context": "https://schema.org", "@type": "Hotel", name: l.name, url: `${SITE}/stays/hotel/${l.slug}`, description: l.description.slice(0, 500),
    image: l.photos.map((p) => `${SITE}${photoUrl(l.slug, p)}`),
    address: { "@type": "PostalAddress", ...(l.address ? { streetAddress: l.address } : {}), addressLocality: l.town, addressRegion: l.state, addressCountry: "US" },
    ...(l.priceFrom ? { priceRange: `From ${money(l.priceFrom)} per night` } : {}),
    ...(l.amenities.length ? { amenityFeature: l.amenities.map((a) => ({ "@type": "LocationFeatureSpecification", name: a, value: true })) } : {}),
    ...(pol.checkIn ? { checkinTime: pol.checkIn } : {}), ...(pol.checkOut ? { checkoutTime: pol.checkOut } : {}),
    ...(l.website ? { sameAs: [l.website] } : {}),
  }, {
    "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Stays", item: `${SITE}/stays` },
      { "@type": "ListItem", position: 2, name: stateName(l.state), item: `${SITE}/stays/${stateSlug(l.state)}` },
      { "@type": "ListItem", position: 3, name: l.name, item: `${SITE}/stays/hotel/${l.slug}` },
    ] }, ...((l.faqs || []).length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: (l.faqs || []).map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : [])];
  const [cover, ...rest] = l.photos;
  const sections = SECTIONS.filter((x) => l.sections?.[x.id]);
  const toc = [["about", "About"], ...sections.map((x) => [x.id, x.title]), ...(l.rooms.length ? [["rooms-list", "Rooms"]] : []), ...((l.nearby || []).length ? [["nearby", "Nearby"]] : []), ...(policyRows.length ? [["know", "Good to know"]] : []), ...((l.faqs || []).length ? [["faq", "FAQ"]] : [])];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(ld)} />
      <div className="container" style={{ padding: "26px 24px 0" }}>
        <nav aria-label="Breadcrumb" className="muted" style={{ fontSize: 13 }}><Link href="/stays">Stays</Link> / <Link href={`/stays/${stateSlug(l.state)}`}>{stateName(l.state)}</Link> / {l.name}</nav>
      </div>
      <section className="container" style={{ padding: "14px 24px 0" }}>
        <div className="stay-gallery">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {cover && <img src={photoUrl(l.slug, cover)} alt={cover.alt || l.name} className="g-main" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {rest.slice(0, 4).map((p) => <img key={p.id} src={photoUrl(l.slug, p)} alt={p.alt || l.name} loading="lazy" />)}
        </div>
      </section>
      <section className="container stay-grid" style={{ padding: "28px 24px 40px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 22, minWidth: 0 }}>
          <div>
            <h1 style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 400, fontSize: "clamp(34px,4.6vw,52px)", lineHeight: 1.03 }}>{l.name}</h1>
            <p className="muted" style={{ marginTop: 8, fontSize: 16 }}>{where}{l.area ? ` · ${l.area}` : ""}</p>
            {l.tagline && <p style={{ marginTop: 12, fontSize: 19, lineHeight: 1.45 }}>{l.tagline}</p>}
            <div className="chips" style={{ marginTop: 14 }}>{l.collections.map((x) => <Link key={x} href={`/stays?c=${x}`} className="pill" style={{ background: "#f0ece2", textDecoration: "none" }}>{COLLECTIONS.find((y) => y.id === x)?.label}</Link>)}</div>
          </div>
          {(l.highlights || []).length > 0 && <ul className="stay-highlights">{(l.highlights || []).map((h) => <li key={h}>{h}</li>)}</ul>}
          {toc.length > 3 && <nav aria-label="On this page" className="stay-toc">{toc.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}</nav>}
          <div id="about" className="stay-prose" style={{ scrollMarginTop: 80 }}><h2 className="stay-h2">About {l.name}</h2>{l.description}</div>
          {sections.map((x) => <div key={x.id} id={x.id} className="stay-prose" style={{ scrollMarginTop: 80 }}><h2 className="stay-h2">{x.title}</h2>{l.sections![x.id]}</div>)}
          {rest.length > 4 && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {rest.slice(4).map((p) => <img key={p.id} src={photoUrl(l.slug, p)} alt={p.alt || l.name} loading="lazy" style={{ width: "100%", aspectRatio: "4/3", objectFit: "cover", borderRadius: 14 }} />)}
          </div>}
          {l.rooms.length > 0 && <div id="rooms-list" style={{ scrollMarginTop: 80 }}>
            <h2 className="stay-h2">Room types</h2>
            {l.rooms.map((r) => <div key={r.label} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "12px 0", borderTop: "1px solid #ece8df" }}><span><b style={{ fontWeight: 500 }}>{r.label}</b>{r.detail && <span className="muted"> · {r.detail}</span>}</span>{r.price ? <span style={{ whiteSpace: "nowrap" }}>from {money(r.price)}</span> : null}</div>)}
          </div>}
          {(l.nearby || []).length > 0 && <div id="nearby" style={{ scrollMarginTop: 80 }}>
            <h2 className="stay-h2">What&apos;s nearby</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", columnGap: 28 }}>{(l.nearby || []).map((n) => <div key={n.name} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "11px 0", borderTop: "1px solid #ece8df", fontSize: 15 }}><span>{n.name}</span><span className="muted" style={{ whiteSpace: "nowrap" }}>{n.distance}</span></div>)}</div>
          </div>}
          {l.amenities.length > 0 && <div>
            <h2 className="stay-h2">Amenities</h2>
            <ul style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 8, padding: 0, listStyle: "none" }}>{l.amenities.map((a) => <li key={a}>✓ {a}</li>)}</ul>
          </div>}
          {policyRows.length > 0 && <div id="know" style={{ scrollMarginTop: 80 }}>
            <h2 className="stay-h2">Good to know</h2>
            {policyRows.map(([k, v]) => <div key={k} style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 12, padding: "10px 0", borderTop: "1px solid #ece8df", fontSize: 15 }}><span className="muted">{k}</span><span>{v}</span></div>)}
          </div>}
          {(l.faqs || []).length > 0 && <div id="faq" style={{ scrollMarginTop: 80 }}>
            <h2 className="stay-h2">Questions guests ask</h2>
            {(l.faqs || []).map((f) => <details key={f.q} className="stay-faq"><summary>{f.q}</summary><p>{f.a}</p></details>)}
          </div>}
          <EventStays hotel={l.slug} title={`Events near ${l.name}`} limit={5} />
          {l.address && <p className="muted" style={{ fontSize: 14 }}>{l.address} · <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.name} ${l.address}`)}`} target="_blank" rel="noopener noreferrer">Open in Maps</a></p>}
        </div>
        <aside className="stay-aside" id="enquire" style={{ scrollMarginTop: 80 }}>
          <div className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
            {l.priceFrom ? <span><span className="muted">Rooms from</span> <b style={{ fontSize: 24, fontWeight: 600 }}>{money(l.priceFrom)}</b><span className="muted"> / night</span></span> : null}
            {l.bookingUrl && <a href={`/go/${l.slug}?from=page`} target="_blank" rel="noopener nofollow" className="btn" style={{ minHeight: 52, background: c, borderColor: c }}>Check rates and book direct ↗</a>}
            <div style={{ borderTop: l.bookingUrl ? "1px solid #ece8df" : "none", paddingTop: l.bookingUrl ? 14 : 0, display: "flex", flexDirection: "column", gap: 10 }}>
              <b style={{ fontWeight: 500 }}>{l.bookingUrl ? "Or ask the hotel a question" : `Ask ${l.name} about a stay`}</b>
              <EnquiryForm slug={l.slug} hotel={l.name} color={c} />
            </div>
          </div>
        </aside>
      </section>
      <div className="stay-mobile-cta">
        {l.bookingUrl && <a href={`/go/${l.slug}?from=page`} target="_blank" rel="noopener nofollow" className="btn" style={{ flex: 1, background: c, borderColor: c }}>Book direct ↗</a>}
        <a href="#enquire" className={l.bookingUrl ? "btn btn-o" : "btn"} style={{ flex: 1, ...(l.bookingUrl ? { background: "#fff" } : { background: c, borderColor: c }) }}>Ask the hotel</a>
      </div>
      {more.length > 0 && <section className="container" style={{ paddingBottom: 30 }}>
        <h2 style={{ fontSize: 24, marginBottom: 16 }}>More boutique hotels in {stateName(l.state)}</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 24 }}>{more.map((x) => <HotelCard key={x.slug} l={x} />)}</div>
      </section>}
    </>
  );
}
