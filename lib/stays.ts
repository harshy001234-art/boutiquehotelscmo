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
  state: string; // two-letter code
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

/** What a page needs before it can go live, so every published page is useful. */
export function publishProblems(l: Partial<Listing>) {
  const out: string[] = [];
  if (!l.name?.trim()) out.push("Add your hotel's name.");
  if (!l.town?.trim() || !l.state) out.push("Add your town and state.");
  if ((l.description || "").trim().length < 200) out.push("Write a description of at least 200 characters, in your own words.");
  if ((l.photos || []).length < 3) out.push("Add at least 3 photos of your own.");
  if (!(l.collections || []).length) out.push("Pick at least one kind of stay.");
  return out;
}

export const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
