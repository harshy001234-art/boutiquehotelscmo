/**
 * Event Radar: finds concerts, games, shows and festivals near every published hotel, then publishes
 * a "where to stay" page per event that points travellers to those hotels' own booking pages.
 * Runs on the hourly cron (does real work at most once a day). Hotels do nothing.
 *
 * Events: ESPN public scoreboards (no key), plus SeatGeek / Ticketmaster when keys are set. Locations: OpenStreetMap Nominatim, cached.
 */
import { createHash } from "crypto";
import { safeRead } from "./staysServer";
import { unstable_cache, revalidateTag } from "next/cache";
import { pubDb } from "./sqlDb";
import { publishedListingsStrict } from "./staysServer";
import { planOf } from "./planServer";
import tzlookup from "@photostructure/tz-lookup";
import { COUNTRIES, countryName, isUS, parseCountry, slugify, type Listing } from "./stays";
import { setupEventStatus, type SetupEventResult, type SetupEventRun, type StudioEvent } from "./setupStatus";
import { ticketmasterArtwork, type EventArtwork, type TicketmasterImage } from "./eventArtwork";

export const EVENTS_TAG = "events";
export type StayEvent = {
  organizer?: string; contactEmail?: string; organizerUrl?: string;
  id: string; slug: string; name: string; date: string; time?: string; at: number;
  venue: string; venueAddress?: string; city: string; state: string; country?: string; lat: number; lng: number;
  segment: string; genre?: string; ticketUrl: string; priceMin?: number | null; source?: string;
  artwork?: EventArtwork;
  /** Hotels within reach: Pro hotels (and hotels on the free pilot, which has every feature) first, then nearest first. */
  hotels: { slug: string; miles: number; featured?: boolean }[];
  updatedAt: number;
};
type Geo = { lat: number; lng: number; key?: string; at?: number; city?: string; state?: string; country?: string };

