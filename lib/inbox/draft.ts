/**
 * Reply drafts written from the enquiry and the hotel profile, no AI service needed.
 * Never promises availability or prices: it acknowledges, restates what the guest asked,
 * asks for what's missing and says when a real answer will come.
 */
import type { Lead } from "./analyze";

type Hotel = { name: string; signer: string; signerRole: string; voice: string; bookingUrl?: string; loves?: string };

const fmt = (iso: string | null) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "");
const first = (name: string) => { const f = name.split(/\s+/)[0]; return f && /^[A-Za-z][a-z'-]+$/.test(f) ? f : ""; };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export function draftReply(l: Lead, h: Hotel, variant = 0): { subject: string; body: string } {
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
  const recap = what.length || when ? `You're looking for ${[what.join(", "), when].filter(Boolean).join(" ")}.` : "";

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
    if (!l.arrival) ask.push("your preferred dates");
    if (!l.guests && l.type !== "booking") ask.push("how many guests will be joining");
    if (!l.rooms && (l.type === "wedding" || l.type === "group" || l.type === "corporate")) ask.push("roughly how many rooms you'll need");
    if (l.type === "wedding") ask.push("whether you'd like help with a welcome dinner or other events");
    if (l.type === "corporate") ask.push("any meeting space or meals you need");
  }
  const askLine = ask.length ? `So we can put together the right options, could you share ${ask.length === 1 ? ask[0] : ask.slice(0, -1).join(", ") + " and " + ask[ask.length - 1]}?` : "";

  const next: Record<Lead["type"], string> = {
    wedding: "Our team will check availability for your dates and send you a personalized group proposal.",
    corporate: "We'll check availability and come back to you with a proposal for your team.",
    group: "We'll check availability for your group and send you our best group rate.",
    booking: "We're checking availability now and will confirm the details and rate shortly.",
    cancellation: "We'll look up your reservation and confirm the cancellation and any refund under your booking terms.",
    general: "We'll come back to you with the details shortly.",
  };
  const book = l.type === "booking" && h.bookingUrl ? `If you'd like to see live rates in the meantime, you can book directly here: ${h.bookingUrl}` : "";
  const close = l.type === "cancellation" ? "We hope to welcome you another time." : formal ? "We look forward to hearing from you." : "Looking forward to hearing from you!";
  const sign = [formal ? "Kind regards," : "Warm regards,", h.signer, [h.signerRole, h.name].filter(Boolean).join(", ")].filter(Boolean).join("\n");

  const body = [hi, [thanks, opener[l.type]].join(" "), recap, askLine, [next[l.type], book].filter(Boolean).join(" "), close, sign].filter(Boolean).join("\n\n");
  return { subject: l.subject, body };
}

/** A gentle nudge after a quote went unanswered. */
export function draftFollowUp(l: Lead, h: Hotel): { subject: string; body: string } {
  const name = first(l.guestName);
  const hi = name ? `Hi ${name},` : "Hello,";
  const when = l.arrival ? ` for ${fmt(l.arrival)}` : "";
  const body = [hi,
    `I wanted to follow up on the details we sent over for your stay${when}. Do you have any questions, or would you like us to hold the rooms for you?`,
    "We're happy to adjust dates or rooms if that helps.",
    ["Warm regards,", h.signer, [h.signerRole, h.name].filter(Boolean).join(", ")].filter(Boolean).join("\n")].join("\n\n");
  return { subject: l.subject, body };
}
