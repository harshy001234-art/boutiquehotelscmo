"use client";
import Link from "next/link";
import { useState } from "react";
import { COLLECTIONS, countryName, stateName, type Listing } from "@/lib/stays";
import { HotelCardClient } from "./HotelCardClient";

/** Search and filter the published hotels (all on the page; Phase 1 has a small, curated set). */
export function Browse({ listings, initialCollection = "", initialQuery = "", hideSearch = false }: { listings: Listing[]; initialCollection?: string; initialQuery?: string; hideSearch?: boolean }) {
  const [q, setQ] = useState(initialQuery);
  const [c, setC] = useState(initialCollection);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = listings.filter((l) => {
    if (c && !l.collections.includes(c)) return false;
    const hay = `${l.name} ${l.town} ${stateName(l.state)} ${l.state} ${countryName(l.country)} ${l.area || ""} ${l.tagline} ${l.collections.join(" ")} ${l.amenities.join(" ")}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  const used = COLLECTIONS.filter((x) => listings.some((l) => l.collections.includes(x.id)));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {!hideSearch && <label className="region-search">
        <span>Search hotels</span>
        <input type="search" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="City, hotel name or amenity" />
      </label>}
      {used.length > 1 && <div className="chips" role="group" aria-label="Filter hotels by collection">
        <button type="button" className="chip-btn" aria-pressed={!c} onClick={() => setC("")}>All</button>
        {used.map((x) => <button key={x.id} type="button" className="chip-btn" aria-pressed={c === x.id} onClick={() => setC(c === x.id ? "" : x.id)}>{x.label}</button>)}
      </div>}
      {shown.length ? (
        <div className="sh-browse-grid">{shown.map((l) => <HotelCardClient key={l.slug} l={l} />)}</div>
      ) : <div className="stays-empty-card region-empty">
          <div role="status"><h3>No hotels match your search</h3><p>Try another search or reset your filters.</p></div>
          {hideSearch && (initialQuery || initialCollection) ? <Link href="/stays#hotels" className="btn btn-o btn-sm">Clear search</Link>
            : <button type="button" className="btn btn-o btn-sm" onClick={() => { setQ(""); setC(""); }}>Clear filters</button>}
        </div>}
    </div>
  );
}
