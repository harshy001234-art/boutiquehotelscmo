/**
 * Reply drafts written from the enquiry and the hotel profile, no AI service needed.
 * Never promises availability or prices: it acknowledges, restates what the guest asked,
 * asks for what's missing and says when a real answer will come.
 */
import type { Lead } from "./analyze";
import type { HotelKB } from "../profile";
import { fmtMoney, roomsFor } from "../rooms";
import { engineLink } from "../proposal";

type Hotel = { name: string; signer: string; signerRole: string; voice: string; bookingUrl?: string; loves?: string; kb?: HotelKB };

/** The hotel's own booking page only: never a placeholder or a link to our site. */
const realBooking = (u?: string) => (u && /^https:\/\/[^\s/]+\.[^\s/]+/i.test(u) && !/boutiquehotelscmo\.com|example\.(com|org|net)|yourhotel/i.test(u) ? u : "");

/** "HOTEL BEACON" reads as shouting in a letter. */
const proper = (n = "") => (n && n === n.toUpperCase() ? n.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : n);
const sentence = (t: string) => { const x = t.trim().replace(/\s+/g, " "); return x ? (/[.!?]$/.test(x) ? x : x + ".") : ""; };

/** Answers to what the guest asked, only from facts the hotel saved. */
export function kbAnswers(text: string, type: Lead["type"], kb: HotelKB = {}) {
  const t = text.toLowerCase();
  const out: string[] = [];
  const ask = (re: RegExp) => re.test(t);
  if (kb.checkIn && ask(/check[- ]?in|arriv(e|al) (early|late)|early arrival|what time can we arrive/)) out.push(`Check-in: ${sentence(kb.checkIn)}`);
  if (kb.checkOut && ask(/check[- ]?out|late departure|leave late/)) out.push(`Check-out: ${sentence(kb.checkOut)}`);
  if (kb.pets && ask(/\b(pets?|dogs?|cats?|puppy)\b/)) out.push(`Pets: ${sentence(kb.pets)}`);
  if (kb.parking && ask(/\b(park(ing)?|car|garage|valet)\b/)) out.push(`Parking: ${sentence(kb.parking)}`);
  if (kb.breakfast && ask(/\b(breakfast|meals?|restaurant|dinner|food)\b/)) out.push(`Breakfast: ${sentence(kb.breakfast)}`);
  if (kb.cancellation && ask(/cancel|refund|flexib|policy/)) out.push(`Cancellation: ${sentence(kb.cancellation)}`);
  if (kb.events && (type === "wedding" || type === "corporate" || ask(/\b(event|meeting|venue|ceremony|reception|space)\b/))) out.push(sentence(kb.events));
  if (kb.extras && ask(/\b(spa|pool|wifi|wi-fi|gym|airport|shuttle|transfer|ev charg|crib|accessib)\w*/)) out.push(sentence(kb.extras));
  return out;
}

/** Room types that fit the party, with "from" prices when the hotel shares them. */
export function roomLines(kb: HotelKB = {}, guests: number | null = null, rooms: number | null = null) {
  const share = !!kb.roomTypes?.some((r) => (r.price || 0) > 0);
  return roomsFor(kb, guests, rooms).slice(0, 4).map((r) => [r.name, r.sleeps ? `sleeps ${r.sleeps}` : "", share && r.price ? `from ${fmtMoney(r.price, kb.currency)} a night` : ""].filter(Boolean).join(", "));
}

/** The booking link, with the guest's dates filled in when we have both. */
export function bookingLinkFor(url: string, l: Pick<Lead, "arrival" | "departure" | "rooms">) {
  if (!url) return "";
  return (l.arrival && l.departure && engineLink(url, l.arrival, l.departure, l.rooms || 1)) || url;
}

