"use client";
import Link from "next/link";
import { COLLECTIONS, money, photoUrl, placeName, type Listing } from "@/lib/stays";

export function HotelCardClient({ l }: { l: Listing }) {
  const cover = l.photos[0];
  const collections = COLLECTIONS.filter(({ id }) => l.collections.includes(id)).slice(0, 2);
  return (
    <Link href={`/stays/hotel/${l.slug}`} className="sh-hotel-card">
      <div className="sh-hotel-photo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cover && <img src={photoUrl(l.slug, cover)} alt={cover.alt === l.name ? "" : cover.alt || ""} loading="lazy" />}
      </div>
      <div className="sh-hotel-copy">
        <p className="sh-hotel-location">{[placeName(l), l.area].filter(Boolean).join(" · ")}</p>
        <h3>{l.name}</h3>
        {l.tagline && <p className="sh-hotel-tagline">{l.tagline}</p>}
        {collections.length > 0 && <ul className="sh-hotel-tags" aria-label="Stay types">{collections.map(({ id, label }) => <li key={id}>{label}</li>)}</ul>}
        <div className="sh-hotel-action">
          <span>{l.priceFrom ? <>From <strong>{money(l.priceFrom)}</strong></> : "View hotel"}</span>
          <span aria-hidden>↗</span>
        </div>
      </div>
    </Link>
  );
}
