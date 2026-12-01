import { realLoves } from "@/lib/loves";
/**
 * Personal replies written by a fast, free hosted model (Groq). Turned on by GROQ_API_KEY.
 * Groq's terms say prompts and outputs are not used for training. Without a key, the template
 * draft is used as before. Every AI reply is checked: no money figures, availability promises or
 * dates the guest didn't give; if a check fails, the template draft is kept.
 */
import type { Lead } from "./analyze";
import type { HotelKB } from "../profile";
import { fmtMoney, roomsFor } from "../rooms";
import { bookingLinkFor } from "./draft";
import { MISSING_LABEL } from "./understand";

export const aiEnabled = () => !!process.env.GROQ_API_KEY;
const MODEL = () => process.env.GROQ_MODEL || "openai/gpt-oss-120b";

type Hotel = { name: string; signer: string; signerRole: string; voice: string; bookingUrl?: string; loves?: string; kb?: HotelKB; town?: string };
/** Every money amount in a text, as plain numbers, whatever the currency sign. */
const money = (s: string) => new Set((s.match(/(?:[$€£₹¥฿]|A\$|C\$|S\$|NZ\$|MX\$|\b(?:aed|chf|rp|usd|eur|gbp|inr)\b)\s?[\d,]+(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:usd|dollars|eur|euros?|gbp|pounds|inr|rupees|€|£)\b/gi) || []).map((m) => String(Number(m.replace(/[^\d.]/g, "")))));
const PROMISE = /\b(we have (a |the )?(room|rooms|availability)|(is|are) available for you|confirm(ed)? your (booking|reservation|stay)|you('| a)re (all )?booked|reserved (a|the|your) room|guarantee)/i;

const kbText = (kb: HotelKB = {}) => Object.entries(kb).filter(([k, v]) => typeof v === "string" && v.trim() && !["sharePrices", "rooms", "currency", "taxes", "deposit"].includes(k)).map(([k, v]) => `${k}: ${String(v).trim()}`).join("\n");

/**
 * mode "draft": a reply the hotel reviews before sending.
 * mode "auto": sent automatically, so it must only acknowledge, answer from saved facts and promise a personal follow-up.
 */
export async function aiReply(l: Lead, guestText: string, h: Hotel, template: string, mode: "draft" | "auto" | "follow", within = "as soon as possible", opt: { attempt?: number; current?: string } = {}): Promise<string | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  h = { ...h, name: (h.name || "").trim() };
  const sign = template.split("\n\n").pop() || "";
  const known = [l.rooms ? `rooms: ${l.rooms}` : "", l.nights ? `nights: ${l.nights}` : "", l.guests ? `guests: ${l.guests}` : "", l.arrival ? `arrival: ${l.arrival}` : "", l.departure ? `departure: ${l.departure}` : ""].filter(Boolean).join(", ") || "nothing specific yet";
  const kb = h.kb || {};
  // Prices only when the hotel saved some: otherwise the model fills the gap with "from … a night".
  // Prices show whenever rooms have them (the old on/off switch is gone).
  const share = mode !== "follow" && roomsFor(kb, l.guests, l.rooms).some((r) => (r.price || 0) > 0);
  const loves = realLoves(h.loves);
  const roomFacts = roomsFor(kb, l.guests, l.rooms).slice(0, 4).map((r) => `- ${r.name}${r.sleeps ? `, sleeps ${r.sleeps}` : ""}${share && r.price ? `, from ${fmtMoney(r.price, kb.currency)} a night` : ""}`).join("\n");
  const link = h.bookingUrl ? bookingLinkFor(h.bookingUrl, l) : "";
  const missing = (l.missing || []).map((m) => MISSING_LABEL[m]?.toLowerCase()).filter(Boolean);
  const sys = [
    `You write email replies for ${h.name}, a boutique hotel${h.town ? ` in ${h.town}` : ""}. Voice: ${h.voice || "warm and personal"}.`,
    "Write like an experienced front-desk manager who read the guest's email carefully. Refer to what they actually said. Short paragraphs, plain and professional, no clichés, at most one exclamation mark.",
    "Hard rules:",
    "- Never say a room is available, never confirm or hold a booking.",
    share ? "- You may mention the room types and their 'from' prices listed below, always as 'from … a night', and say the final rate depends on the dates. No other prices, discounts or totals." : "- Never quote a price, discount or rate.",
    "- Never invent dates, room counts, guest counts, room types or amenities. Use only the guest's email and the hotel facts below. If they asked something the facts don't cover, say you'll confirm it.",
    missing.length ? `- Ask for exactly these, in one short question: ${missing.join(", ")}.` : "- Do not ask for details the guest already gave.",
    mode === "auto" ? `- This is sent automatically: say the team will reply personally ${within}. Do not say you have checked anything.` : mode === "follow" ? "- This is a gentle follow-up on a quote the guest hasn't answered: one short, warm nudge, offer to adjust dates or rooms, no pressure." : "",
    link ? `- Include this booking link once, as the way to see live rates${l.arrival && l.departure ? " for their dates" : ""}: ${link}` : "- Do not include any links.",
    "- Start with the greeting line given and end with the signature exactly as given. American English. Under 160 words. Email body only, no subject line.",
    "- Write it yourself from the guest's email. Do not use a fixed structure, bullet lists of every room, or stock phrases like 'Thank you for reaching out' or 'It would be a pleasure'. Answer what they asked first.",
    opt.attempt ? "- The hotel asked for a different version: change the wording and the order of points from the current draft below, keep every fact true." : "",
  ].filter(Boolean).join("\n");
  const user = `Guest's email:\n"""\n${guestText.slice(0, 2500)}\n"""\n\nWhat they told us: ${known}.\nWhat they want: ${l.intent || l.type}.\n\nRooms (only use these):\n${roomFacts || "none saved"}\n\nHotel facts (only use these):\n${kbText(kb) || "none saved"}${loves ? `\nWhat guests love: ${loves}` : ""}\n\nGreeting line to start with:\n${template.split("\n")[0]}\n\nSignature to end with exactly:\n${sign}${opt.attempt && opt.current ? `\n\nCurrent draft (write a different one):\n"""\n${opt.current.slice(0, 2000)}\n"""` : ""}`;
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL(), temperature: opt.attempt ? 0.9 : 0.6, max_completion_tokens: 900, reasoning_effort: "low", include_reasoning: false, messages: [{ role: "system", content: sys }, { role: "user", content: user }] }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!r.ok) { console.error("groq", r.status, (await r.text()).slice(0, 200)); return null; }
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    let out = (j.choices?.[0]?.message?.content || "").trim().replace(/^"""|"""$/g, "").replace(/^subject:.*\n+/i, "").trim();
    if (out.length < 60) return null;
    // A copy of the template or of the draft on screen is no new reply.
    const flat = (x: string) => x.toLowerCase().replace(/\s+/g, " ").trim();
    if (flat(out) === flat(template) || (opt.current && flat(out) === flat(opt.current))) return null;
    // Checks before anything reaches a guest.
    const allowed = new Set([...money(template), ...money(guestText), ...money(share ? roomFacts : ""), ...money(kbText(kb))]);
    if ([...money(out)].some((m) => !allowed.has(m))) return null;
    if (PROMISE.test(out)) return null;
    if (sign && !out.includes(sign.split("\n")[1] || sign)) out = `${out.replace(/\n+(warm|kind|best) regards,?[\s\S]*$/i, "")}\n\n${sign}`;
    // Keep the template's greeting so the guest's name is never dropped.
    const greet = template.split("\n")[0];
    if (/^(hi|hello|dear|good day)\b/i.test(greet)) out = out.replace(/^(hi|hello|dear|good (morning|afternoon|evening|day))[^\n]*\n*/i, "").replace(/^/, `${greet}\n\n`);
    return out;
  } catch (e) { console.error("groq", (e as Error).message); return null; }
}

