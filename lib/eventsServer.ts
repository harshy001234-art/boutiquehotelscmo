/**
 * Event Radar: finds concerts, games, shows and festivals near every published hotel, then publishes
 * a "where to stay" page per event that points travellers to those hotels' own booking pages.
 * Runs on the hourly cron (does real work at most once a day). Hotels do nothing.
 *
 * Events: Ticketmaster Discovery API (TICKETMASTER_API_KEY). Hotel locations: OpenStreetMap Nominatim, cached.
 */
import { createHash } from "crypto";
import { unstable_cache, revalidateTag } from "next/cache";
import { adminDb } from "./firebaseAdmin";
import { publishedListings } from "./staysServer";
import { slugify, type Listing } from "./stays";

export const EVENTS_TAG = "events";
export type StayEvent = {
  id: string; slug: string; name: string; date: string; time?: string; at: number;
  venue: string; venueAddress?: string; city: string; state: string; lat: number; lng: number;
  segment: string; genre?: string; ticketUrl: string; priceMin?: number | null;
  /** Hotels within reach, nearest first. */
  hotels: { slug: string; miles: number }[];
  updatedAt: number;
};
type Geo = { lat: number; lng: number; key: string; at: number };

const db = () => adminDb();
const RADIUS_MI = 20;
const DAYS_AHEAD = 150;
const MAX_HOTELS_PER_EVENT = 8;

/* ---------- geometry ---------- */
const B32 = "0123456789bcdefghjkmnpqrstuvwxyz";
export function geohash(lat: number, lng: number, precision = 7) {
  let la = [-90, 90], lo = [-180, 180], h = "", bit = 0, ch = 0, even = true;
  while (h.length < precision) {
    const r = even ? lo : la, v = even ? lng : lat, mid = (r[0] + r[1]) / 2;
    if (v > mid) { ch |= 1 << (4 - bit); r[0] = mid; } else r[1] = mid;
    even = !even;
    if (bit < 4) bit++; else { h += B32[ch]; bit = 0; ch = 0; }
  }
  return h;
}
export function miles(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 3958.8, t = Math.PI / 180, dLa = (b.lat - a.lat) * t, dLo = (b.lng - a.lng) * t;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/* ---------- hotel locations (geocoded once per address) ---------- */
async function geoFor(l: Listing): Promise<Geo | null> {
  const d = db(); if (!d) return null;
  const q = [l.address, l.town, l.state, "USA"].filter(Boolean).join(", ");
  const key = createHash("sha1").update(q.toLowerCase()).digest("hex").slice(0, 16);
  const ref = d.collection("listingGeo").doc(l.slug);
  const have = (await ref.get()).data() as Geo | undefined;
  if (have?.key === key) return have.lat ? have : null;
  const tries = l.address ? [q, [l.town, l.state, "USA"].join(", ")] : [q];
  for (const t of tries) {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(t)}`,
      { headers: { "user-agent": "boutiquehotelscmo.com event radar (send@boutiquehotelscmo.com)", "accept-language": "en" } }).catch(() => null);
    const j = (await r?.json().catch(() => [])) as { lat?: string; lon?: string }[] | undefined;
    await new Promise((s) => setTimeout(s, 1100)); // Nominatim: max 1 request per second
    if (j?.[0]?.lat) { const g = { lat: +j[0].lat, lng: +j[0].lon!, key, at: Date.now() }; await ref.set(g); return g; }
  }
  await ref.set({ lat: 0, lng: 0, key, at: Date.now() });
  return null;
}

/* ---------- events ---------- */
type TmEvent = {
  id: string; name: string; url: string; dates?: { start?: { localDate?: string; localTime?: string; dateTime?: string }; status?: { code?: string } };
  classifications?: { segment?: { name?: string }; genre?: { name?: string } }[]; priceRanges?: { min?: number }[];
  _embedded?: { venues?: { name?: string; address?: { line1?: string }; city?: { name?: string }; state?: { stateCode?: string }; location?: { latitude?: string; longitude?: string } }[] };
};
const JUNK = /\b(parking|upgrade|vip package|add-?on|gift card|voucher|shuttle|tailgate|test event|premium seating|suite rental|merch)\b/i;
const SEGMENTS = new Set(["Music", "Sports", "Arts & Theatre", "Miscellaneous"]);

async function tmNear(g: Geo, key: string) {
  const start = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 19) + "Z";
  const end = new Date(Date.now() + DAYS_AHEAD * 864e5).toISOString().slice(0, 19) + "Z";
  const out: TmEvent[] = [];
  for (let page = 0; page < 3; page++) {
    const u = `https://app.ticketmaster.com/discovery/v2/events.json?apikey=${key}&geoPoint=${geohash(g.lat, g.lng)}&radius=${RADIUS_MI}&unit=miles&countryCode=US&startDateTime=${start}&endDateTime=${end}&size=100&page=${page}&sort=relevance,desc&includeTBA=no&includeTBD=no`;
    const r = await fetch(u).catch(() => null);
    await new Promise((s) => setTimeout(s, 250)); // stay under 5 requests/second
    if (!r?.ok) break;
    const j = (await r.json().catch(() => ({}))) as { _embedded?: { events?: TmEvent[] }; page?: { totalPages?: number } };
    out.push(...(j._embedded?.events || []));
    if ((j.page?.totalPages || 0) <= page + 1) break;
  }
  return out;
}

