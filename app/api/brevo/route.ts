import { NextResponse } from "next/server";
import { BillingError, billingEnabled, billingFor, checkSendAllowed, verifyFirebaseUser, type BillingStatus } from "@/lib/billing";
import { demoMode, firebaseConfig } from "@/lib/firebaseConfig";
import { putImage } from "@/lib/imageCache";
import { escapeEmail } from "@/lib/serviceEmail";

export const runtime = "nodejs";
export const maxDuration = 120;

/*
 * Two ways to send:
 *  - "platform": our own Brevo account (BREVO_API_KEY on the server). The hotel just presses Send.
 *    The email goes out as "<Hotel name> <BREVO_SENDER_EMAIL>" with Reply-To set to the hotel.
 *    Requires a signed-in Firebase user (or SENDING_ALLOW_DEMO=1 for local testing).
 *  - "own": the hotel's own Brevo API key (advanced option).
 */

const BASE = process.env.BREVO_API_BASE || "https://api.brevo.com/v3";
const PLATFORM_KEY = (process.env.BREVO_API_KEY || "").trim().replace(/^["']|["']$/g, "");
const PLATFORM_SENDER = (process.env.BREVO_SENDER_EMAIL || "").trim().replace(/^["']|["']$/g, "").toLowerCase();
const SENDER_DOMAIN = (process.env.BREVO_SENDER_DOMAIN || "").trim().toLowerCase(); // optional: authenticated domain, gives each hotel its own address
const MAX_PER_SEND = Number(process.env.SEND_MAX_RECIPIENTS || 2000);
const MAX_PER_DAY = Number(process.env.SEND_MAX_PER_DAY || 5000);
const MAX_TESTS_PER_DAY = 20;
const ALLOW_DEMO = process.env.SENDING_ALLOW_DEMO === "1";
const FIREBASE_KEY = demoMode ? "" : firebaseConfig.apiKey;

type Sender = { name: string; email: string };
type Contact = { email: string; name?: string };
type Common = { mode?: "platform" | "own"; apiKey?: string; idToken?: string; hotelName?: string; replyTo?: string };
type Body = Common & (
  | { action: "check" }
  | { action: "test"; sender?: Sender; to: string; subject: string; preheader?: string; html: string }
  | { action: "send"; sender?: Sender; name: string; subject: string; preheader?: string; html: string; contacts: Contact[]; scheduledAt?: string; consent?: boolean }
  | { action: "stats"; ids: number[] }
);

class BrevoError extends Error { constructor(msg: string, public status = 400) { super(msg); } }

async function brevo<T = Record<string, unknown>>(key: string, path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(BASE + path, { ...init, headers: { "api-key": key, accept: "application/json", "content-type": "application/json", ...(init.headers || {}) }, cache: "no-store" });
  const text = await r.text();
  let data: Record<string, unknown> = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text }; }
  if (!r.ok) {
    if (r.status === 401) throw new BrevoError("Brevo didn't accept the API key.", 401);
    if (r.status === 402) throw new BrevoError("Not enough email credits for this send.", 402);
    throw new BrevoError(`Sending failed: ${(data.message as string) || r.statusText}`, r.status);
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
    if (buf.length > 2_000_000) throw new BrevoError("One of the photos is larger than 2 MB, the email limit. Try a smaller photo.");
    const id = putImage(buf, type);
    const up = await brevo<{ url: string }>(key, "/emailCampaigns/images", { method: "POST", body: JSON.stringify({ imageUrl: `${base}/api/brevo/img/${id}.jpg`, name: `bhcmo-${Date.now()}-${i + 1}.jpg` }) });
    html = html.split(uri).join(up.url);
  }
  return html;
}

/** Verify a Firebase ID token with the Identity Toolkit REST API; returns the user's uid. */
async function verifyUser(idToken?: string): Promise<{ uid: string; email?: string }> {
  if (!FIREBASE_KEY) {
    if (ALLOW_DEMO) return { uid: "demo" };
    throw new BrevoError("Sending is switched on once real accounts are set up (Firebase).", 403);
  }
  if (!idToken) throw new BrevoError("Please log in again to send.", 401);
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_KEY}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken }) });
  const d = await r.json().catch(() => ({}));
  const u = d.users?.[0];
  if (!r.ok || !u?.localId) throw new BrevoError("Your session has expired. Please log in again.", 401);
  if (u.emailVerified === false) throw new BrevoError("Please confirm your email address first (check your inbox), then try again.", 403);
  return { uid: u.localId, email: u.email };
}