/** A short personal proposal message from the enquiry. No prices, no promises; the hotel edits before sending. */
export async function aiProposalIntro(guestName: string, guestText: string, hotel: { name: string; voice?: string; loves?: string; town?: string }, kind: string, fallback: string, offered = ""): Promise<string | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL(), temperature: 0.7, max_completion_tokens: 600, reasoning_effort: "low", include_reasoning: false, messages: [
        { role: "system", content: `You write the opening message of a stay proposal for ${hotel.name.trim()}${hotel.town ? ` in ${hotel.town}` : ""}. Voice: ${hotel.voice || "warm and personal"}. 55–85 words, two short paragraphs. Start with "Dear <first name>," on its own line if a name is given. Write like the owner of a small hotel who read the email: refer to what the guest asked for (their dates, the occasion, the party) in plain words. Mention at most one thing guests love about the hotel, only from the list given. No prices, no availability promises, no invented amenities. Never use: nestled, oasis, haven, unforgettable, exquisite, delighted, thrilled, seamless, curated, journey, embark, look no further, exclamation marks, emojis. End with one plain line saying anything can be changed. American English. Text only, no sign-off.` },
        { role: "user", content: `Guest: ${guestName || "unknown"}\nType of stay: ${kind}\nRooms in this proposal: ${offered || "not chosen yet (do not name a room)"}\nWhat guests love about the hotel: ${realLoves(hotel.loves) || "n/a"}\nGuest's email:\n"""\n${guestText.slice(0, 2000)}\n"""\n\nCurrent message (for tone):\n${fallback}` },
      ] }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    const out = (j.choices?.[0]?.message?.content || "").trim();
    if (out.length < 40 || /\$\s?\d/.test(out) || PROMISE.test(out)) return null;
    return out;
  } catch { return null; }
}