const fmt = (iso: string | null) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "");
const first = (name: string) => { const f = name.split(/\s+/)[0]; return f && /^[A-Za-z][a-z'-]+$/.test(f) ? f : ""; };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export function draftReply(l: Lead, hIn: Hotel, variant = 0): { subject: string; body: string } {
  const h = { ...hIn, name: proper(hIn.name), bookingUrl: realBooking(hIn.bookingUrl) };
  const formal = /formal|refined|polished|classic/i.test(h.voice || "");
  const name = first(l.guestName);
  const hi = name ? `${formal ? "Dear" : "Hi"} ${name},` : formal ? "Good day," : "Hello,";
  const thanks = [
    `Thank you for reaching out to ${h.name}.`,
    `Thank you so much for your note, and for thinking of ${h.name}.`,
    `Thanks for getting in touch with us at ${h.name}.`,
  ][variant % 3];

  const what: string[] = [];
  if (l.rooms) what.push(plural(l.rooms, "room"));
  if (l.nights) what.push(plural(l.nights, "night"));
  if (l.guests) what.push(plural(l.guests, "guest"));
  const when = l.arrival ? (l.departure ? `from ${fmt(l.arrival)} to ${fmt(l.departure)}` : `from ${fmt(l.arrival)}`) : "";
  const recap = what.length ? `You're looking for ${[what.join(", "), when].filter(Boolean).join(" ")}.` : l.arrival ? `You'd like to arrive on ${fmt(l.arrival)}${l.departure ? ` and leave on ${fmt(l.departure)}` : ""}.` : "";

  const opener: Record<Lead["type"], string> = {
    wedding: `Congratulations on your upcoming wedding! We would be honored to welcome you and your guests.`,
    corporate: `We'd be glad to host your team, and we'll make the stay easy to organise.`,
    group: `We'd love to welcome your group.`,
    booking: variant % 2 ? `We'd love to have you stay with us.` : `It would be a pleasure to welcome you.`,
    cancellation: `We're sorry your plans have changed.`,
    general: `We're happy to help.`,
  };

  const ask: string[] = [];
  if (l.type !== "cancellation") {
    const miss = l.missing ?? [...(!l.arrival ? ["arrival"] : []), ...(!l.departure && !l.nights ? ["departure"] : []), ...(!l.guests ? ["guests"] : [])];
    const words: Record<string, string> = { arrival: "your arrival date", departure: "your check-out date", guests: "how many guests", rooms: "how many rooms you need" };
    if (miss.includes("arrival") && miss.includes("departure")) ask.push("your dates"); else miss.filter((m) => m === "arrival" || m === "departure").forEach((m) => ask.push(words[m]));
    miss.filter((m) => m === "guests" || m === "rooms").forEach((m) => ask.push(words[m]));
    if (l.type === "wedding") ask.push("whether you'd like help with a welcome dinner or other events");
    if (l.type === "corporate") ask.push("any meeting space or meals you need");
  }
  const askLine = ask.length ? `So we can put together the right options, could you share ${ask.length === 1 ? ask[0] : ask.slice(0, -1).join(", ") + " and " + ask[ask.length - 1]}?` : "";

  const next: Record<Lead["type"], string> = {
    wedding: "Our team will check availability for your dates and send you a personalized group proposal.",
    corporate: "We'll check availability and come back to you with a proposal for your team.",
    group: "We'll check availability for your group and send you our best group rate.",
    booking: l.arrival && (l.departure || l.nights) ? "We're checking availability for those dates and will come back to you with the rate shortly." : "Once we have those details, we'll confirm availability and your rate.",
    cancellation: "We'll look up your reservation and confirm the cancellation and any refund under your booking terms.",
    general: "We'll come back to you with the details shortly.",
  };
  const link = bookingLinkFor(h.bookingUrl, l);
  const book = l.type === "booking" && link ? (l.arrival && l.departure ? `You can see live rates for your dates and book directly here: ${link}` : `You can see live rates and book directly here: ${link}`) : "";
  const close = l.type === "cancellation" ? "We hope to welcome you another time." : formal ? "We look forward to hearing from you." : "Looking forward to hearing from you!";
  const sign = [formal ? "Kind regards," : "Warm regards,", h.signer, [h.signerRole, h.name].filter(Boolean).join(", ")].filter(Boolean).join("\n");

  const answers = kbAnswers(l.thread || l.snippet, l.type, h.kb);
  const facts = answers.length ? `A few details that may help:\n${answers.map((a) => `• ${a}`).join("\n")}` : "";
  const rooms = (l.type === "booking" || l.type === "group" || l.type === "wedding" || l.type === "corporate") ? roomLines(h.kb, l.guests, l.rooms) : [];
  const roomBlock = rooms.length ? `Our rooms include:\n${rooms.map((r) => `• ${r}`).join("\n")}` : "";
  const body = [hi, [thanks, opener[l.type]].join(" "), recap, roomBlock, facts, askLine, [next[l.type], book].filter(Boolean).join(" "), close, sign].filter(Boolean).join("\n\n");
  return { subject: l.subject, body };
}

/** A gentle nudge after a quote went unanswered. */
export function draftFollowUp(l: Lead, hIn: Hotel): { subject: string; body: string } {
  const h = { ...hIn, name: proper(hIn.name) };
  const name = first(l.guestName);
  const hi = name ? `Hi ${name},` : "Hello,";
  const when = l.arrival ? ` for ${fmt(l.arrival)}` : "";
  const body = [hi,
    `I wanted to follow up on the details we sent over for your stay${when}. Do you have any questions, or would you like us to hold the rooms for you?`,
    "We're happy to adjust dates or rooms if that helps.",
    ["Warm regards,", h.signer, [h.signerRole, h.name].filter(Boolean).join(", ")].filter(Boolean).join("\n")].join("\n\n");
  return { subject: l.subject, body };
}

/** The automatic "we got your enquiry" note. No prices, no availability. */

export function ackText(l: Lead, pIn: { name?: string; signer?: string; signerRole?: string; voice?: string }, within = "as soon as possible") {
  const p = { ...pIn, name: proper(pIn.name) };
  const name = first(l.guestName);
  const formal = /formal|refined/i.test(p.voice || "");
  const what = l.type === "wedding" ? "your wedding enquiry" : l.type === "corporate" ? "your enquiry for your team" : l.type === "group" ? "your group enquiry" : l.type === "cancellation" ? "your message about your reservation" : "your enquiry";
  return [
    name ? `${formal ? "Dear" : "Hi"} ${name},` : "Hello,",
    `Thank you for ${what}${p.name ? ` to ${p.name}` : ""}. This is a quick note to let you know we've received it.`,
    l.type === "cancellation" ? `Our team will look up your reservation and reply ${within}.` : `Our team will reply personally ${within} with availability and the details you asked for.`,
    [formal ? "Kind regards," : "Warm regards,", p.signer, [p.signerRole, p.name].filter(Boolean).join(", ")].filter(Boolean).join("\n"),
  ].join("\n\n");
}


/**
 * The automatic reply that also answers what the guest asked, using only the hotel's saved answers.
 * Never confirms availability; falls back to the short note when there is nothing approved to say.
 */
export function autoAnswer(l: Lead, hIn: Hotel, within = "as soon as possible") {
  const h = { ...hIn, name: proper(hIn.name), bookingUrl: realBooking(hIn.bookingUrl) };
  const answers = kbAnswers(l.snippet, l.type, h.kb);
  const rooms = l.type !== "cancellation" ? roomLines(h.kb, l.guests, l.rooms) : [];
  if (!answers.length && !rooms.length && !h.bookingUrl) return ackText(l, h, within);
  const d = draftReply(l, h, 0).body.split("\n\n");
  // Swap the "we're checking" line for a clear promise of a personal follow-up.
  const nextIdx = d.findIndex((p) => /^(Our team will|We'll check|We're checking|We'll look up|We'll come back)/.test(p));
  const personal = l.type === "cancellation" ? `Our team will look up your reservation and reply ${within}.` : `Our team will check availability for your dates and reply personally ${within}.${l.type === "booking" && h.bookingUrl ? ` If you'd like to see live rates in the meantime, you can book directly here: ${h.bookingUrl}` : ""}`;
  if (nextIdx >= 0) d[nextIdx] = personal; else d.splice(d.length - 2, 0, personal);
  return d.join("\n\n");
}
