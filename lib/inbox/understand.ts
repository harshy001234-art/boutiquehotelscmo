/**
 * What a guest actually asked for. The AI proposes values with the guest's exact words behind each;
 * this file keeps only the ones those words really support. Nothing is filled in by guesswork.
 */
export type Intent = "booking" | "availability" | "price" | "wedding" | "group" | "corporate" | "change" | "cancellation" | "question" | "not_guest";
export const INTENTS: Intent[] = ["booking", "availability", "price", "wedding", "group", "corporate", "change", "cancellation", "question", "not_guest"];
export const INTENT_LABEL: Record<Intent, string> = { booking: "Wants to book", availability: "Asks availability", price: "Asks price", wedding: "Wedding", group: "Group stay", corporate: "Corporate", change: "Change booking", cancellation: "Cancellation", question: "Question", not_guest: "Not a guest" };
export const ASKS = ["parking", "pets", "breakfast", "check_in", "check_out", "cancellation", "price", "availability", "accessibility", "transfer", "events", "children", "other"] as const;
export type Field = "rooms" | "guests" | "nights" | "arrival" | "departure" | "budget";

export type Understanding = {
  intent: Intent;
  rooms: number | null; guests: number | null; nights: number | null;
  arrival: string | null; departure: string | null; budget: number | null;
  asks: string[]; missing: string[];
  quotes: Partial<Record<Field, string>>;
};

type Raw = Partial<Record<Field, unknown>> & { intent?: unknown; asks?: unknown; quotes?: Partial<Record<Field, unknown>> };

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9$€£₹'/.: -]+/g, " ").replace(/\s+/g, " ").trim();
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, single: 1, two: 2, couple: 2, pair: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, week: 7, weekend: 2, both: 2 };
const MONTH = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b|\b\d{1,2}[\/.-]\d{1,2}([\/.-]\d{2,4})?\b|\b(mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(tomorrow|tonight|christmas|new year'?s|thanksgiving|easter|weekend)\b|\b\d{1,2}(st|nd|rd|th)\b/i;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** A number the quote really contains, as digits or a word. */
function numberIn(quote: string, n: number) {
  const q = norm(quote);
  if (new RegExp(`(^|\\D)${n}(\\D|$)`).test(q)) return true;
  return Object.entries(WORDS).some(([w, v]) => v === n && new RegExp(`\\b${w}\\b`).test(q));
}

const toInt = (v: unknown, max: number) => { const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/[^\d.]/g, "")) : NaN; return Number.isFinite(n) && n > 0 && n <= max ? Math.round(n) : null; };
const toDate = (v: unknown) => (typeof v === "string" && ISO.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** Keep only details the guest's own words support. */
export function checkUnderstanding(raw: Raw, text: string, sentAt: number): Understanding {
  const T = norm(text);
  const q = (k: Field) => { const s = typeof raw.quotes?.[k] === "string" ? String(raw.quotes![k]).trim() : ""; return s && s.length <= 200 && T.includes(norm(s)) && norm(s).length >= 2 ? s : ""; };
  const quotes: Understanding["quotes"] = {};
  const keepNum = (k: "rooms" | "guests" | "nights", max: number) => {
    const n = toInt(raw[k], max), s = q(k);
    if (n && s && numberIn(s, n)) { quotes[k] = s; return n; }
    return null;
  };
  const rooms = keepNum("rooms", 300), guests = keepNum("guests", 2000);
  let nights = keepNum("nights", 60);
  const keepDate = (k: "arrival" | "departure") => {
    const d = toDate(raw[k]), s = q(k);
    if (!d || !s || !MONTH.test(s)) return null;
    const t = Date.parse(d);
    if (t < sentAt - 3 * 864e5 || t > sentAt + 600 * 864e5) return null;
    quotes[k] = s; return d;
  };
  const arrival = keepDate("arrival");
  let departure = arrival ? keepDate("departure") : null;
  if (departure && arrival && (days(arrival, departure) < 1 || days(arrival, departure) > 60)) { departure = null; delete quotes.departure; }
  // Derive only from two things the guest said.
  if (arrival && departure && !nights) nights = days(arrival, departure);
  if (arrival && nights && !departure) departure = new Date(Date.parse(arrival) + nights * 864e5).toISOString().slice(0, 10);
  let budget = toInt(raw.budget, 1e7);
  const bq = q("budget");
  if (budget && !(bq && numberIn(bq.replace(/,/g, ""), budget))) budget = null; else if (budget) quotes.budget = bq;
  const intent = (INTENTS as string[]).includes(String(raw.intent)) ? (raw.intent as Intent) : "question";
  const asks = Array.isArray(raw.asks) ? [...new Set(raw.asks.map(String).filter((a) => (ASKS as readonly string[]).includes(a)))].slice(0, 6) : [];
  const u: Understanding = { intent, rooms, guests, nights, arrival, departure, budget, asks, missing: [], quotes };
  u.missing = missingFor(u);
  return u;
}

/** What we still need before a real quote. */
export function missingFor(u: Pick<Understanding, "intent" | "rooms" | "guests" | "nights" | "arrival" | "departure">) {
  if (!["booking", "availability", "price", "wedding", "group", "corporate"].includes(u.intent)) return [];
  const m: string[] = [];
  if (!u.arrival) m.push("arrival");
  if (!u.departure && !u.nights) m.push("departure");
  if (!u.guests) m.push("guests");
  if ((u.intent === "group" || u.intent === "wedding" || u.intent === "corporate") && !u.rooms) m.push("rooms");
  return m;
}

export const MISSING_LABEL: Record<string, string> = { arrival: "Arrival date", departure: "Check-out date", guests: "Number of guests", rooms: "Number of rooms" };

/** The enquiry type the rest of the app uses. */
export const typeFor = (i: Intent): "booking" | "wedding" | "group" | "corporate" | "cancellation" | "general" =>
  i === "wedding" || i === "group" || i === "corporate" || i === "cancellation" ? i : i === "question" || i === "change" ? "general" : "booking";
