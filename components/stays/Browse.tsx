"use client";
import { useMemo, useState } from "react";
import { COLLECTIONS, countryName, stateName, type Listing } from "@/lib/stays";
import { HotelCardClient } from "./HotelCardClient";

/** Search and filter the published hotels (all on the page; Phase 1 has a small, curated set). */
export function Browse({ listings, initialCollection = "", initialQuery = "", hideSearch = false }: { listings: Listing[]; initialCollection?: string; initialQuery?: string; hideSearch?: boolean }) {
  const [q, setQ] = useState(initialQuery);
  const [c, setC] = useState(initialCollection);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = useMemo(() => listings.filter((l) => {
    if (c && !l.collections.includes(c)) return false;
    const hay = `${l.name} ${l.town} ${stateName(l.state)} ${l.state} ${countryName(l.country)} ${l.area || ""} ${l.tagline} ${l.collections.join(" ")} ${l.amenities.join(" ")}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  }), [listings, c, words]);
  const used = COLLECTIONS.filter((x) => listings.some((l) => l.collections.includes(x.id)));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {!hideSearch && <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by town, state or what you're after: Catskills, pet-friendly, hot tub…" aria-label="Search hotels" style={{ maxWidth: 640, minHeight: 54, borderRadius: 999, padding: "0 22px" }} />}
      {used.length > 1 && <div className="chips">
        <button className="chip-btn" aria-pressed={!c} onClick={() => setC("")}>All</button>
        {used.map((x) => <button key={x.id} className="chip-btn" aria-pressed={c === x.id} onClick={() => setC(c === x.id ? "" : x.id)}>{x.label}</button>)}
      </div>}
      {shown.length ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 26 }}>{shown.map((l) => <HotelCardClient key={l.slug} l={l} />)}</div>
      ) : <p className="muted">No hotels match that yet. Try a different search.</p>}
    </div>
  );
}