const db = () => pubDb();
const RADIUS_MI = 20;
const DAYS_AHEAD = 150;
const MAX_HOTELS_PER_EVENT = 8;
const DISCOVERY_EVENTS_PER_CITY = 60;
// The public directory can seed a few markets from the existing event feed before hotels join.
const DISCOVERY_MARKETS = [
  { lat: 40.75, lng: -73.99, city: "New York", country: "US" },
  { lat: 51.51, lng: -0.13, city: "London", country: "GB" },
  { lat: 48.86, lng: 2.35, city: "Paris", country: "FR" },
  { lat: 43.65, lng: -79.38, city: "Toronto", country: "CA" },
  { lat: -33.87, lng: 151.21, city: "Sydney", country: "AU" },
  { lat: 1.29, lng: 103.85, city: "Singapore", country: "SG" },
] as const;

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
async function geoFor(l: Listing, signal?: AbortSignal): Promise<Geo | null> {
  const d = await db(); if (!d) return null;
  const cn = isUS(l) ? "USA" : countryName(l.country);
  const q = [l.address, l.town, isUS(l) ? l.state : "", cn].filter(Boolean).join(", ");
  const key = createHash("sha1").update(`v2|${l.name}|${q}`.toLowerCase()).digest("hex").slice(0, 16);
  const ref = d.collection("listingGeo").doc(l.slug);
  const have = (await ref.get()).data() as Geo | undefined;
  if (have?.key === key && (have.lat || (have.at || 0) > Date.now() - 86_400_000)) return have.lat ? have : null;
  // Exact address first, then the hotel's own name (OpenStreetMap knows most hotels), then just the town.
  const named = [l.name, l.town, isUS(l) ? l.state : "", cn].filter(Boolean).join(", ");
  const townOnly = [l.town, isUS(l) ? l.state : "", cn].filter(Boolean).join(", ");
  const tries = [...new Set([l.address ? q : "", named, townOnly].filter(Boolean))];
  let lookupFailed = false;
  for (const t of tries) {
    if (signal?.aborted) return null;
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=${(l.country || "US").toLowerCase()}&q=${encodeURIComponent(t)}`,
      { signal: signal ?? AbortSignal.timeout(8000), headers: { "user-agent": "boutiquehotelscmo.com event radar (send@boutiquehotelscmo.com)", "accept-language": "en" } }).catch(() => null);
    if (!r?.ok) lookupFailed = true;
    const j = (await r?.json().catch(() => [])) as { lat?: string; lon?: string }[] | undefined;
    await new Promise((s) => setTimeout(s, 1100)); // Nominatim: max 1 request per second
    if (j?.[0]?.lat) { const g = { lat: +j[0].lat, lng: +j[0].lon!, key, at: Date.now() }; await ref.set(g); return g; }
  }
  if (!lookupFailed) await ref.set({ lat: 0, lng: 0, key, at: Date.now() });
  return null;
}

/* ---------- event sources ----------
 * Each source returns events with a venue. Sources run when their key is set; ESPN needs none.
 *  - ESPN public scoreboards: NFL, NBA, WNBA, MLB, NHL, MLS, college football and basketball (no key)
 *  - SeatGeek (SEATGEEK_CLIENT_ID, free self-serve) and Ticketmaster (TICKETMASTER_API_KEY), when available
 */
type Raw = Omit<StayEvent, "hotels" | "updatedAt" | "slug" | "lat" | "lng"> & { lat?: number; lng?: number; source: string; venueKey: string; utc?: string };
/** "England" → GB, "Spain" → ES, "USA" → US. */
const ccFromName = (n?: string) => { if (!n) return ""; const c = COUNTRIES.find(([, x]) => x.toLowerCase() === n.toLowerCase())?.[0]; return c || parseCountry(`, ${n}`) || ""; };
const JUNK = /\b(parking|upgrade|vip package|add-?on|gift card|voucher|shuttle|tailgate|test event|premium seating|suite rental|merch)\b/i;
const TZ: Record<string, string> = { IL: "America/Chicago", TX: "America/Chicago", MN: "America/Chicago", WI: "America/Chicago", MO: "America/Chicago", LA: "America/Chicago", TN: "America/Chicago", AL: "America/Chicago", OK: "America/Chicago", KS: "America/Chicago", NE: "America/Chicago", IA: "America/Chicago", AR: "America/Chicago", MS: "America/Chicago", SD: "America/Chicago", ND: "America/Chicago",
  CO: "America/Denver", UT: "America/Denver", NM: "America/Denver", MT: "America/Denver", WY: "America/Denver", ID: "America/Denver", AZ: "America/Phoenix",
  CA: "America/Los_Angeles", WA: "America/Los_Angeles", OR: "America/Los_Angeles", NV: "America/Los_Angeles", AK: "America/Anchorage", HI: "Pacific/Honolulu" };
function localParts(iso: string, state: string) {
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: TZ[state] || "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const g = (t: string) => f.find((x) => x.type === t)?.value || "";
  return { date: `${g("year")}-${g("month")}-${g("day")}`, time: `${g("hour") === "24" ? "00" : g("hour")}:${g("minute")}` };
}
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10).replace(/-/g, "");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const ESPN: [string, string, string][] = [
  ["football", "nfl", "NFL"], ["basketball", "nba", "NBA"], ["basketball", "wnba", "WNBA"], ["baseball", "mlb", "MLB"], ["hockey", "nhl", "NHL"],
  ["soccer", "usa.1", "MLS"], ["football", "college-football", "College football"], ["basketball", "mens-college-basketball", "College basketball"],
  // Worldwide
  ["soccer", "eng.1", "Premier League"], ["soccer", "eng.2", "EFL Championship"], ["soccer", "esp.1", "LaLiga"], ["soccer", "ger.1", "Bundesliga"], ["soccer", "ita.1", "Serie A"],
  ["soccer", "fra.1", "Ligue 1"], ["soccer", "ned.1", "Eredivisie"], ["soccer", "por.1", "Liga Portugal"], ["soccer", "sco.1", "Scottish Premiership"], ["soccer", "tur.1", "Süper Lig"],
  ["soccer", "bel.1", "Belgian Pro League"], ["soccer", "uefa.champions", "Champions League"], ["soccer", "uefa.europa", "Europa League"], ["soccer", "mex.1", "Liga MX"],
  ["soccer", "bra.1", "Brasileirão"], ["soccer", "arg.1", "Argentine Primera"], ["soccer", "jpn.1", "J1 League"], ["soccer", "aus.1", "A-League"], ["soccer", "ksa.1", "Saudi Pro League"],
  ["soccer", "ind.1", "Indian Super League"], ["soccer", "fifa.world", "FIFA World Cup"], ["racing", "f1", "Formula 1"],
];
type EspnEv = { id: string; name: string; date: string; links?: { href?: string; rel?: string[] }[]; status?: { type?: { state?: string; name?: string } };
  competitions?: { venue?: { id?: string; fullName?: string; address?: { city?: string; state?: string; country?: string } }; neutralSite?: boolean }[]; circuit?: { id?: string; fullName?: string; address?: { city?: string; country?: string } } };
/** Which country a league plays in ("" = several countries, always fetched). */
const LEAGUE_CC: Record<string, string> = { "eng.1": "GB", "eng.2": "GB", "sco.1": "GB", "esp.1": "ES", "ger.1": "DE", "ita.1": "IT", "fra.1": "FR", "ned.1": "NL", "por.1": "PT", "tur.1": "TR", "bel.1": "BE",
  "mex.1": "MX", "bra.1": "BR", "arg.1": "AR", "jpn.1": "JP", "aus.1": "AU", "ksa.1": "SA", "ind.1": "IN", "uefa.champions": "", "uefa.europa": "", "fifa.world": "", f1: "", "usa.1": "US|CA" };
async function fromEspn(countries?: Set<string>): Promise<Raw[]> {
  const out: Raw[] = [];
  for (const [sport, league, label] of ESPN) {
    const lc = LEAGUE_CC[league] ?? "US";
    if (countries && lc && !lc.split("|").some((c) => countries.has(c))) continue; // no hotels where this league plays
    // ESPN takes a whole month as dates=YYYYMM (day ranges are refused).
    const months: string[] = [];
    for (let k = 0; k <= Math.ceil(DAYS_AHEAD / 30); k++) { const t = new Date(); t.setUTCDate(1); t.setUTCMonth(t.getUTCMonth() + k); months.push(`${t.getUTCFullYear()}${String(t.getUTCMonth() + 1).padStart(2, "0")}`); }
    for (const month of months) {
      const u = `https://site.api.espn.com/apis/site/v2/sports/${sport}/${league}/scoreboard?dates=${month}${sport === "soccer" || sport === "racing" ? "" : "&limit=1000"}${league === "college-football" ? "&groups=80" : league === "mens-college-basketball" ? "&groups=50" : ""}`;
      const r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0 boutiquehotelscmo event radar" }, signal: AbortSignal.timeout(15000) }).catch(() => null);
      await sleep(300);
      if (!r?.ok) continue;
      const j = (await r.json().catch(() => ({}))) as { events?: EspnEv[] };
      for (const e of j.events || []) {
        const v = e.competitions?.[0]?.venue || e.circuit;
        const addr = (v?.address || {}) as { city?: string; state?: string; country?: string };
        const st = (addr.state || "").toUpperCase();
        const cc = /^[A-Z]{2}$/.test(st) && (!addr.country || /usa|united states/i.test(addr.country)) ? "US" : ccFromName(addr.country);
        const t0 = Date.parse(e.date);
        if (!(t0 > Date.now() + 864e5 && t0 < Date.now() + DAYS_AHEAD * 864e5)) continue;
        if (!v?.fullName || !addr.city || !cc || e.status?.type?.state === "post" || /postponed|canceled/i.test(e.status?.type?.name || "")) continue;
        const { date, time } = cc === "US" && st ? localParts(e.date, st) : { date: "", time: "" };
        out.push({ id: `espn-${e.id}`, name: e.name, date, time, at: Date.parse(e.date), utc: e.date, venue: v.fullName, city: addr.city, state: cc === "US" ? st : "", country: cc, segment: "Sports", genre: label,
          ticketUrl: e.links?.find((l) => l.rel?.includes("summary") || l.rel?.includes("event"))?.href || e.links?.[0]?.href || "", priceMin: null, source: "espn", venueKey: `espn-${v.id || slugify(v.fullName)}` });
      }
    }
  }
  return out;
}

