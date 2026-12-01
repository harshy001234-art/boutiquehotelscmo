"use client";
import Link from "next/link";
import { COLLECTIONS, money, photoUrl, placeName, type Listing } from "@/lib/stays";

export function HotelCardClient({ l }: { l: Listing }) {
  const cover = l.photos[0];
  return (
    <Link href={`/stays/hotel/${l.slug}`} className="lift" style={{ display: "flex", flexDirection: "column", gap: 10, textDecoration: "none", color: "inherit" }}>
      <div style={{ aspectRatio: "4 / 3", borderRadius: 18, overflow: "hidden", background: "#ece8df" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {cover && <img src={photoUrl(l.slug, cover)} alt={cover.alt || l.name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
        <b style={{ fontWeight: 600, fontSize: 17 }}>{l.name}</b>
        {l.priceFrom ? <span style={{ fontSize: 14, whiteSpace: "nowrap" }}>from <b style={{ fontWeight: 600 }}>{money(l.priceFrom)}</b></span> : null}
      </div>
      <span className="muted" style={{ fontSize: 14, marginTop: -6 }}>{placeName(l)}{l.area ? ` · ${l.area}` : ""}</span>
      {l.tagline && <span style={{ fontSize: 14, lineHeight: 1.4 }}>{l.tagline}</span>}
      <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{l.collections.map((c) => COLLECTIONS.find((x) => x.id === c)).filter(Boolean).slice(0, 2).map((x) => <span key={x!.id} className="pill" style={{ background: "#f0ece2", fontSize: 12 }}>{x!.label}</span>)}</span>
    </Link>
  );
}
