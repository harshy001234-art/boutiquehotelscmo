import { NextResponse } from "next/server";
import { sampleLetters } from "@/lib/samples";

export const runtime = "nodejs";

type Body = {
  hotel: { name: string; town: string; rooms: string; type: string; loves: string; voice: string };
  occasion: string;
  audience: string;
  offer: string;
};

const RULES = `You write marketing emails for independent luxury and boutique hotels in the United States. American English. Elegant, specific and sensory, written like a personal letter from the general manager, never like an advert. Avoid cliches such as "nestled", "oasis", "unforgettable", "hidden gem", "luxurious escape", "look no further". Use only facts given about the hotel. Never invent prices, discounts, awards, dates or amenities. If no offer is given, lead with an experience drawn from the hotel's highlights and leave offerItems empty. Return only valid JSON, no markdown.`;

function prompt(b: Body) {
  return `${RULES}

Hotel: ${b.hotel.name}, a ${b.hotel.rooms}-room ${b.hotel.type.toLowerCase()} in ${b.hotel.town}.
What guests love: ${b.hotel.loves}
Brand voice: ${b.hotel.voice}.

Write one email.
Occasion: ${b.occasion}
Audience: ${b.audience}
Offer or news: ${b.offer || "none given"}

JSON shape:
{"subjects":[3 distinct subject lines under 50 characters, no emoji, no ALL CAPS],
"preheader":"under 80 characters",
"eyebrow":"2 to 4 words",
"headline":"under 7 words",
"paragraphs":[2 short paragraphs, 25 to 45 words each, the first opening with one specific sensory detail of the season at the hotel],
"offerTitle":"2 to 4 words, or empty string",
"offerHeadline":"under 9 words, or empty string",
"offerItems":[[short value, label] x 3, taken only from the offer, or [] if no offer],
"cta":"2 to 3 words",
"ps":"one warm closing sentence"}`;
}

function fallback(b: Body) {
  const base = sampleLetters[0];
  const name = b.hotel.name || "The Willow House";
  const swap = (s: string) => s.replace(/The Willow House/g, name);
  return {
    subjects: sampleLetters.map((l) => l.subject),
    content: { ...base, paragraphs: base.paragraphs.map(swap), eyebrow: b.occasion || base.eyebrow },
    demo: true,
  };
}

export async function POST(req: Request) {
  let b: Body;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json(fallback(b));

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5", max_tokens: 1200, messages: [{ role: "user", content: prompt(b) }] }),
    });
    if (!r.ok) {
      const detail = await r.text();
      console.error("Anthropic error", r.status, detail.slice(0, 300));
      return NextResponse.json({ error: r.status === 429 ? "Too many requests. Wait a minute and try again." : "The writer is unavailable right now. Try again shortly." }, { status: 502 });
    }
    const data = await r.json();
    const text: string = data?.content?.[0]?.text ?? "";
    const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    const subjects: string[] = Array.isArray(json.subjects) ? json.subjects.slice(0, 3).map(String) : [];
    const content = {
      subject: subjects[0] ?? "",
      preheader: String(json.preheader ?? ""),
      eyebrow: String(json.eyebrow ?? b.occasion),
      headline: String(json.headline ?? ""),
      paragraphs: (Array.isArray(json.paragraphs) ? json.paragraphs : []).map(String).filter(Boolean).slice(0, 3),
      offerTitle: json.offerTitle ? String(json.offerTitle) : undefined,
      offerHeadline: json.offerHeadline ? String(json.offerHeadline) : undefined,
      offerItems: Array.isArray(json.offerItems) && json.offerItems.length ? json.offerItems.slice(0, 3).map((x: unknown[]) => [String(x[0] ?? ""), String(x[1] ?? "")]) : undefined,
      cta: String(json.cta ?? "Reserve direct"),
      ps: json.ps ? String(json.ps) : undefined,
    };
    if (!content.paragraphs.length || !subjects.length) throw new Error("incomplete");
    return NextResponse.json({ subjects, content });
  } catch (e) {
    console.error("generate failed", e);
    return NextResponse.json({ error: "The writer returned something unexpected. Please try again." }, { status: 502 });
  }
}