type SgEv = { id: number; title: string; datetime_local: string; datetime_utc: string; url: string; type: string; taxonomies?: { name: string }[]; stats?: { lowest_price?: number | null };
  venue: { id: number; name: string; address?: string; city: string; state: string; country?: string; location?: { lat: number; lon: number } } };
async function fromSeatGeek(points: Geo[], options?: { signal: AbortSignal; pages: number }): Promise<Raw[]> {
  const id = process.env.SEATGEEK_CLIENT_ID; if (!id) return [];
  const out: Raw[] = [];
  const start = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), end = new Date(Date.now() + DAYS_AHEAD * 864e5).toISOString().slice(0, 10);
  for (const g of points) {
    for (let page = 1; page <= (options?.pages ?? 3); page++) {
      const u = `https://api.seatgeek.com/2/events?client_id=${id}&lat=${g.lat}&lon=${g.lng}&range=${RADIUS_MI}mi&datetime_local.gte=${start}&datetime_local.lte=${end}&per_page=100&page=${page}&sort=score.desc`;
      const r = await fetch(u, { signal: options?.signal ?? AbortSignal.timeout(15000) }).catch(() => null); await sleep(400);
      if (!r?.ok) { if (options && page === 1) throw new Error("SeatGeek unavailable"); break; }
      const j = (await r.json().catch(() => ({}))) as { events?: SgEv[] };
      for (const e of j.events || []) {
        if (JUNK.test(e.title) || !e.venue?.location) continue;
        const tax = e.taxonomies?.[e.taxonomies.length - 1]?.name || e.type;
        const seg = /sport|nba|nfl|mlb|nhl|ncaa|mls|soccer|football|baseball|hockey|basketball/i.test(tax) ? "Sports" : /concert|music|festival/i.test(tax) ? "Music" : /theat|broadway|comedy|dance|classical|opera/i.test(tax) ? "Arts & Theatre" : "Miscellaneous";
        out.push({ id: `sg-${e.id}`, name: e.title, date: e.datetime_local.slice(0, 10), time: e.datetime_local.slice(11, 16), at: Date.parse(`${e.datetime_utc}Z`), venue: e.venue.name, venueAddress: e.venue.address,
          city: e.venue.city, state: (e.venue.country || "US") === "US" ? e.venue.state : "", country: e.venue.country || "US", lat: e.venue.location.lat, lng: e.venue.location.lon, segment: seg, genre: ((g) => (/^(nba|nfl|nhl|mlb|mls|ncaa|wnba|ufc|wwe|pga)/i.test(g) ? g.toUpperCase() : g.replace(/\b\w/g, (c) => c.toUpperCase())))(tax.replace(/_/g, " ")), ticketUrl: e.url, priceMin: e.stats?.lowest_price ?? null, source: "seatgeek", venueKey: `sg-${e.venue.id}` });
      }
      if ((j.events || []).length < 100) break;
    }
  }
  return out;
}

