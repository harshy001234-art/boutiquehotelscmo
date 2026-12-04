/**
 * Stays: the traveller-facing side. Each subscribing hotel can publish one page at /stays/hotel/{slug}.
 * Only real, owner-published hotels are shown; nothing is scraped or invented.
 */
export type ListingRoom = { label: string; detail?: string; price?: number | null };
export type Listing = {
  slug: string;
  uid: string;
  name: string;
  town: string;
  state: string; // two-letter US state code; empty outside the US
  /** ISO 3166 country code; missing on older pages means "US". */
  country?: string;
  area?: string; // e.g. "Hudson Valley"
  address?: string;
  tagline: string;
  description: string;
  photos: { id: string; alt: string; v: number }[];
  collections: string[];
  amenities: string[];
  priceFrom?: number | null;
  bookingUrl?: string;
  website?: string;
  rooms: ListingRoom[];
  policies: { checkIn?: string; checkOut?: string; cancellation?: string; pets?: string; parking?: string; breakfast?: string };
  /** Longer, original writing by the hotel: what makes the page genuinely useful (and rank). */
  highlights?: string[];
  sections?: Partial<Record<SectionId, string>>;
  nearby?: { name: string; distance: string }[];
  faqs?: { q: string; a: string }[];
  color?: string;
  published: boolean;
  createdAt: number;
  updatedAt: number;
  publishedAt?: number;
};

export type SectionId = "rooms" | "food" | "area" | "gettingHere" | "bestTime";
export const SECTIONS: { id: SectionId; title: string; hint: string }[] = [
  { id: "rooms", title: "The rooms", hint: "How many rooms, how they differ, beds, views, bathrooms, what's in every room." },
  { id: "food", title: "Food and drink", hint: "Breakfast, your restaurant or bar, local places you send guests." },
  { id: "area", title: "The neighborhood", hint: "What the area is like and what guests do: walks, shops, beaches, wineries." },
  { id: "gettingHere", title: "Getting here", hint: "Nearest airports and stations, drive times from big cities, parking." },
  { id: "bestTime", title: "When to visit", hint: "Seasons, events and what each time of year is like at your hotel." },
];

/** Words of original writing on a page: a guide for hotels, not a ranking promise. */
export function contentWords(l: Partial<Listing>) {
  const text = [l.tagline, l.description, ...(l.highlights || []), ...Object.values(l.sections || {}), ...(l.nearby || []).map((n) => n.name), ...(l.faqs || []).flatMap((f) => [f.q, f.a])].join(" ");
  return text.split(/\s+/).filter((w) => /[A-Za-z]/.test(w)).length;
}

export const STATES: [string, string][] = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"], ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "Washington, D.C."],
  ["FL", "Florida"], ["GA", "Georgia"], ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"],
  ["ME", "Maine"], ["MD", "Maryland"], ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"],
  ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"],
  ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"], ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"],
  ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
];
export const stateName = (code: string) => STATES.find(([c]) => c === code)?.[1] || code;
export const stateSlug = (code: string) => stateName(code).toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
export const stateFromSlug = (slug: string) => STATES.find(([c]) => stateSlug(c) === slug)?.[0] || null;
/** Where we start: the most-searched boutique-hotel market, listed first everywhere. */
export const FOCUS_STATES = ["NY", "CA", "FL", "VT", "MA", "SC"];

export const COLLECTIONS: { id: string; label: string; blurb: string }[] = [
  { id: "romantic", label: "Romantic escapes", blurb: "Quiet rooms, good dinners, time for two." },
  { id: "mountain", label: "Mountain retreats", blurb: "Trails, views and a fire at night." },
  { id: "beach", label: "By the water", blurb: "Beaches, lakes and harbour towns." },
  { id: "city", label: "City hideaways", blurb: "Small hotels in the middle of it all." },
  { id: "historic", label: "Historic stays", blurb: "Old buildings with stories to tell." },
  { id: "pet-friendly", label: "Pet-friendly", blurb: "Bring the dog. They're welcome too." },
  { id: "wine", label: "Wine country", blurb: "Vineyards, tastings and long lunches." },
  { id: "spa", label: "Spa and wellness", blurb: "Treatments, soaking tubs, slow mornings." },
  { id: "family", label: "Family-friendly", blurb: "Room for everyone and things to do." },
  { id: "weddings", label: "Weddings and events", blurb: "Places to gather and celebrate." },
];
export const AMENITIES = ["Free parking", "EV charging", "Breakfast included", "Restaurant", "Bar", "Pool", "Hot tub", "Spa", "Fitness room", "Fireplaces", "Free Wi-Fi", "Pets allowed", "Adults only", "Accessible rooms", "Event space", "Meeting room", "Airport transfer", "Bikes", "Kitchenettes", "Garden"];

export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
export const photoUrl = (slug: string, p: { id: string; v: number }) => `/stays/img/${slug}/${p.id}?v=${p.v}`;
export const MIN_HOTEL_PHOTOS = 3;

