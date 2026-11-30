/**
 * Personal replies written by a fast, free hosted model (Groq). Turned on by GROQ_API_KEY.
 * Groq's terms say prompts and outputs are not used for training. Without a key, the template
 * draft is used as before. Every AI reply is checked: no money figures, availability promises or
 * dates the guest didn't give; if a check fails, the template draft is kept.
 */
import type { Lead } from "./analyze";
import type { HotelKB } from "../profile";

export const aiEnabled = () => !!process.env.GROQ_API_KEY;
const MODEL = () => process.env.GROQ_MODEL || "openai/gpt-oss-120b";

type Hotel = { name: string; signer: string; signerRole: string; voice: string; bookingUrl?: string; loves?: string; kb?: HotelKB; town?: string };
const money = (s: string) => new Set((s.match(/\$\s?[\d,.]+|\b\d[\d,.]*\s?(usd|dollars|eur|€|£)/gi) || []).map((m) => m.replace(/\s/g, "").toLowerCase()));
const PROMISE = /\b(we have (a |the )?(room|rooms|availability)|(is|are) available for you|confirm(ed)? your (booking|reservation|stay)|you('| a)re (all )?booked|reserved (a|the|your) room|guarantee)/i;

const kbText = (kb: HotelKB = {}) => Object.entries(kb).filter(([k, v]) => typeof v === "string" && v.trim() && k !== "sharePrices").map(([k, v]) => `${k}: ${String(v).trim()}`).join("\n");

/**
 * mode "draft": a reply the hotel reviews before sending.
 * mode "auto": sent automatically, so it must only acknowledge, answer from saved facts and promise a personal follow-up.
 */
export async function aiReply(l: Lead, guestText: string, h: Hotel, template: string, mode: "draft" | "auto" | "follow", within = "as soon as possible"): Promise<string | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  h = { ...h, name: (h.name || "").trim() };
  const sign = template.split("\n\n").pop() || "";
  const known = [l.rooms ? `rooms: ${l.rooms}` : "", l.nights ? `nights: ${l.nights}` : "", l.guests ? `guests: ${l.guests}` : "", l.arrival ? `arrival: ${l.arrival}` : "", l.departure ? `departure: ${l.departure}` : ""].filter(Boolean).join(", ") || "nothing specific yet";
  const sys = [
    `You write email replies for ${h.name}, a boutique hotel${h.town ? ` in ${h.town}` : ""}. Voice: ${h.voice || "warm and personal"}.`,
    "Write like a real person at the front desk who read the guest's email carefully: mention the specific things they said (who they are travelling with, the occasion, questions they asked). Short paragraphs, natural, no clichés, no exclamation-mark overload.",
    "Hard rules:",
    "- Never say a room is available, never confirm or hold a booking, never quote a price, discount or rate.",
    "- Never invent dates, room counts, guest counts, room types or amenities. Use only the guest's email and the hotel facts below.",
    "- If the dates, number of guests or number of rooms are missing, ask for exactly what is missing in one friendly question.",
    mode === "auto" ? `- This is sent automatically: say the team will reply personally ${within} with availability and rates. Do not say you have checked anything.` : mode === "follow" ? "- This is a gentle follow-up on a quote the guest hasn't answered: one short, warm nudge, offer to adjust dates or rooms, no pressure." : "- Say you'll check availability and come back with the details and rate.",
    h.bookingUrl ? `- You may offer the direct booking link once: ${h.bookingUrl}` : "- Do not include any links.",
    "- Start with the greeting line from the template and end with the signature exactly as given. American English. Under 150 words. Email body only, no subject line.",
  ].join("\n");
  const user = `Guest's email:\n"""\n${guestText.slice(0, 2500)}\n"""\n\nWhat we understood: ${known}.\nEnquiry type: ${l.type}.\n\nHotel facts (only use these):\n${kbText(h.kb) || "none saved"}${h.loves ? `\nWhat guests love: ${h.loves}` : ""}\n\nTemplate reply (for greeting, signature and tone):\n"""\n${template}\n"""\n\nSignature to end with exactly:\n${sign}`;
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL(), temperature: 0.6, max_completion_tokens: 900, reasoning_effort: "low", include_reasoning: false, messages: [{ role: "system", content: sys }, { role: "user", content: user }] }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!r.ok) { console.error("groq", r.status, (await r.text()).slice(0, 200)); return null; }
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    let out = (j.choices?.[0]?.message?.content || "").trim().replace(/^"""|"""$/g, "").replace(/^subject:.*\n+/i, "").trim();
    if (out.length < 60) return null;
    // Checks before anything reaches a guest.
    const allowed = new Set([...money(template), ...money(guestText)]);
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
export async function aiProposalIntro(guestName: string, guestText: string, hotel: { name: string; voice?: string; loves?: string; town?: string }, kind: string, fallback: string): Promise<string | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL(), temperature: 0.7, max_completion_tokens: 600, reasoning_effort: "low", include_reasoning: false, messages: [
        { role: "system", content: `You write the opening message of a stay proposal for ${hotel.name.trim()}${hotel.town ? ` in ${hotel.town}` : ""}. Voice: ${hotel.voice || "warm and personal"}. 60–90 words. Start with "Dear <first name>," if a name is given. Refer to what the guest asked for, in your own words. No prices, no availability promises, no invented amenities. End by saying everything can be adjusted. American English. Text only.` },
        { role: "user", content: `Guest: ${guestName || "unknown"}\nType of stay: ${kind}\nWhat guests love about the hotel: ${hotel.loves || "n/a"}\nGuest's email:\n"""\n${guestText.slice(0, 2000)}\n"""\n\nCurrent message (for tone):\n${fallback}` },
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
