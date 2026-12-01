/** Room types and prices from the hotel setup: the one place replies and estimates read from. */
import type { HotelKB, RoomType } from "./profile";

export const CURRENCIES = [["USD", "$"], ["EUR", "€"], ["GBP", "£"], ["INR", "₹"], ["AUD", "A$"], ["CAD", "C$"], ["AED", "AED "], ["CHF", "CHF "], ["JPY", "¥"], ["SGD", "S$"], ["NZD", "NZ$"], ["MXN", "MX$"], ["ZAR", "R "], ["THB", "฿"], ["IDR", "Rp "]] as const;
const SYM: Record<string, string> = Object.fromEntries(CURRENCIES);

/** Sensible default currency from the hotel's country. */
export function currencyFor(country?: string) {
  const c = (country || "US").toUpperCase();
  const map: Record<string, string> = { US: "USD", GB: "GBP", UK: "GBP", IN: "INR", AU: "AUD", CA: "CAD", AE: "AED", CH: "CHF", JP: "JPY", SG: "SGD", NZ: "NZD", MX: "MXN", ZA: "ZAR", TH: "THB", ID: "IDR" };
  const euro = ["FR", "DE", "IT", "ES", "PT", "NL", "BE", "AT", "IE", "GR", "FI", "LU", "MT", "CY", "SI", "SK", "EE", "LV", "LT", "HR"];
  return map[c] || (euro.includes(c) ? "EUR" : "USD");
}

export const sym = (cur?: string) => SYM[(cur || "USD").toUpperCase()] ?? `${cur} `;
export const fmtMoney = (n: number, cur?: string) => `${sym(cur)}${Math.round(n).toLocaleString("en-US")}`;

/** "Garden King, sleeps 2, from $240" → { name, sleeps, price }. */
export function parseRoomLine(line: string): RoomType | null {
  const t = line.trim();
  if (!t) return null;
  const price = t.match(/(?:[$€£₹¥]|usd|eur|gbp|inr)\s?([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s?(?:usd|eur|gbp|inr)/i);
  const sleeps = t.match(/sleeps\s+(\d{1,2})|(\d{1,2})\s+(?:guests|people|adults)/i);
  const name = t.split(/\s*[,|·–—-]\s*/)[0].replace(/\bfrom\b.*$/i, "").trim();
  return name ? { name, sleeps: sleeps ? Number(sleeps[1] || sleeps[2]) : null, price: price ? Number((price[1] || price[2]).replace(/,/g, "")) : null } : null;
}

/** The hotel's room list: the structured one, else the older free text. */
export function roomList(kb: HotelKB = {}): RoomType[] {
  const typed = (kb.roomTypes || []).filter((r) => r.name?.trim());
  if (typed.length) return typed;
  return (kb.rooms || "").split(/\n+/).map(parseRoomLine).filter(Boolean) as RoomType[];
}

/** Lowest "from" price, or 0 when none is set. */
export function fromPrice(kb: HotelKB = {}) {
  const p = roomList(kb).map((r) => r.price || 0).filter((x) => x > 0);
  return p.length ? Math.min(...p) : 0;
}

/** Rooms that fit the party, cheapest first; all rooms when the party size is unknown. */
export function roomsFor(kb: HotelKB = {}, guests: number | null, rooms: number | null) {
  const list = roomList(kb);
  const per = guests && rooms ? Math.ceil(guests / rooms) : guests || 0;
  const fit = per ? list.filter((r) => !r.sleeps || r.sleeps >= per) : list;
  return (fit.length ? fit : list).slice().sort((a, b) => (a.price || 9e9) - (b.price || 9e9));
}