type TmEvent = {
  promoter?: { name?: string; description?: string }; promoters?: { name?: string; description?: string }[];
  id: string; name: string; url: string; dates?: { start?: { localDate?: string; localTime?: string; dateTime?: string }; status?: { code?: string } };
  images?: TicketmasterImage[];
  classifications?: { segment?: { name?: string }; genre?: { name?: string } }[]; priceRanges?: { min?: number }[];
  _embedded?: { venues?: { id?: string; name?: string; address?: { line1?: string }; city?: { name?: string }; state?: { stateCode?: string }; country?: { countryCode?: string }; location?: { latitude?: string; longitude?: string } }[] };
};
async function fromTicketmaster(points: Geo[], options?: { signal: AbortSignal; pages: number }): Promise<Raw[]> {
  const key = process.env.TICKETMASTER_API_KEY; if (!key) return [];
  const start = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 19) + "Z", end = new Date(Date.now() + DAYS_AHEAD * 864e5).toISOString().slice(0, 19) + "Z";
  const out: Raw[] = [];
  for (const g of points) {
    for (let page = 0; page < (options?.pages ?? 3); page++) {
      const u = `https://app.ticketmaster.com/discovery/v2/events.json?apikey=${key}&geoPoint=${geohash(g.lat, g.lng)}&radius=${RADIUS_MI}&unit=miles&startDateTime=${start}&endDateTime=${end}&size=100&page=${page}&sort=relevance,desc&includeTBA=no&includeTBD=no`;
      const r = await fetch(u, { signal: options?.signal ?? AbortSignal.timeout(15000) }).catch(() => null); await sleep(250);
      if (!r?.ok) { if (options && page === 0) throw new Error("Ticketmaster unavailable"); break; }
      const j = (await r.json().catch(() => ({}))) as { _embedded?: { events?: TmEvent[] }; page?: { totalPages?: number } };
      for (const e of j._embedded?.events || []) {
        const v = e._embedded?.venues?.[0], st = e.dates?.start, seg = e.classifications?.[0]?.segment?.name || "";
        if (!v?.location?.latitude || !st?.localDate || JUNK.test(e.name) || !["Music", "Sports", "Arts & Theatre", "Miscellaneous"].includes(seg) || /cancel|postpon/i.test(e.dates?.status?.code || "")) continue;
        const genre = e.classifications?.[0]?.genre?.name;
        out.push({ id: `tm-${e.id}`, name: e.name.replace(/\s+/g, " ").trim(), date: st.localDate, time: st.localTime?.slice(0, 5), at: Date.parse(st.dateTime || `${st.localDate}T17:00:00Z`), venue: v.name || "the venue", venueAddress: v.address?.line1,
          city: v.city?.name || "", state: (v.country?.countryCode || "US") === "US" ? v.state?.stateCode || "" : "", country: v.country?.countryCode || "US", lat: +v.location.latitude, lng: +v.location.longitude!, segment: seg, genre: genre && genre !== "Undefined" ? genre : undefined, ticketUrl: e.url, priceMin: e.priceRanges?.[0]?.min ?? null, source: "ticketmaster", venueKey: `tm-${v.id}`,
          organizer: e.promoter?.name || e.promoters?.[0]?.name,
          contactEmail: (e.promoter?.description || e.promoters?.[0]?.description || "").match(/\b(?:partnerships?|events?|sponsorships?|info|contact|marketing|groups)@[\w.-]+\.[a-z]{2,}\b/i)?.[0],
          artwork: ticketmasterArtwork(e.images, e.url) });
      }
      if ((j.page?.totalPages || 0) <= page + 1) break;
    }
  }
  return out;
}

