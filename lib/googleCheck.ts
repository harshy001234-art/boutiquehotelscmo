/**
 * Google visibility check for one hotel: what we can verify automatically from the hotel's own website
 * and booking link, plus a ready-made schema.org block when the site has none.
 */
import { scrapeHotelSite } from "./autoPage";
import { getOwn } from "./staysServer";
import { countryName, isUS, type Listing } from "./stays";

/** Booking engines we recognise from the booking link. `google`: listed in Google's connectivity partner directory when we checked. */
const ENGINES: { re: RegExp; name: string; google?: boolean; help?: string }[] = [
  { re: /cloudbeds\.com/i, name: "Cloudbeds" }, { re: /siteminder|thebookingbutton|direct-book\.com/i, name: "SiteMinder" },
  { re: /littlehotelier/i, name: "Little Hotelier" }, { re: /mews\.(com|li)/i, name: "Mews" }, { re: /synxis|travelclick|ihotelier/i, name: "Sabre SynXis / iHotelier" },
  { re: /eviivo/i, name: "eviivo", google: true }, { re: /beds24/i, name: "Beds24", google: true }, { re: /d-edge|availpro|reservit/i, name: "D-Edge", google: true },
  { re: /wix\.com|wixhotels/i, name: "Wix Hotels", google: true }, { re: /openhotel/i, name: "OpenHotel", google: true },
  { re: /thinkreservations/i, name: "ThinkReservations" }, { re: /resnexus/i, name: "ResNexus" }, { re: /webrezpro/i, name: "WebRezPro" },
  { re: /guesty/i, name: "Guesty" }, { re: /lodgify/i, name: "Lodgify" }, { re: /hotelrunner/i, name: "HotelRunner" }, { re: /staah/i, name: "STAAH" },
  { re: /simplebooking|simplotel|ezee|yanolja/i, name: "eZee / Simplotel" }, { re: /booking\.com/i, name: "Booking.com (an OTA, not your own engine)" },
];

export type Check = { id: string; ok: boolean | null; title: string; detail: string };

export function hotelSchema(l: Partial<Listing>, website: string) {
  return {
    "@context": "https://schema.org", "@type": "Hotel", name: l.name, url: website,
    ...(l.description ? { description: ((p) => (p.length <= 300 ? p : p.slice(0, 300).replace(/[^.!?]*$/, "").trim() || p.slice(0, 297) + "…"))(l.description.split(/\n+/)[0]) } : {}),
    address: { "@type": "PostalAddress", ...(l.address ? { streetAddress: l.address } : {}), addressLocality: l.town, ...(isUS(l) && l.state ? { addressRegion: l.state } : {}), addressCountry: l.country || "US" },
    ...(l.priceFrom ? { priceRange: `From $${l.priceFrom}` } : {}),
    ...(l.amenities?.length ? { amenityFeature: l.amenities.map((a) => ({ "@type": "LocationFeatureSpecification", name: a, value: true })) } : {}),
    ...(l.policies?.checkIn ? { checkinTime: l.policies.checkIn } : {}), ...(l.policies?.checkOut ? { checkoutTime: l.policies.checkOut } : {}),
  };
}

export async function googleCheck(uid: string) {
  const { listing: l } = await getOwn(uid);
  const website = l.website || "";
  const checks: Check[] = [];
  let siteHasSchema = false, siteOk: boolean | null = null, title = "", desc = "";
  if (website) {
    try {
      const s = await scrapeHotelSite(website, l.town || "");
      siteOk = s.via === "site";
      siteHasSchema = !!(s.address || s.town || s.priceFrom);
      title = s.tagline; desc = s.description.split("\n")[0] || "";
    } catch { siteOk = false; }
  }
  checks.push({ id: "website", ok: website ? siteOk : false, title: "Your website loads for Google",
    detail: !website ? "Add your website on Hotel page." : siteOk ? "Your homepage opened normally." : "Your site blocked our check (a bot wall such as Cloudflare). Google's crawler is usually allowed, but check Search Console if your pages are missing from Google." });
  checks.push({ id: "schema", ok: website ? siteHasSchema : null, title: "Hotel details are marked up for Google",
    detail: siteHasSchema ? "Your site already tells Google your address and hotel details (schema.org)." : "Google reads a small code block to understand your hotel. Copy the one below into your website's <head>, or send it to your web person." });
  checks.push({ id: "meta", ok: website ? !!desc : null, title: "Your homepage has a description", detail: desc ? `“${desc.slice(0, 140)}${desc.length > 140 ? "…" : ""}”` : "Add a meta description: one or two sentences Google can show under your name." });

  const booking = l.bookingUrl || "";
  const engine = ENGINES.find((e) => e.re.test(booking));
  checks.push({ id: "booking", ok: booking ? !/booking\.com/i.test(booking) : false, title: "You have your own booking engine",
    detail: !booking ? "Add your booking link on Hotel page. Without one, Google can't send travellers to book with you directly." : engine ? `We see ${engine.name}.` : "We found your booking link." });
  checks.push({ id: "engine", ok: null, title: "Your booking engine sends your rates to Google",
    detail: engine?.google ? `${engine.name} is in Google's list of connectivity partners. Ask them to switch on Google free booking links for your hotel.` : engine ? `Ask ${engine.name} whether they connect hotels to Google free booking links. If not, Google's partner directory lists providers that do.` : "Ask your booking engine provider to connect you to Google free booking links. Google's partner directory lists providers that do." });
  checks.push({ id: "stays", ok: !!l.published, title: "Listed on boutiquehotelscmo Stays", detail: l.published ? "Your page is live and linked from event pages near you." : "Publish your free hotel page." });

  const region = isUS(l) ? l.state || "" : countryName(l.country);
  const place = [l.name, l.town && !(l.name || "").toLowerCase().includes(l.town.toLowerCase()) ? l.town : "", region].filter(Boolean).join(", ");
  return { website, booking, engine: engine?.name || null, engineOnGoogle: !!engine?.google, place, checks, schema: siteHasSchema ? null : hotelSchema(l, website), title };
}