/** Simple per-user daily limits (in memory; resets when the server restarts). */
const g = globalThis as unknown as { __bhcmoQuota?: Map<string, { day: string; sent: number; tests: number }> };
const quota = (g.__bhcmoQuota ??= new Map());
function useQuota(uid: string, kind: "sent" | "tests", n: number) {
  const day = new Date().toISOString().slice(0, 10);
  const q = quota.get(uid);
  const cur = q && q.day === day ? q : { day, sent: 0, tests: 0 };
  const limit = kind === "sent" ? MAX_PER_DAY : MAX_TESTS_PER_DAY;
  if (cur[kind] + n > limit) throw new BrevoError(kind === "sent" ? `Daily limit reached (${MAX_PER_DAY.toLocaleString("en-US")} emails a day). Try again tomorrow or contact us to raise it.` : "Too many test emails today. Try again tomorrow.", 429);
  cur[kind] += n; quota.set(uid, cur);
}

/** Campaigns must use a sender that exists and is active in Brevo's Senders list. */
async function campaignSender(key: string, wanted: Sender): Promise<Sender> {
  const s = await brevo<{ senders?: { name: string; email: string; active: boolean }[] }>(key, "/senders");
  const active = (s.senders || []).filter((x) => x.active);
  const pick = active.find((x) => x.email.toLowerCase() === wanted.email.toLowerCase())
    || active.find((x) => x.email.toLowerCase() === PLATFORM_SENDER)
    || active.find((x) => SENDER_DOMAIN && x.email.toLowerCase().endsWith("@" + SENDER_DOMAIN));
  if (!pick) throw new BrevoError(`The sender ${wanted.email} isn't verified yet.`, 400);
  return { name: wanted.name, email: pick.email };
}

const firstName = (n?: string) => (n || "").trim().split(/\s+/)[0] || "";
const slug = (s: string) => s.toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9]+/g, "").slice(0, 30) || "hotel";
const isEmail = (s?: string) => !!s && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export async function GET() {
  return NextResponse.json({ platform: !!(PLATFORM_KEY && PLATFORM_SENDER), maxPerSend: MAX_PER_SEND, accounts: !!FIREBASE_KEY || ALLOW_DEMO });
}


// Gmail hides repeated content ("Show trimmed content") when an email looks like an earlier one in the
// same thread. A hidden code that is different on every send keeps the whole email visible.
function uniquify(html: string) {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  let n = 0;
  const tag = () => `<span style="display:none;font-size:0;line-height:0;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">${id}${n++}</span>`;
  return html
    .replace(/<body([^>]*)>/, (m) => `${m}${tag()}`)
    .replace(/<\/table>/g, (m) => `${m}${tag()}`)
    .replace(/<\/body>/, (m) => `${tag()}${m}`);
}