/** Venues without coordinates (ESPN): look them up once and keep them. */
async function placeVenues(raws: Raw[], near: Geo[], budget = 120) {
  const d = (await db())!;
  const need = new Map<string, Raw>();
  for (const r of raws) if (r.lat == null && !need.has(r.venueKey)) need.set(r.venueKey, r);
  const cache = new Map<string, { lat: number; lng: number } | null>();
  const keys = [...need.keys()];
  for (let i = 0; i < keys.length; i += 30) {
    const snaps = await d.getAll(...keys.slice(i, i + 30).map((k) => d.collection("venueGeo").doc(k.replace(/\//g, "-"))));
    snaps.forEach((s, n) => { if (s.exists) { const v = s.data() as { lat: number; lng: number }; cache.set(keys[i + n], v.lat ? v : null); } });
  }
  // Only look up venues in a city that has (or is near) one of our hotels; ~1 per second, capped per run.
  const nearCity = (r: Raw) => near.some((g) => (g.country || "US") === (r.country || "US") && ((r.country || "US") !== "US" || g.state === r.state));
  for (const [k, r] of need) {
    if (cache.has(k) || budget <= 0 || !nearCity(r)) continue;
    budget--;
    const q = [r.venue, r.city, r.state, countryName(r.country || "US")].filter(Boolean).join(", ");
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=${(r.country || "US").toLowerCase()}&q=${encodeURIComponent(q)}`, { headers: { "user-agent": "boutiquehotelscmo.com event radar (send@boutiquehotelscmo.com)" } }).catch(() => null);
    const j = (await res?.json().catch(() => [])) as { lat?: string; lon?: string }[] | undefined;
    await sleep(1100);
    const v = j?.[0]?.lat ? { lat: +j[0].lat, lng: +j[0].lon! } : null;
    cache.set(k, v);
    await d.collection("venueGeo").doc(k.replace(/\//g, "-")).set(v ? { ...v, q } : { lat: 0, lng: 0, q });
  }
  for (const r of raws) if (r.lat == null) { const v = cache.get(r.venueKey); if (v) { r.lat = v.lat; r.lng = v.lng; } }
  // Local date and time at the venue, from its coordinates (works in every country).
  for (const r of raws) if (!r.date && r.lat != null && r.utc) {
    try {
      const f = new Intl.DateTimeFormat("en-CA", { timeZone: tzlookup(r.lat, r.lng!), year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(r.utc));
      const g = (t: string) => f.find((x) => x.type === t)?.value || "";
      r.date = `${g("year")}-${g("month")}-${g("day")}`; r.time = `${g("hour") === "24" ? "00" : g("hour")}:${g("minute")}`;
    } catch { r.date = r.utc.slice(0, 10); }
  }
}

/** The daily run: locate hotels, gather events from every source, attach nearby hotels, publish. */
export async function runEventRadar(force = false) {
  const d = await db();
  if (!d) return { skipped: "no db" };
  const state = d.collection("system").doc("eventRadar");
  const last = ((await state.get()).data() as { at?: number } | undefined)?.at || 0;
  const cur = ((await state.get()).data() || {}) as { running?: number };
  if (cur.running && Date.now() - cur.running < (force ? 4 : 15) * 60_000) return { skipped: "already running" };
  if (!force && Date.now() - last < 20 * 3600_000) return { skipped: "ran recently" };
  await state.set({ running: Date.now() }, { merge: true });

  // Strict read: if the database is unavailable, stop here rather than treat it as "no hotels" and clear every event.
  const listings = await publishedListingsStrict();
  const hotels: (Geo & { slug: string; city: string; state: string; country: string })[] = [];
  for (const l of listings) { const g = await geoFor(l).catch(() => null); if (g) hotels.push({ ...g, slug: l.slug, city: l.town, state: l.state, country: l.country || "US" }); }
  // Top spot on nearby event pages is a Pro feature (the free pilot includes every feature).
  const featured = new Set<string>();
  for (const l of listings) { const p = await planOf(l.uid).catch(() => "expired"); if (p === "pro" || p === "trial") featured.add(l.slug); }

  // Search points: hotels closer than 8 miles share one.
  const points: Geo[] = [];
  for (const h of hotels) if (!points.some((p) => miles(p, h) < 8)) points.push(h);
  const discoveryPoints = DISCOVERY_MARKETS.filter((market) => !points.some((point) => miles(point, market) < 8));
  const counts: Record<string, number> = {};
  const raws: Raw[] = [];
  for (const [name, fn] of [["espn", () => hotels.length ? fromEspn(new Set(hotels.map((h) => h.country))) : Promise.resolve([])], ["seatgeek", () => fromSeatGeek(points)], ["ticketmaster", () => fromTicketmaster([...points, ...discoveryPoints])]] as [string, () => Promise<Raw[]>][]) {
    try { const r = await fn(); counts[name] = r.length; raws.push(...r); } catch (e) { counts[name] = -1; console.error("events", name, (e as Error).message); }
  }
  await placeVenues(raws, hotels);

  // Merge the same show across sources. Keep the date even when a long name reaches the slug limit.
  const found = new Map<string, Raw & { near: Map<string, number>; market?: string }>();
  for (const r of raws) {
    if (r.lat == null || r.lng == null || !r.date || !r.city || !Number.isFinite(r.at) || r.at <= Date.now()) continue;
    const coords = { lat: r.lat, lng: r.lng };
    const market = DISCOVERY_MARKETS.find((item) => item.country === (r.country || "US") && miles(item, coords) <= RADIUS_MI);
    const nearby = hotels.map((h) => ({ slug: h.slug, mi: miles(h, coords) })).filter(({ mi }) => mi <= RADIUS_MI);
    if (!nearby.length && !(market && /^https?:\/\//i.test(r.ticketUrl))) continue;
    const legacySlug = slugify(`${r.name} ${r.venue} ${r.date}`);
    const slug = legacySlug.endsWith(`-${r.date}`) ? legacySlug : `${slugify(`${r.name} ${r.venue}`)}-${r.date}`;
    const cur = found.get(slug) || { ...r, near: new Map<string, number>(), market: market?.city };
    if (r.source !== "espn" && cur.source === "espn") Object.assign(cur, r);
    if (!cur.artwork && r.artwork) cur.artwork = r.artwork;
    if (!cur.organizer && r.organizer) {
      cur.organizer = r.organizer;
      cur.contactEmail = r.contactEmail;
      cur.organizerUrl = r.ticketUrl;
    }
    nearby.forEach(({ slug, mi }) => cur.near.set(slug, Math.round(mi * 10) / 10));
    found.set(slug, cur);
  }
  if (!found.size) {
    await state.set({ running: 0, hotels: listings.length, sources: counts }, { merge: true });
    return { skipped: "no current events returned by the sources", sources: counts };
  }

  const perHotel = new Map<string, number>();
  const perMarket = new Map<string, number>();
  const sorted = [...found.entries()].sort((a, b) => a[1].at - b[1].at);
  let batch = d.batch(), inBatch = 0, n = 0;
  const all: StayEvent[] = [];
  for (const [slug, e] of sorted) {
    const near = [...e.near].sort((a, b) => Number(featured.has(b[0])) - Number(featured.has(a[0])) || a[1] - b[1]).filter(([s]) => (perHotel.get(s) || 0) < 300).slice(0, MAX_HOTELS_PER_EVENT);
    if (!near.length) {
      if (!e.market) continue;
      const total = perMarket.get(e.market) || 0;
      if (total >= DISCOVERY_EVENTS_PER_CITY) continue;
      perMarket.set(e.market, total + 1);
    }
    near.forEach(([s]) => perHotel.set(s, (perHotel.get(s) || 0) + 1));
    const doc: StayEvent = { id: e.id, slug, name: e.name, date: e.date, time: e.time, at: e.at, venue: e.venue, venueAddress: e.venueAddress, city: e.city, state: e.state, country: e.country || "US",
      organizer: e.organizer, contactEmail: e.contactEmail, organizerUrl: e.organizerUrl,
      lat: e.lat!, lng: e.lng!, segment: e.segment, genre: e.genre, ticketUrl: e.ticketUrl, priceMin: e.priceMin ?? null, source: e.source, artwork: e.artwork,
      hotels: near.map(([s, mi]) => ({ slug: s, miles: mi, ...(featured.has(s) ? { featured: true } : {}) })), updatedAt: Date.now() };
    batch.set(d.collection("events").doc(slug), JSON.parse(JSON.stringify(doc)));
    all.push(doc);
    n++;
    if (++inBatch >= 400) { await batch.commit(); batch = d.batch(); inBatch = 0; }
  }
  if (inBatch) await batch.commit();

  // Remove events outside the refreshed hotel and discovery inventory.
  const written = new Set(all.map((event) => event.slug));
  const stale = (await d.collection("events").select("at").get()).docs.filter((x) => (x.get("at") as number) < Date.now() - 2 * 864e5 || !written.has(x.id));
  for (let i = 0; i < stale.length; i += 400) { const gone = d.batch(); stale.slice(i, i + 400).forEach((x) => gone.delete(x.ref)); await gone.commit(); }

  // The site reads events from a few bundled documents instead of one read per event (keeps us inside the free daily quota).
  await writeIndex(d, all);

  await state.set({ at: Date.now(), running: 0, hotels: listings.length, located: hotels.length, sources: counts, events: n }, { merge: true });
  revalidateTag(EVENTS_TAG, "max");
  return { hotels: listings.length, located: hotels.length, sources: counts, events: n };
}

/* ---------- public reads ---------- */
const INDEX_CHUNK = 250;
async function writeIndex(d: NonNullable<Awaited<ReturnType<typeof db>>>, all: StayEvent[]) {
  const chunks = Math.ceil(all.length / INDEX_CHUNK);
  const b = d.batch();
  for (let i = 0; i < chunks; i++) b.set(d.collection("eventsIndex").doc(String(i)), { i, at: Date.now(), events: JSON.parse(JSON.stringify(all.slice(i * INDEX_CHUNK, (i + 1) * INDEX_CHUNK))) });
  const old = await d.collection("eventsIndex").select().get();
  old.docs.filter((x) => Number(x.id) >= chunks).forEach((x) => b.delete(x.ref));
  await b.commit();
}

const upcomingEventsCached = unstable_cache(async (): Promise<StayEvent[]> => {
  const d = await db(); if (!d) return [] as StayEvent[];
  const idx = await d.collection("eventsIndex").get(); // a handful of reads for every event
  let list: StayEvent[];
  if (idx.size) list = idx.docs.sort((a, b) => Number(a.id) - Number(b.id)).flatMap((x) => (x.get("events") as StayEvent[]) || []);
  else { // first run before any index exists
    const snap = await d.collection("events").where("at", ">=", Date.now() - 864e5).orderBy("at").limit(1000).get();
    list = snap.docs.map((x) => x.data() as StayEvent);
    await writeIndex(d, list).catch(() => undefined);
  }
  return list.filter((e) => e.at >= Date.now() - 864e5).sort((a, b) => a.at - b.at);
}, ["events-upcoming-v2"], { revalidate: 6 * 3600, tags: [EVENTS_TAG] });

// One event comes out of the bundled list, so it costs no extra read.
const eventBySlugCached = async (slug: string) => {
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  const events = await upcomingEventsCached();
  return events.find((event) => event.slug === slug) || events.find((event) =>
    slugify(`${event.name} ${event.venue} ${event.date}`) === slug,
  ) || null;
};

export const upcomingEvents = (): Promise<StayEvent[]> => safeRead(() => upcomingEventsCached(), [] as StayEvent[]);
export const eventBySlug = (slug: string): Promise<StayEvent | null> => safeRead(() => eventBySlugCached(slug), null as StayEvent | null);
export const eventsForHotel = async (slug: string, n = 6) => (await upcomingEvents()).filter((e) => e.at > Date.now() && e.hotels.some((h) => h.slug === slug)).slice(0, n);

const eventKey = ({ name, date, venue }: { name: string; date: string; venue: string }) =>
  slugify(name) + "|" + date + "|" + slugify(venue);

function studioEntry(event: Raw | StayEvent, distance: number | null, publicSlug?: string): StudioEvent {
  const { name, date, venue, at, city, segment } = event;
  return { name, date, venue, at, city, segment, time: event.time || null, country: event.country || "US", miles: distance,
    ...(event.organizer && { organizer: event.organizer }), ...(event.contactEmail && { contactEmail: event.contactEmail }),
    ...(/^https:\/\//i.test(event.organizerUrl || event.ticketUrl) && { ticketUrl: event.organizerUrl || event.ticketUrl }),
    slug: publicSlug || event.id, ...(publicSlug ? { publicSlug } : {}) };
}

export async function studioEventFeed(listing: Partial<Listing>, run?: SetupEventRun) {
  const slug = listing.published ? listing.slug : undefined;
  const linked = slug ? await eventsForHotel(slug, 1000) : [];
  const scan = setupEventStatus(listing, run);
  const saved = scan.state === "found" ? scan.entries ?? scan.sample.map((event) => ({
    ...event, slug: eventKey(event), at: Date.parse(event.date + "T23:59:59Z"), time: null, city: listing.town || "",
    country: listing.country || "US", segment: "Event", miles: null,
  })) : [];
  const now = Date.now();
  const rows = new Map<string, StudioEvent>();
  for (const entry of saved) if (entry.at > now) rows.set(eventKey(entry), entry);
  const legacyCount = scan.state === "found" && !scan.entries && rows.size > 0 ? scan.count : 0;
  for (const entry of linked) rows.set(eventKey(entry), studioEntry(entry, entry.hotels.find((hotel) => hotel.slug === slug)?.miles ?? null, entry.slug));
  const events = [...rows.values()].sort((a, b) => a.at - b.at);
  const count = Math.max(events.length, legacyCount);
  return {
    events, count, linkedCount: linked.length,
    state: count ? "found" as const : scan.state === "found" ? "empty" as const : scan.state,
  };
}

/** Search around one property during setup, without publishing its draft or re-running the site-wide index. */
export async function findSetupEvents(listing: Listing): Promise<SetupEventResult> {
  const [location, indexed] = await Promise.allSettled([geoFor(listing, AbortSignal.timeout(9000)), upcomingEventsCached()]);
  const geo = location.status === "fulfilled" ? location.value : null;
  const known = indexed.status === "fulfilled" ? indexed.value : [];
  const providers = geo ? [
    ...(process.env.TICKETMASTER_API_KEY ? [fromTicketmaster([geo], { signal: AbortSignal.timeout(12_000), pages: 3 })] : []),
    ...(process.env.SEATGEEK_CLIENT_ID ? [fromSeatGeek([geo], { signal: AbortSignal.timeout(12_000), pages: 3 })] : []),
  ] : [];
  const searches = await Promise.allSettled(providers);
  const nearby = known.filter((event) => geo
    ? (event.country || "US") === (listing.country || "US") && miles(geo, event) <= RADIUS_MI
    : event.hotels.some((hotel) => hotel.slug === listing.slug));
  const additions = searches.flatMap((result) => result.status === "fulfilled" ? result.value : []).filter((event) =>
    geo && event.lat != null && event.lng != null && miles(geo, { lat: event.lat, lng: event.lng }) <= RADIUS_MI);
  const unique = new Map<string, StudioEvent>();
  for (const event of [...nearby, ...additions]) {
    if (!event.date || !(event.at > Date.now())) continue;
    const distance = geo && event.lat != null && event.lng != null ? Math.round(miles(geo, { lat: event.lat, lng: event.lng }) * 10) / 10 : null;
    unique.set(eventKey(event), studioEntry(event, distance));
  }
  const entries = [...unique.values()].sort((a, b) => a.at - b.at).slice(0, 600);
  const sample = entries.slice(0, 2).map(({ name, date, venue }) => ({ name, date, venue }));
  const checked = !!geo && (indexed.status === "fulfilled" || searches.some((result) => result.status === "fulfilled"));
  return { state: entries.length ? "found" : checked ? "empty" : "unavailable", count: entries.length, sample, entries };
}

/** Diagnostics: what each source finds around a point, without saving anything. */
export async function previewSources(lat: number, lng: number) {
  const g: Geo & { city: string; state: string } = { lat, lng, city: "x", state: "" };
  const out: Record<string, unknown> = {};
  for (const [name, fn] of [["espn", () => fromEspn()], ["seatgeek", () => fromSeatGeek([g])], ["ticketmaster", () => fromTicketmaster([g])]] as [string, () => Promise<Raw[]>][]) {
    const t = Date.now();
    try {
      const raws = await fn();
      if (name === "espn") {
        // Only venues in the same city area matter; locate a few to prove the path works.
        const close = raws.filter((r) => r.lat == null);
        const sample = [...new Map(close.map((r) => [r.venueKey, r])).values()].slice(0, 400);
        const d = await db();
        if (d) for (const r of sample) { const s = await d.collection("venueGeo").doc(r.venueKey.replace(/\//g, "-")).get(); if (s.exists) { const v = s.data() as { lat: number; lng: number }; if (v.lat) { r.lat = v.lat; r.lng = v.lng; } } }
      }
      const near = raws.filter((r) => r.lat != null && miles(g, { lat: r.lat, lng: r.lng! }) <= RADIUS_MI);
      out[name] = { total: raws.length, nearby: near.length, ms: Date.now() - t, sample: near.slice(0, 5).map((r) => `${r.date} ${r.time || ""} · ${r.name} · ${r.venue}`) };
    } catch (e) { out[name] = { error: (e as Error).message }; }
  }
  return out;
}
