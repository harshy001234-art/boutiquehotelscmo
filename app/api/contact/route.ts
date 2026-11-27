import { NextResponse } from "next/server";

const TO = (process.env.CONTACT_TO || "send@boutiquehotelscmo.com").trim();
const TOPICS = ["Help with my account", "Pricing for a hotel group", "Partnership", "Something else"];
const hits = new Map<string, number[]>();
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Contact form: sends the message to our inbox, with Reply-To set to the visitor. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, string>;
  if (b.website) return NextResponse.json({ ok: true }); // filled only by bots
  const name = String(b.name || "").trim().slice(0, 120);
  const email = String(b.email || "").trim().slice(0, 200);
  const hotel = String(b.hotel || "").trim().slice(0, 160);
  const message = String(b.message || "").trim().slice(0, 5000);
  const topic = TOPICS.includes(b.topic) ? b.topic : "Something else";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (message.length < 10) return NextResponse.json({ error: "Please write a little more so we can help." }, { status: 400 });

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (recent.length >= 5) return NextResponse.json({ error: "Too many messages in a short time. Please try again later." }, { status: 429 });
  hits.set(ip, [...recent, now]);

  const key = (process.env.BREVO_API_KEY || "").trim(), sender = (process.env.BREVO_SENDER_EMAIL || "").trim();
  if (!key || !sender) return NextResponse.json({ error: `Sending isn't available right now. Please email ${TO}.` }, { status: 503 });
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#001f1f">
    <p><b>${esc(topic)}</b></p>
    <p>From: ${esc(name || "(no name)")} &lt;${esc(email)}&gt;${hotel ? `<br>Hotel: ${esc(hotel)}` : ""}</p>
    <p style="white-space:pre-wrap;border-top:1px solid #e7e3da;padding-top:12px">${esc(message)}</p></div>`;
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", headers: { "api-key": key, accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({ sender: { name: "boutiquehotelscmo contact form", email: sender }, replyTo: { email, name: name || undefined }, to: [{ email: TO }], subject: `[Contact] ${topic}${hotel ? ` · ${hotel}` : ""}`, htmlContent: html, tags: ["contact"] }),
  }).catch(() => null);
  if (!r || !r.ok) return NextResponse.json({ error: `Your message didn't send. Please try again or email ${TO}.` }, { status: 502 });
  return NextResponse.json({ ok: true });
}