export async function POST(req: Request) {
  let b: Body;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Bad request" }, { status: 400 }); }
  const platform = b.mode !== "own";
  try {
    let key: string, sender: Sender, uid = "own";
    let plan: BillingStatus | null = null;
    if (platform) {
      if (!PLATFORM_KEY || !PLATFORM_SENDER) throw new BrevoError("Sending isn't set up on this server yet.", 503);
      uid = (await verifyUser(b.idToken)).uid;
      // Plan limits (free trial, Essential, Pro) apply to emails we send for the hotel.
      if (billingEnabled() && (b.action === "send" || b.action === "test")) {
        try { plan = await billingFor(await verifyFirebaseUser(b.idToken)); }
        catch (e) { if (e instanceof BillingError) throw new BrevoError(e.message, e.status); console.error("billing", e); }
      }
      key = PLATFORM_KEY;
      const name = (b.hotelName || "Your hotel").slice(0, 70);
      sender = { name, email: SENDER_DOMAIN ? `${slug(name)}@${SENDER_DOMAIN}` : PLATFORM_SENDER };
    } else {
      if (!b.apiKey?.trim()) throw new BrevoError("Add your Brevo API key first.");
      key = b.apiKey.trim();
      sender = ("sender" in b && b.sender) || { name: b.hotelName || "", email: "" };
    }
    const replyTo = isEmail(b.replyTo) ? b.replyTo : undefined;

    if (b.action === "check") {
      if (platform) return NextResponse.json({ ok: true, sender });
      const acc = await brevo<{ email: string; companyName?: string }>(key, "/account");
      const s = await brevo<{ senders?: { name: string; email: string; active: boolean }[] }>(key, "/senders");
      return NextResponse.json({ email: acc.email, company: acc.companyName, senders: (s.senders || []).map(({ name, email, active }) => ({ name, email, active })) });
    }

    if (b.action === "stats") {
      const ids = (b.ids || []).slice(0, 30);
      const out: Record<number, unknown> = {};
      for (const id of ids) {
        try {
          const c = await brevo<{ status: string; name?: string; tag?: string; sentDate?: string; scheduledAt?: string; statistics?: { globalStats?: Record<string, number> } }>(key, `/emailCampaigns/${id}?statistics=globalStats`);
          if (platform && !(c.name?.endsWith(`#${uid}`) || c.tag === `hotel-${uid}`)) continue; // only your own campaigns
          const s = c.statistics?.globalStats || {};
          out[id] = { status: c.status, sentDate: c.sentDate, scheduledAt: c.scheduledAt, sent: s.sent ?? 0, delivered: s.delivered ?? 0, opens: s.uniqueViews ?? 0, clicks: s.uniqueClicks ?? 0, unsubscribes: s.unsubscriptions ?? 0, bounces: (s.hardBounces ?? 0) + (s.softBounces ?? 0) };
        } catch { /* skip campaigns we can't read */ }
      }
      return NextResponse.json({ stats: out });
    }

    if (b.action === "test") {
      if (!isEmail(b.to)) throw new BrevoError("Enter a valid email for the test.");
      if (plan) { try { checkSendAllowed(uid, plan, 1, "test"); } catch (e) { if (e instanceof BillingError) throw new BrevoError(e.message, e.status); throw e; } }
      if (platform) useQuota(uid, "tests", 1);
      let html = b.html.replace(/\{\{first_name\}\}/g, "friend").replace(/\{\{unsubscribe_url\}\}/g, "#");
      html = uniquify(await hostImages(req, key, html));
      await brevo(key, "/smtp/email", { method: "POST", body: JSON.stringify({ sender, to: [{ email: b.to }], replyTo: replyTo ? { email: replyTo } : undefined, subject: `[Test] ${b.subject}`, htmlContent: html, tags: [`hotel-${uid}`, "test"] }) });
      return NextResponse.json({ ok: true });
    }

    if (b.action === "send") {
      if (platform && !b.consent) throw new BrevoError("Please confirm these guests agreed to hear from you.");
      if (platform && !replyTo) throw new BrevoError("Add a reply-to email in your hotel profile so guests can reply to you.");
      const contacts = [...new Map((b.contacts || []).filter((c) => isEmail(c.email)).map((c) => [c.email.toLowerCase(), c])).values()];
      if (!contacts.length) throw new BrevoError("There are no guests to send to.");
      if (contacts.length > MAX_PER_SEND) throw new BrevoError(`One send can go to up to ${MAX_PER_SEND.toLocaleString("en-US")} guests. Pick a smaller group.`);
      if (plan) { try { checkSendAllowed(uid, plan, contacts.length, "send"); } catch (e) { if (e instanceof BillingError) throw new BrevoError(e.message, e.status); throw e; } }
      if (platform) useQuota(uid, "sent", contacts.length);

      // 1. A folder per hotel and a fresh list for this send
      const folderName = platform ? `hotel-${uid}` : "boutiquehotelscmo";
      const folders = await brevo<{ folders?: { id: number; name: string }[] }>(key, "/contacts/folders?limit=50&offset=0");
      let folderId = folders.folders?.find((f) => f.name === folderName)?.id;
      if (!folderId) folderId = (await brevo<{ id: number }>(key, "/contacts/folders", { method: "POST", body: JSON.stringify({ name: folderName }) })).id;
      const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
      const list = await brevo<{ id: number }>(key, "/contacts/lists", { method: "POST", body: JSON.stringify({ name: `${b.name} · ${stamp}`, folderId }) });

      // 2. Import guests and wait until Brevo has added them
      const imp = await brevo<{ processId: number }>(key, "/contacts/import", { method: "POST", body: JSON.stringify({ listIds: [list.id], updateExistingContacts: true, emptyContactsAttributes: false, jsonBody: contacts.map((c) => ({ email: c.email.toLowerCase(), attributes: firstName(c.name) ? { FIRSTNAME: firstName(c.name) } : {} })) }) });
      for (let i = 0; i < 40; i++) {
        const p = await brevo<{ status: string }>(key, `/processes/${imp.processId}`);
        if (p.status === "completed") break;
        if (i === 39) throw new BrevoError("Still adding your guests. Try again in a minute.");
        await new Promise((r) => setTimeout(r, 1500));
      }

      // 3. Photos, merge tags, campaign
      let html = b.html.replace(/\{\{first_name\}\}/g, "{{ contact.FIRSTNAME | default : 'friend' }}").replace(/\{\{unsubscribe_url\}\}/g, "{{ unsubscribe }}");
      html = uniquify(await hostImages(req, key, html));
      const campSender = await campaignSender(key, sender);
      const camp = await brevo<{ id: number }>(key, "/emailCampaigns", { method: "POST", body: JSON.stringify({ name: `${b.name} #${uid}`, subject: b.subject, previewText: b.preheader, sender: campSender, replyTo: replyTo || campSender.email, htmlContent: html, recipients: { listIds: [list.id] }, ...(b.scheduledAt ? { scheduledAt: b.scheduledAt } : {}) }) });
      if (!b.scheduledAt) await brevo(key, `/emailCampaigns/${camp.id}/sendNow`, { method: "POST" });

      // 4. A copy for the hotel's own inbox
      if (replyTo) {
        const when = b.scheduledAt ? `scheduled for ${new Date(b.scheduledAt).toUTCString()}` : "sent just now";
        const note = `<table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px"><tr><td bgcolor="#eaf4e9" style="padding:14px 18px;border:1px solid #d4e5d7;border-radius:10px;color:#173e33;font:14px/1.5 Arial,sans-serif"><strong>Campaign copy</strong><br>“${escapeEmail(b.subject)}” was ${escapeEmail(when)} to ${contacts.length.toLocaleString("en-US")} guest${contacts.length === 1 ? "" : "s"}. Your Campaigns page shows delivery and engagement.</td></tr></table>`;
        const copy = html.replace(/\{\{ contact\.FIRSTNAME \| default : 'friend' \}\}/g, "friend").replace(/\{\{ unsubscribe \}\}/g, "#").replace(/<body[^>]*>/, (tag) => tag + note);
        const copyHtml = uniquify(copy);
        await brevo(key, "/smtp/email", { method: "POST", body: JSON.stringify({ sender, to: [{ email: replyTo }], subject: `[Sent] ${b.subject}`, htmlContent: copyHtml, tags: [`hotel-${uid}`, "sent-copy"] }) }).catch(() => undefined);
      }
      return NextResponse.json({ ok: true, campaignId: camp.id, listId: list.id, count: contacts.length, scheduled: !!b.scheduledAt });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    const err = e as BrevoError;
    return NextResponse.json({ error: err.message || "Sending failed" }, { status: err.status && err.status >= 400 ? err.status : 502 });
  }
}
