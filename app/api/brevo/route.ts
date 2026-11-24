import { NextResponse } from "next/server";
import { putImage } from "@/lib/imageCache";

export const runtime = "nodejs";
export const maxDuration = 120;

const BASE = process.env.BREVO_API_BASE || "https://api.brevo.com/v3";
type Sender = { name: string; email: string };
type Contact = { email: string; name?: string };
type Body =
  | { action: "check"; apiKey: string }
  | { action: "test"; apiKey: string; sender: Sender; replyTo?: string; to: string; subject: string; preheader?: string; html: string }
  | { action: "send"; apiKey: string; sender: Sender; replyTo?: string; name: string; subject: string; preheader?: string; html: string; contacts: Contact[]; scheduledAt?: string };

class BrevoError extends Error { constructor(msg: string, public status = 400) { super(msg); } }

async function brevo<T = Record<string, unknown>>(key: string, path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(BASE + path, { ...init, headers: { "api-key": key, accept: "application/json", "content-type": "application/json", ...(init.headers || {}) }, cache: "no-store" });
  const text = await r.text();
  const data = text ? JSON.parse(text) : {};
  if (!r.ok) {
    if (r.status === 401) throw new BrevoError("Brevo didn't accept this API key. Copy it again from Brevo: SMTP & API → API keys.", 401);
    if (r.status === 402) throw new BrevoError("Your Brevo account doesn't have enough email credits for this send.", 402);
    throw new BrevoError(`Brevo: ${data.message || r.statusText}`, r.status);
  }
  return data as T;
}

function origin(req: Request) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "");
  const h = req.headers;
  const host = h.get("x-forwarded-host") || h.get("host") || new URL(req.url).host;
  const proto = h.get("x-forwarded-proto")?.split(",")[0] || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Move embedded photos into the Brevo image gallery and point the email at them. */
async function hostImages(req: Request, key: string, html: string) {
  const found = [...new Set(html.match(/data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+/g) || [])];
  const base = origin(req);
  for (const [i, uri] of found.entries()) {
    const [, type, b64] = uri.match(/^data:(image\/\w+);base64,(.*)$/)!;
    const buf = Buffer.from(b64, "base64");
    if (buf.length > 2_000_000) throw new BrevoError("One of the photos is larger than 2 MB, Brevo's limit. Try a smaller photo.");
    const id = putImage(buf, type);
    const up = await brevo<{ url: string }>(key, "/emailCampaigns/images", { method: "POST", body: JSON.stringify({ imageUrl: `${base}/api/brevo/img/${id}.jpg`, name: `bhcmo-${Date.now()}-${i + 1}.jpg` }) });
    html = html.split(uri).join(up.url);
  }
  return html;
}

const firstName = (n?: string) => (n || "").trim().split(/\s+/)[0] || "";

export async function POST(req: Request) {
  let b: Body;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Bad request" }, { status: 400 }); }
  if (!b.apiKey?.trim()) return NextResponse.json({ error: "Add your Brevo API key first." }, { status: 400 });
  const key = b.apiKey.trim();
  try {
    if (b.action === "check") {
      const acc = await brevo<{ email: string; companyName?: string; plan?: { type: string; credits?: number; creditsType?: string }[] }>(key, "/account");
      const s = await brevo<{ senders?: { id: number; name: string; email: string; active: boolean }[] }>(key, "/senders");
      const credits = acc.plan?.find((p) => p.creditsType === "sendLimit" || p.type)?.credits;
      return NextResponse.json({ email: acc.email, company: acc.companyName, credits, senders: (s.senders || []).map(({ name, email, active }) => ({ name, email, active })) });
    }

    if (b.action === "test") {
      let html = b.html.replace(/\{\{first_name\}\}/g, "friend").replace(/\{\{unsubscribe_url\}\}/g, "#");
      html = await hostImages(req, key, html);
      await brevo(key, "/smtp/email", { method: "POST", body: JSON.stringify({ sender: b.sender, to: [{ email: b.to }], replyTo: b.replyTo ? { email: b.replyTo } : undefined, subject: `[Test] ${b.subject}`, htmlContent: html }) });
      return NextResponse.json({ ok: true });
    }

    if (b.action === "send") {
      const contacts = (b.contacts || []).filter((c) => /.+@.+\..+/.test(c.email));
      if (!contacts.length) throw new BrevoError("There are no guests to send to.");
      // 1. A folder and a fresh list for this send
      const folders = await brevo<{ folders?: { id: number; name: string }[] }>(key, "/contacts/folders?limit=50&offset=0");
      let folderId = folders.folders?.find((f) => f.name === "boutiquehotelscmo")?.id;
      if (!folderId) folderId = (await brevo<{ id: number }>(key, "/contacts/folders", { method: "POST", body: JSON.stringify({ name: "boutiquehotelscmo" }) })).id;
      const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
      const list = await brevo<{ id: number }>(key, "/contacts/lists", { method: "POST", body: JSON.stringify({ name: `${b.name} · ${stamp}`, folderId }) });
      // 2. Import the guests and wait until Brevo has added them
      const imp = await brevo<{ processId: number }>(key, "/contacts/import", { method: "POST", body: JSON.stringify({ listIds: [list.id], updateExistingContacts: true, emptyContactsAttributes: false, jsonBody: contacts.map((c) => ({ email: c.email.toLowerCase(), attributes: firstName(c.name) ? { FIRSTNAME: firstName(c.name) } : {} })) }) });
      for (let i = 0; i < 40; i++) {
        const p = await brevo<{ status: string }>(key, `/processes/${imp.processId}`);
        if (p.status === "completed") break;
        if (i === 39) throw new BrevoError("Brevo is still importing your guests. Try sending again in a minute.");
        await new Promise((r) => setTimeout(r, 1500));
      }
      // 3. Photos, merge tags, campaign
      let html = b.html.replace(/\{\{first_name\}\}/g, "{{ contact.FIRSTNAME | default : 'friend' }}").replace(/\{\{unsubscribe_url\}\}/g, "{{ unsubscribe }}");
      html = await hostImages(req, key, html);
      const camp = await brevo<{ id: number }>(key, "/emailCampaigns", { method: "POST", body: JSON.stringify({ name: b.name, subject: b.subject, previewText: b.preheader, sender: b.sender, replyTo: b.replyTo || b.sender.email, htmlContent: html, recipients: { listIds: [list.id] }, ...(b.scheduledAt ? { scheduledAt: b.scheduledAt } : {}) }) });
      if (!b.scheduledAt) await brevo(key, `/emailCampaigns/${camp.id}/sendNow`, { method: "POST" });
      return NextResponse.json({ ok: true, campaignId: camp.id, listId: list.id, count: contacts.length, scheduled: !!b.scheduledAt });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    const err = e as BrevoError;
    return NextResponse.json({ error: err.message || "Brevo request failed" }, { status: err.status && err.status >= 400 ? err.status : 502 });
  }
}
