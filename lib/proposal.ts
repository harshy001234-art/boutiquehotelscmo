/** Proposals for weddings, groups and corporate stays. Shared types and maths. */
export type ProposalLine = { label: string; detail?: string; qty: number; nights?: number; price: number };
export type ProposalStatus = "draft" | "sent" | "viewed" | "accepted" | "declined";

export type Proposal = {
  id: string;
  uid: string;
  leadId?: string;
  guestName: string;
  guestEmail: string;
  title: string;
  intro: string;
  arrival: string | null;
  departure: string | null;
  rooms: ProposalLine[];
  extras: ProposalLine[];
  terms: string;
  validUntil: string | null;
  /** Party size, when known. */
  guests?: number | null;
  /** ISO currency of every price, e.g. USD, EUR, INR. */
  currency?: string;
  hotel: { name: string; town?: string; address?: string; color?: string; signer?: string; signerRole?: string; email?: string; website?: string; bookingUrl?: string;
    /** Photos from the hotel's own page (/stays/img/... paths), first one is the cover. */
    photos?: string[] };
  status: ProposalStatus;
  createdAt: number;
  updatedAt: number;
  sentAt?: number;
  viewedAt?: number;
  respondedAt?: number;
  responseName?: string;
  responseNote?: string;
  /** The guest opened the hotel's booking engine from the proposal. */
  bookClickedAt?: number;
  /** The hotel saw the booking and payment come in: the enquiry is Confirmed. */
  bookedAt?: number;
  /** One reminder to finish booking, sent a day after accepting. */
  bookNudgedAt?: number;
};

export const lineTotal = (l: ProposalLine) => Math.max(0, l.qty || 0) * Math.max(0, l.price || 0) * (l.nights && l.nights > 0 ? l.nights : 1);
export const proposalTotal = (p: Pick<Proposal, "rooms" | "extras">) => [...p.rooms, ...p.extras].reduce((t, l) => t + lineTotal(l), 0);
export const usd2 = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const SYMS: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", INR: "₹", AUD: "A$", CAD: "C$", AED: "AED ", CHF: "CHF ", JPY: "¥", SGD: "S$", NZD: "NZ$", MXN: "MX$", ZAR: "R ", THB: "฿", IDR: "Rp " };
/** Money in the proposal's own currency. */
export const money = (n: number, cur?: string) => `${SYMS[(cur || "USD").toUpperCase()] ?? `${cur} `}${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const CURRENCY_NAME: Record<string, string> = { USD: "US dollars", EUR: "euros", GBP: "pounds sterling", INR: "Indian rupees", AUD: "Australian dollars", CAD: "Canadian dollars", AED: "UAE dirhams", CHF: "Swiss francs", JPY: "Japanese yen", SGD: "Singapore dollars", NZD: "New Zealand dollars", MXN: "Mexican pesos", ZAR: "South African rand", THB: "Thai baht", IDR: "Indonesian rupiah" };
export const nightsBetween = (a: string | null, d: string | null) => (a && d ? Math.max(1, Math.round((new Date(d + "T12:00:00").getTime() - new Date(a + "T12:00:00").getTime()) / 864e5)) : 0);
export const longDay = (iso: string | null) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "long", day: "numeric", year: "numeric" }) : "");

/** Room types from the hotel's saved answers: "Garden King, sleeps 2, from $240" → name + price. */
export function roomOptions(text?: string) {
  return (text || "").split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const price = Number((l.match(/\$\s?([\d,]+(?:\.\d+)?)/) || [])[1]?.replace(/,/g, "") || 0);
    const label = l.split(/[,–—-]/)[0].trim();
    const detail = l.slice(label.length).replace(/^[\s,–—-]+/, "").replace(/(from\s+)?\$\s?[\d,.]+(\s*(\/|per)\s*night)?/i, "").replace(/[,\s]+$/, "").trim();
    return { label, detail, price };
  });
}

/**
 * The hotel's own booking engine, opened on the guest's dates where the engine supports it.
 * Payment happens there, so the room is only reserved once the guest books and pays.
 */
export function engineLink(url: string | undefined, arrival: string | null, departure: string | null, rooms = 1) {
  if (!url || !/^https:\/\//i.test(url)) return "";
  try {
    const u = new URL(url);
    if (arrival && departure) {
      const h = u.hostname;
      if (/synxis|travelclick|ihotelier/i.test(h)) { u.searchParams.set("arrive", arrival); u.searchParams.set("depart", departure); u.searchParams.set("rooms", String(Math.max(1, rooms))); }
      else if (/cloudbeds/i.test(h)) u.hash = `checkin=${arrival}&checkout=${departure}`;
      else if (/mews\./i.test(h)) { u.searchParams.set("mewsStart", arrival); u.searchParams.set("mewsEnd", departure); }
      else if (/direct-book\.com|thebookingbutton|siteminder|littlehotelier/i.test(h)) { u.searchParams.set("checkInDate", arrival); u.searchParams.set("checkOutDate", departure); }
    }
    return u.toString();
  } catch { return ""; }
}

const WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen"];
/** A title that reads like a hotel wrote it: "Three nights in December", "Your wedding in June". */
export function stayTitle(kind: string, arrival: string | null, nights: number, hotel: string) {
  const month = arrival ? new Date(arrival + "T12:00:00").toLocaleDateString("en-US", { month: "long" }) : "";
  if (kind === "wedding") return month ? `Your wedding in ${month}` : `Your wedding at ${hotel}`;
  if (kind === "team's stay") return month ? `Your team in ${month}` : `Your team at ${hotel}`;
  if (kind === "group stay") return month ? `Your group in ${month}` : `Your group at ${hotel}`;
  if (nights > 0 && nights < WORDS.length && month) return `${WORDS[nights]} ${nights === 1 ? "night" : "nights"} in ${month}`;
  return month ? `Your stay in ${month}` : `Your stay at ${hotel}`;
}
