/**
 * Search pages built from Event Radar data. Each one answers a different question a traveller types:
 *  - "hotels near Madison Square Garden"           → /stays/near/{venue}
 *  - "where to stay for Knicks games"               → /stays/team/{team}
 *  - "events in New York this month, where to stay" → /stays/whats-on/{city}
 *  - "where to stay for <event> on <date>"          → /stays/events/{event} (already)
 * Pages only exist while there are real upcoming events and real hotels; no filler text.
 */
import { safeRead } from "./staysServer";
import { unstable_cache } from "next/cache";
import { adminDb } from "./firebaseAdmin";
import { EVENTS_TAG, miles, upcomingEvents, type StayEvent } from "./eventsServer";
import { STAYS_TAG, publishedListings } from "./staysServer";
import { countryName, slugify, stateName, type Listing } from "./stays";

export type Venue = { slug: string; name: string; address?: string; city: string; state: string; country: string; lat: number; lng: number; events: StayEvent[] };
export type Team = { slug: string; name: string; league?: string; venue: string; venueSlug: string; city: string; events: StayEvent[] };
export type City = { slug: string; name: string; label: string; events: StayEvent[] };

export const venueSlug = (e: Pick<StayEvent, "venue" | "city">) => slugify(`${e.venue} ${e.city}`).slice(0, 80);
export const citySlug = (e: Pick<StayEvent, "city" | "state" | "country">) => slugify(`${e.city} ${e.country && e.country !== "US" ? countryName(e.country) : e.state}`).slice(0, 60);
export const cityLabel = (e: Pick<StayEvent, "city" | "state" | "country">) => `${e.city}, ${e.country && e.country !== "US" ? countryName(e.country) : stateName(e.state)}`;
/** "Boston Celtics at New York Knicks" → home team "New York Knicks". */
export function homeTeam(e: StayEvent) {
  if (e.segment !== "Sports") return null;
  // "Away at Home" is reliable. "Home vs Away" only for plain two-team names, not tournaments or doubleheaders.
  if (/[:,]|\b(classic|series|tournament|cup|showcase|invitational|bowl|championship|festival|tour)\b/i.test(e.name)) return null;
  const at = e.name.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i);
  const vs = at ? null : e.name.match(/^(.+?)\s+(?:vs\.?|v\.?)\s+(.+)$/i);
  if (!at && !vs) return null;
  const home = (at ? at[2] : vs![1]).replace(/\s+(?:[-–]\s|\().*$/, "").trim();
  return home.length > 3 && home.length < 50 ? home : null;
}

const eventHubsCached = unstable_cache(async () => {
  const now = Date.now();
  const all = (await upcomingEvents()).filter((e) => e.at > now);
  const venues = new Map<string, Venue>(), teams = new Map<string, Team>(), cities = new Map<string, City>();
  for (const e of all) {
    const vs = venueSlug(e);
    const v = venues.get(vs) || { slug: vs, name: e.venue, address: e.venueAddress, city: e.city, state: e.state, country: e.country || "US", lat: e.lat, lng: e.lng, events: [] };
    v.events.push(e); venues.set(vs, v);
    const cs = citySlug(e);
    const c = cities.get(cs) || { slug: cs, name: e.city, label: cityLabel(e), events: [] };
    c.events.push(e); cities.set(cs, c);
    const h = homeTeam(e);
    if (h) {
      const ts = slugify(h).slice(0, 60);
      const t = teams.get(ts) || { slug: ts, name: h, league: e.genre, venue: e.venue, venueSlug: vs, city: e.city, events: [] };
      t.events.push(e); teams.set(ts, t);
    }
  }
  return { venues: [...venues.values()], teams: [...teams.values()].filter((t) => t.events.length >= 2), cities: [...cities.values()] };
}, ["event-hubs"], { revalidate: 1800, tags: [EVENTS_TAG] });

/** Published hotels with their saved coordinates. */
const hotelsWithGeoCached = unstable_cache(async () => {
  const d = adminDb(); if (!d) return [] as (Listing & { lat: number; lng: number })[];
  const ls = await publishedListings();
  if (!ls.length) return [];
  const snaps = await d.getAll(...ls.map((l) => d.collection("listingGeo").doc(l.slug)));
  return ls.map((l, i) => ({ ...l, ...(snaps[i].data() as { lat?: number; lng?: number } || {}) })).filter((l) => l.lat) as (Listing & { lat: number; lng: number })[];
}, ["hotels-geo"], { revalidate: 900, tags: [STAYS_TAG, EVENTS_TAG] });

export async function hotelsNear(lat: number, lng: number, maxMi = 20) {
  return (await hotelsWithGeo()).map((h) => ({ h, mi: Math.round(miles({ lat, lng }, h) * 10) / 10 })).filter((x) => x.mi <= maxMi).sort((a, b) => a.mi - b.mi);
}

/** Walking / transit hint from straight-line distance (honest, rough). */
export const reach = (mi: number) => (mi <= 0.6 ? `about ${Math.max(3, Math.round(mi * 20))} min on foot` : mi <= 1.5 ? `about ${Math.round(mi * 20)} min on foot, or a short taxi` : mi <= 6 ? "a short taxi or transit ride" : "a drive or train ride");

export const hotelsWithGeo = () => safeRead(() => hotelsWithGeoCached(), [] as Awaited<ReturnType<typeof hotelsWithGeoCached>>);
export const eventHubs = () => safeRead(() => eventHubsCached(), { venues: [], teams: [], cities: [] } as unknown as Awaited<ReturnType<typeof eventHubsCached>>);