function toEvent(e: TmEvent): Omit<StayEvent, "hotels" | "updatedAt"> | null {
  const v = e._embedded?.venues?.[0], s = e.dates?.start;
  const seg = e.classifications?.[0]?.segment?.name || "";
  if (!v?.location?.latitude || !s?.localDate || JUNK.test(e.name) || !SEGMENTS.has(seg)) return null;
  if (/cancel|postpon/i.test(e.dates?.status?.code || "")) return null;
  const venue = v.name || "the venue";
  const name = e.name.replace(/\s+/g, " ").trim();
  return {
    id: e.id, slug: slugify(`${name} ${venue} ${s.localDate}`).slice(0, 90), name, date: s.localDate, time: s.localTime?.slice(0, 5),
    at: Date.parse(s.dateTime || `${s.localDate}T12:00:00Z`), venue, venueAddress: v.address?.line1, city: v.city?.name || "", state: v.state?.stateCode || "",
    lat: +v.location.latitude, lng: +v.location.longitude!, segment: seg, genre: e.classifications?.[0]?.genre?.name && e.classifications[0].genre.name !== "Undefined" ? e.classifications[0].genre.name : undefined,
    ticketUrl: e.url, priceMin: e.priceRanges?.[0]?.min ?? null,
  };
}

/** The daily run: geocode hotels, pull nearby events, attach hotels, publish. */
export async function runEventRadar(force = false) {
  const d = db(), key = process.env.TICKETMASTER_API_KEY;
  if (!d || !key) return { skipped: key ? "no db" : "TICKETMASTER_API_KEY missing" };
  const state = d.collection("system").doc("eventRadar");
  const last = ((await state.get()).data() as { at?: number } | undefined)?.at || 0;
  if (!force && Date.now() - last < 20 * 3600_000) return { skipped: "ran recently" };
  await state.set({ at: Date.now(), running: true }, { merge: true });

  const listings = await publishedListings();
  const found = new Map<string, Omit<StayEvent, "hotels" | "updatedAt"> & { near: Map<string, number> }>();
  let geocoded = 0;
  for (const l of listings) {
    const g = await geoFor(l).catch(() => null);
    if (!g) continue;
    geocoded++;
    for (const raw of await tmNear(g, key)) {
      const e = toEvent(raw);
      if (!e) continue;
      const mi = miles(g, e);
      if (mi > RADIUS_MI) continue;
      // One page per show: merge Ticketmaster duplicates of the same name, venue and day.
      const k = e.slug;
      const cur = found.get(k) || { ...e, near: new Map<string, number>() };
      cur.near.set(l.slug, Math.round(mi * 10) / 10);
      found.set(k, cur);
    }
  }

  // Keep the events that matter: one per name per day, max 40 per hotel (nearest venues first).
  const perHotel = new Map<string, number>();
  const sorted = [...found.values()].sort((a, b) => Math.min(...a.near.values()) - Math.min(...b.near.values()));
  const batch = d.batch(); let n = 0;
  const keep = new Set<string>();
  for (const e of sorted) {
    const hotels = [...e.near].sort((a, b) => a[1] - b[1]).filter(([s]) => (perHotel.get(s) || 0) < 40).slice(0, MAX_HOTELS_PER_EVENT);
    if (!hotels.length) continue;
    hotels.forEach(([s]) => perHotel.set(s, (perHotel.get(s) || 0) + 1));
    const { near: _near, ...rest } = e; void _near;
    const doc: StayEvent = { ...rest, hotels: hotels.map(([slug, mi]) => ({ slug, miles: mi })), updatedAt: Date.now() };
    batch.set(d.collection("events").doc(e.slug), JSON.parse(JSON.stringify(doc)));
    keep.add(e.slug);
    if (++n >= 450) break;
  }
  await batch.commit();

  // Drop events that are over, or no longer near any hotel.
  const old = await d.collection("events").where("at", "<", Date.now() - 2 * 864e5).limit(400).get();
  const gone = d.batch(); old.docs.forEach((x) => gone.delete(x.ref)); if (!old.empty) await gone.commit();

  await state.set({ at: Date.now(), running: false, hotels: listings.length, geocoded, events: n }, { merge: true });
  revalidateTag(EVENTS_TAG, "max");
  return { hotels: listings.length, geocoded, events: n };
}

/* ---------- public reads ---------- */
export const upcomingEvents = unstable_cache(async () => {
  const d = db(); if (!d) return [] as StayEvent[];
  const snap = await d.collection("events").where("at", ">=", Date.now() - 864e5).orderBy("at").limit(1000).get();
  return snap.docs.map((x) => x.data() as StayEvent);
}, ["events-upcoming"], { revalidate: 1800, tags: [EVENTS_TAG] });

export const eventBySlug = unstable_cache(async (slug: string) => {
  const d = db(); if (!d || !/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  return ((await d.collection("events").doc(slug).get()).data() as StayEvent | undefined) || null;
}, ["events-one"], { revalidate: 1800, tags: [EVENTS_TAG] });

export const eventsForHotel = async (slug: string, n = 6) => (await upcomingEvents()).filter((e) => e.at > Date.now() && e.hotels.some((h) => h.slug === slug)).slice(0, n);