/**
 * Read what the guest wants. The model must quote the guest's exact words for every detail;
 * checkUnderstanding then drops anything those words don't support.
 */
export async function aiUnderstand(text: string, subject: string, sentAt: number): Promise<import("./understand").Understanding | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key || !text.trim()) return null;
  const { checkUnderstanding, INTENTS, ASKS } = await import("./understand");
  const today = new Date(sentAt).toISOString().slice(0, 10);
  const sys = [
    "You read one guest email to a hotel and return JSON only.",
    `intent: one of ${INTENTS.join(", ")}. "booking" = wants to stay/book; "availability" = asks if rooms are free; "price" = asks rates; "change" = changes an existing booking; "question" = anything else about the hotel; "not_guest" = vendors, marketing, spam, job requests.`,
    "rooms, guests, nights, budget: integers ONLY if the guest wrote them. Otherwise null. Never assume 1 room or 2 nights.",
    `arrival, departure: YYYY-MM-DD ONLY if the guest wrote that date. The email was sent ${today}; resolve "1 Dec" to the next such date on or after that. If only one date is given it is the arrival; departure stays null.`,
    `asks: topics the guest asked about, from: ${ASKS.join(", ")}.`,
    "quotes: for every non-null field, the guest's exact words (copied, max 12 words) that state it.",
    'Shape: {"intent":"","rooms":null,"guests":null,"nights":null,"arrival":null,"departure":null,"budget":null,"asks":[],"quotes":{}}',
  ].join("\n");
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL(), temperature: 0, max_completion_tokens: 500, reasoning_effort: "low", include_reasoning: false, response_format: { type: "json_object" },
        messages: [{ role: "system", content: sys }, { role: "user", content: `Subject: ${subject.slice(0, 200)}\n\n${text.slice(0, 3000)}` }] }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) { console.error("groq understand", r.status); return null; }
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    const raw = JSON.parse(j.choices?.[0]?.message?.content || "{}");
    return checkUnderstanding(raw, `${subject}\n${text}`, sentAt);
  } catch (e) { console.error("groq understand", (e as Error).message); return null; }
}
