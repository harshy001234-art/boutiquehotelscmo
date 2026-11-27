/**
 * Gmail and Google Workspace mailboxes through the Gmail API. The hotel signs in with Google once
 * (no app password, works when Workspace admins block app passwords); we keep an encrypted refresh
 * token. Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET from a Google Cloud OAuth client whose
 * redirect URI is {site}/api/inbox/google/callback, with the Gmail API enabled.
 */
import nodemailer from "nodemailer";
import type { Msg } from "./analyze";

const AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";
/** Send only: a "sensitive" scope (free verification, no security assessment). Reading comes in by forwarding. */
export const G_SCOPES = "openid email https://www.googleapis.com/auth/gmail.send";

export const gEnabled = () => !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;
export const gRedirect = (site: string) => `${site}/api/inbox/google/callback`;

export function gAuthorizeUrl(site: string, state: string, hint?: string) {
  const q = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID || "", response_type: "code", redirect_uri: gRedirect(site), scope: G_SCOPES, state,
    access_type: "offline", prompt: "consent select_account", include_granted_scopes: "true", ...(hint ? { login_hint: hint } : {}) });
  return `${AUTH}?${q}`;
}

type Tokens = { access_token: string; refresh_token?: string; expires_in: number; scope?: string };
async function token(body: Record<string, string>): Promise<Tokens> {
  const r = await fetch(TOKEN, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID || "", client_secret: process.env.GOOGLE_CLIENT_SECRET || "", ...body }) });
  const d = (await r.json().catch(() => ({}))) as Tokens & { error?: string };
  if (!r.ok || !d.access_token) throw new Error(`google:${d.error || r.status}`);
  return d;
}
export const gExchangeCode = (code: string, site: string) => token({ grant_type: "authorization_code", code, redirect_uri: gRedirect(site) });
export const gRefresh = (refresh: string) => token({ grant_type: "refresh_token", refresh_token: refresh });

async function gmail<T>(access: string, path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(API + path, { ...init, headers: { authorization: `Bearer ${access}`, "content-type": "application/json", ...(init.headers || {}) } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Gmail ${r.status}: ${(d as { error?: { status?: string } }).error?.status || "error"}`);
  return d as T;
}

export async function gMe(access: string) {
  const r = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: `Bearer ${access}` } });
  const p = (await r.json().catch(() => ({}))) as { email?: string };
  return { email: (p.email || "").toLowerCase() };
}

type Part = { mimeType?: string; body?: { data?: string }; parts?: Part[]; headers?: { name: string; value: string }[] };
type GMsg = { id: string; threadId: string; internalDate?: string; payload?: Part };

const b64 = (s = "") => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
const stripHtml = (h: string) => h.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, " ").replace(/<br\s*\/?>|<\/p>|<\/div>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim();
function textOf(p?: Part): string {
  if (!p) return "";
  if (p.mimeType === "text/plain" && p.body?.data) return b64(p.body.data);
  for (const c of p.parts || []) { const t = textOf(c); if (t) return t; }
  if (p.mimeType === "text/html" && p.body?.data) return stripHtml(b64(p.body.data));
  return "";
}
const header = (m: GMsg, n: string) => m.payload?.headers?.find((h) => h.name.toLowerCase() === n)?.value || "";
const addr = (v: string) => (v.match(/<([^>]+)>/)?.[1] || v).trim().toLowerCase();
const nameOf = (v: string) => v.match(/^\s*"?([^"<]+?)"?\s*</)?.[1]?.trim();
const addrs = (v: string) => v.split(",").map(addr).filter((x) => x.includes("@"));

async function list(access: string, q: string, max: number) {
  const ids: string[] = [];
  let page: string | undefined;
  do {
    const d = await gmail<{ messages?: { id: string }[]; nextPageToken?: string }>(access, `/messages?q=${encodeURIComponent(q)}&maxResults=100${page ? `&pageToken=${page}` : ""}`);
    ids.push(...(d.messages || []).map((m) => m.id));
    page = d.nextPageToken;
  } while (page && ids.length < max);
  return ids.slice(0, max);
}
async function fetchAll(access: string, ids: string[]) {
  const out: GMsg[] = [];
  for (let i = 0; i < ids.length; i += 10) {
    const batch = await Promise.all(ids.slice(i, i + 10).map((id) => gmail<GMsg>(access, `/messages/${id}?format=full`).catch(() => null)));
    out.push(...batch.filter((m): m is GMsg => !!m));
  }
  return out;
}

/** Same shape as the IMAP reader: inbox + sent for the last `days`. `graphId` carries the Gmail thread id. */
export async function gReadMailbox(access: string, me: string, days: number, isSystem: (from: string) => boolean) {
  const inbox = await fetchAll(access, await list(access, `in:inbox newer_than:${days}d -category:promotions -category:social`, 400));
  const msgs: Msg[] = [];
  for (const m of inbox) {
    const fromH = header(m, "from"), from = addr(fromH);
    if (!from || from === me || isSystem(from)) continue;
    if (header(m, "list-unsubscribe") || header(m, "list-id") || /bulk|list|junk/i.test(header(m, "precedence")) || /^auto-/i.test(header(m, "auto-submitted"))) continue;
    msgs.push({ dir: "in", date: Number(m.internalDate) || Date.now(), from, fromName: nameOf(fromH), to: [me], subject: header(m, "subject"),
      text: textOf(m.payload).slice(0, 8000), messageId: header(m, "message-id") || undefined,
      references: header(m, "references").split(/\s+/).filter(Boolean), graphId: m.threadId });
  }
  const guests = new Set(msgs.map((m) => m.from));
  if (guests.size) {
    const sent = await fetchAll(access, await list(access, `in:sent newer_than:${days}d`, 400));
    for (const m of sent) {
      const to = [...addrs(header(m, "to")), ...addrs(header(m, "cc"))];
      if (!to.some((t) => guests.has(t))) continue;
      const auto = header(m, "x-bhcmo-auto") as Msg["auto"];
      msgs.push({ dir: "out", date: Number(m.internalDate) || Date.now(), from: me, to, subject: header(m, "subject"), text: textOf(m.payload).slice(0, 6000), messageId: header(m, "message-id") || undefined, auto: auto || undefined });
    }
  }
  return { msgs, scanned: inbox.length };
}

/** Send from the hotel's Gmail. With a thread id and In-Reply-To it lands in the guest's thread; Gmail files it in Sent. */
export async function gSend(access: string, o: { from: string; to: string; subject: string; text: string; html: string; inReplyTo?: string; references?: string[]; threadId?: string; auto?: string }) {
  const raw = await new Promise<Buffer>((res, rej) => nodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail({
    from: o.from, to: o.to, subject: o.subject, text: o.text, html: o.html, inReplyTo: o.inReplyTo, references: o.references?.length ? o.references : undefined,
    headers: o.auto ? { "X-BHCMO-Auto": o.auto } : undefined,
  }, (err, info) => (err ? rej(err) : res(info.message as Buffer))));
  await gmail(access, "/messages/send", { method: "POST", body: JSON.stringify({ raw: raw.toString("base64url"), ...(o.threadId ? { threadId: o.threadId } : {}) }) });
}