/** What a page needs before it can go live, so every published page is useful. */
export function publishProblems(l: Partial<Listing>) {
  const out: string[] = [];
  const cc = l.country || "US";
  if (!l.name?.trim()) out.push("Add your hotel's name.");
  if (!l.town?.trim() || (cc === "US" ? !l.state : !COUNTRY_CODES.includes(cc))) out.push(cc === "US" ? "Add your town and state." : "Add your town and country.");
  if ((l.description || "").trim().length < 200) out.push("Write a description of at least 200 characters, in your own words.");
  if ((l.photos || []).length < MIN_HOTEL_PHOTOS) out.push("Add at least 3 property photos.");
  if (!(l.collections || []).length) out.push("Pick at least one kind of stay.");
  return out;
}

export const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;


/* ---------- Worldwide: countries ---------- */
export const COUNTRY_CODES = "US CA MX GB IE FR IT ES PT DE NL BE LU CH AT DK NO SE FI IS PL CZ SK HU SI HR BA RS ME MK AL GR CY MT TR RO BG MD UA EE LV LT GE AM AZ IN LK NP BT BD MV PK AE SA QA BH OM KW JO IL EG MA TN ZA KE TZ UG RW ET NA BW ZW ZM MU SC MG GH NG SN CI CV TH VN KH LA MY SG ID PH JP KR TW HK MO CN MN AU NZ FJ PF NC BR AR CL PE CO EC UY PY BO VE CR PA GT BZ HN NI SV DO JM BS BB TT CU PR LC AG KN VC GD AW CW TC KY BM VG VI".split(" ");
const dn = (() => { try { return new Intl.DisplayNames(["en"], { type: "region" }); } catch { return null; } })();
export const countryName = (cc?: string) => (cc ? (cc === "US" ? "United States" : dn?.of(cc) || cc) : "");
export const COUNTRIES: [string, string][] = COUNTRY_CODES.map((c) => [c, countryName(c)] as [string, string]).sort((a, b) => (a[0] === "US" ? -1 : b[0] === "US" ? 1 : a[1].localeCompare(b[1])));
export const countrySlug = (cc: string) => countryName(cc).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, "and").replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
export const countryFromSlug = (slug: string) => COUNTRY_CODES.find((c) => countrySlug(c) === slug) || null;
const ALIASES: Record<string, string> = { usa: "US", "u.s.": "US", "u.s.a.": "US", america: "US", uk: "GB", england: "GB", scotland: "GB", wales: "GB", britain: "GB", "great britain": "GB", uae: "AE", dubai: "AE", holland: "NL", "south korea": "KR", korea: "KR", "czech republic": "CZ", turkiye: "TR", bali: "ID" };
/** Country from free text like "Jaipur, India", "Lisbon, PT" or "Stowe, VT" (US state means US). */
export function parseCountry(text: string): string {
  const t = ` ${text.toLowerCase()} `;
  for (const [a, c] of Object.entries(ALIASES)) if (new RegExp(`[\\s,]${a.replace(/\./g, "\\.")}[\\s,.]`).test(t)) return c;
  for (const [c, n] of COUNTRIES) if (c !== "US" && t.includes(` ${n.toLowerCase()}`)) return c;
  const last = text.split(",").pop()?.trim() || "";
  if (/^[A-Za-z]{2}$/.test(last)) { const up = last.toUpperCase(); if (STATES.some(([s]) => s === up)) return "US"; if (COUNTRY_CODES.includes(up)) return up; }
  if (STATES.some(([, n]) => t.includes(` ${n.toLowerCase()}`)) || /united states/.test(t)) return "US";
  return "";
}
export const isUS = (l: { country?: string }) => !l.country || l.country === "US";
/** "Stowe, Vermont" or "Jaipur, India". */
/** "New York, NY" in the US (never "New York, New York"), "Lisbon, Portugal" elsewhere. */
export const placeName = (l: { town: string; state?: string; country?: string }) => {
  const region = isUS(l) ? (l.state || "") : countryName(l.country);
  if (!region) return l.town;
  if (isUS(l)) return `${l.town}, ${l.state}`;
  return l.town.trim().toLowerCase() === region.toLowerCase() ? l.town : `${l.town}, ${region}`;
};
export const regionName = (l: { state?: string; country?: string }) => (isUS(l) ? stateName(l.state || "") : countryName(l.country));
export const regionHref = (l: { state?: string; country?: string }) => (isUS(l) ? `/stays/${stateSlug(l.state || "")}` : `/stays/in/${countrySlug(l.country!)}`);
export const sameRegion = (a: { state?: string; country?: string }, b: { state?: string; country?: string }) => (isUS(a) && isUS(b) ? a.state === b.state : (a.country || "US") === (b.country || "US"));

/** Distances in the local unit: miles in the US and UK, kilometres elsewhere. */
export const usesMiles = (cc?: string) => !cc || cc === "US" || cc === "GB" || cc === "LR" || cc === "MM";
export const dist = (mi: number, cc?: string) => (usesMiles(cc) ? `${mi} ${mi === 1 ? "mile" : "miles"}` : `${Math.round(mi * 1.609 * 10) / 10} km`);
export const distShort = (mi: number, cc?: string) => (usesMiles(cc) ? (mi < 1 ? `${mi} mi` : `${mi} mi`) : `${Math.round(mi * 1.609 * 10) / 10} km`);

/** "Ambassador Theatre - New York" → "Ambassador Theatre": the city is said once, elsewhere on the page. */
export const noCity = (t: string, city?: string) => (city ? t.replace(new RegExp(`\\s+[-–—]\\s+${city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"), "").trim() || t : t);
