import "server-only";
/**
 * Find a hotel's room types (and "from" prices where the site shows them) on its own website.
 * The model must copy each room name and price from the page; anything not on the page is dropped.
 */
import { parse } from "node-html-parser";
import { safeFetch } from "./autoPage";
import { currencyFor } from "./rooms";
import type { RoomType } from "./profile";

const ROOMS_LINK = /\b(rooms?|suites?|accommodations?|stay|lodging|cottages?|cabins?|villas?)\b/i;
const pageText = (html: string) => {
  const root = parse(html, { blockTextElements: { script: false, style: false, noscript: false } });
  return (root.querySelector("body")?.text || "").replace(/\s+/g, " ").trim();
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export async function findRooms(website: string, country?: string): Promise<{ rooms: RoomType[]; currency: string; pages: number }> {
  const currency = currencyFor(country);
  if (!website || !/^https?:\/\//i.test(website)) return { rooms: [], currency, pages: 0 };
  const home = await safeFetch(website, 12000).catch(() => null);
  if (!home) return { rooms: [], currency, pages: 0 };
  const html = home.buf.toString("utf8");
  const root = parse(html);
  const host = new URL(home.url).hostname;
  // The home page, plus up to three pages that look like room pages on the same site.
  const links = [...new Set(root.querySelectorAll("a[href]").map((a) => {
    try { const u = new URL(a.getAttribute("href") || "", home.url); return u.hostname === host && (ROOMS_LINK.test(a.text) || ROOMS_LINK.test(u.pathname)) ? u.toString().split("#")[0] : ""; } catch { return ""; }
  }).filter(Boolean))].slice(0, 3);
  const texts = [pageText(html).slice(0, 6000)];
  for (const l of links) { const r = await safeFetch(l, 10000).catch(() => null); if (r) texts.push(pageText(r.buf.toString("utf8")).slice(0, 7000)); }
  const text = texts.join("\n\n---\n\n").slice(0, 20000);
  const key = process.env.GROQ_API_KEY;
  if (!key) return { rooms: [], currency, pages: texts.length };
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: process.env.GROQ_MODEL || "openai/gpt-oss-120b", temperature: 0, max_completion_tokens: 900, reasoning_effort: "low", include_reasoning: false, response_format: { type: "json_object" },
        messages: [
          { role: "system", content: 'From a hotel website\'s text, list the bookable room or suite types. Return JSON {"currency":"USD","rooms":[{"name":"","sleeps":null,"price":null,"priceText":""}]}. name: copied exactly from the text. sleeps: only if the text says how many guests. price: the lowest nightly price shown for that room, only if the text shows it; priceText: the exact words with that price. Never guess. No meeting rooms, restaurants or packages. At most 10.' },
          { role: "user", content: text },
        ] }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok) return { rooms: [], currency, pages: texts.length };
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    const raw = JSON.parse(j.choices?.[0]?.message?.content || "{}") as { currency?: string; rooms?: { name?: string; sleeps?: number; price?: number; priceText?: string }[] };
    const T = norm(text);
    const rooms: RoomType[] = [];
    for (const x of raw.rooms || []) {
      const name = String(x.name || "").trim().slice(0, 60);
      if (!name || !T.includes(norm(name)) || rooms.some((r) => norm(r.name) === norm(name))) continue;
      const price = Number(x.price) > 0 && x.priceText && T.includes(norm(x.priceText)) && x.priceText.replace(/[,\s]/g, "").includes(String(Math.round(Number(x.price)))) ? Math.round(Number(x.price)) : null;
      const sleeps = Number(x.sleeps) > 0 && Number(x.sleeps) <= 20 ? Math.round(Number(x.sleeps)) : null;
      rooms.push({ name, sleeps, price });
    }
    const cur = /^[A-Z]{3}$/.test(String(raw.currency || "")) && rooms.some((r) => r.price) ? String(raw.currency) : currency;
    return { rooms: rooms.slice(0, 10), currency: cur, pages: texts.length };
  } catch { return { rooms: [], currency, pages: texts.length }; }
}
