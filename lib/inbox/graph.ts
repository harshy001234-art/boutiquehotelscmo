/**
 * Outlook / Microsoft 365 mailboxes through Microsoft Graph (free). The hotel signs in with
 * Microsoft once; we keep an encrypted refresh token. Needs MS_CLIENT_ID and MS_CLIENT_SECRET
 * from an Azure app registration with the redirect URI {site}/api/inbox/ms/callback.
 */
import type { Msg } from "./analyze";

const AUTH = "https://login.microsoftonline.com/common/oauth2/v2.0";
const GRAPH = "https://graph.microsoft.com/v1.0";
export const MS_SCOPES = "offline_access openid email User.Read Mail.Read Mail.Send";

export const msEnabled = () => !!process.env.MS_CLIENT_ID && !!process.env.MS_CLIENT_SECRET;
export const msRedirect = (site: string) => `${site}/api/inbox/ms/callback`;

export function msAuthorizeUrl(site: string, state: string) {
  const q = new URLSearchParams({ client_id: process.env.MS_CLIENT_ID || "", response_type: "code", redirect_uri: msRedirect(site), response_mode: "query", scope: MS_SCOPES, state, prompt: "select_account" });
  return `${AUTH}/authorize?${q}`;
}

type Tokens = { access_token: string; refresh_token?: string; expires_in: number };
async function token(body: Record<string, string>): Promise<Tokens> {
  const r = await fetch(`${AUTH}/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.MS_CLIENT_ID || "", client_secret: process.env.MS_CLIENT_SECRET || "", scope: MS_SCOPES, ...body }) });
  const d = (await r.json().catch(() => ({}))) as Tokens & { error?: string; error_description?: string };
  if (!r.ok || !d.access_token) {
    const code = (d.error_description || "").match(/AADSTS\d+/)?.[0] || "";
    throw new Error(`ms:${d.error || r.status}${code ? ":" + code : ""}`);
  }
  return d;
}
export const msExchangeCode = (code: string, site: string) => token({ grant_type: "authorization_code", code, redirect_uri: msRedirect(site) });
export const msRefresh = (refresh: string) => token({ grant_type: "refresh_token", refresh_token: refresh });

export async function graph<T>(access: string, path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(path.startsWith("http") ? path : GRAPH + path, { ...init, headers: { authorization: `Bearer ${access}`, "content-type": "application/json", Prefer: 'outlook.body-content-type="text"', ...(init.headers || {}) } });
  if (r.status === 202 || r.status === 204) return {} as T;
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Microsoft ${r.status}: ${(d as { error?: { code?: string } }).error?.code || "error"}`);
  return d as T;
}

export async function msMe(access: string) {
  const me = await graph<{ mail?: string; userPrincipalName?: string; displayName?: string }>(access, "/me?$select=mail,userPrincipalName,displayName");
  return { email: (me.mail || me.userPrincipalName || "").toLowerCase(), name: me.displayName || "" };
}

type GMsg = {
  id: string; subject?: string; receivedDateTime?: string; sentDateTime?: string; internetMessageId?: string;
  from?: { emailAddress?: { address?: string; name?: string } };
  toRecipients?: { emailAddress?: { address?: string } }[]; ccRecipients?: { emailAddress?: { address?: string } }[];
  body?: { content?: string }; internetMessageHeaders?: { name: string; value: string }[];
};

async function pages(access: string, first: string, max: number) {
  const out: GMsg[] = [];
  let url: string | undefined = first;
  while (url && out.length < max) {
    const d: { value: GMsg[]; "@odata.nextLink"?: string } = await graph(access, url);
    out.push(...d.value);
    url = d["@odata.nextLink"];
  }
  return out.slice(0, max);
}

/** Same shape as the IMAP reader: inbox + sent for the last `days`. */
export async function msReadMailbox(access: string, me: string, days: number, isSystem: (from: string) => boolean) {
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const sel = "$select=id,subject,from,toRecipients,ccRecipients,receivedDateTime,sentDateTime,internetMessageId,body,internetMessageHeaders";
  const inbox = await pages(access, `/me/mailFolders/inbox/messages?$filter=receivedDateTime ge ${since}&$orderby=receivedDateTime desc&$top=50&${sel}`, 400);
  const msgs: Msg[] = [];
  for (const m of inbox) {
    const from = m.from?.emailAddress?.address?.toLowerCase() || "";
    if (!from || from === me || isSystem(from)) continue;
    const h = (m.internetMessageHeaders || []).map((x) => `${x.name}: ${x.value}`.toLowerCase()).join("\n");
    if (/list-unsubscribe:|list-id:|precedence:\s*(bulk|list|junk)|auto-submitted:\s*auto-|x-autoreply/.test(h)) continue;
    msgs.push({ dir: "in", date: Date.parse(m.receivedDateTime || "") || Date.now(), from, fromName: m.from?.emailAddress?.name, to: [me], subject: m.subject || "",
      text: (m.body?.content || "").slice(0, 8000), messageId: m.internetMessageId, references: [], graphId: m.id });
  }
  const guests = new Set(msgs.map((m) => m.from));
  if (guests.size) {
    const sent = await pages(access, `/me/mailFolders/sentitems/messages?$filter=sentDateTime ge ${since}&$orderby=sentDateTime desc&$top=50&${sel}`, 400);
    for (const m of sent) {
      const to = [...(m.toRecipients || []), ...(m.ccRecipients || [])].map((r) => (r.emailAddress?.address || "").toLowerCase());
      if (!to.some((t) => guests.has(t))) continue;
      const auto = (m.internetMessageHeaders || []).find((x) => x.name.toLowerCase() === "x-bhcmo-auto")?.value as Msg["auto"];
      msgs.push({ dir: "out", date: Date.parse(m.sentDateTime || "") || Date.now(), from: me, to, subject: m.subject || "", text: (m.body?.content || "").slice(0, 6000), messageId: m.internetMessageId, auto: auto || undefined });
    }
  }
  return { msgs, scanned: inbox.length };
}

const html = (body: string, footer = "") => `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1f2a2a">${body.trim().split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${p.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!).replace(/\n/g, "<br>")}</p>`).join("")}${footer ? `<p style="margin:22px 0 0;font-size:12px;color:#8a9a99">${footer.replace(/[&<>]/g, "")}</p>` : ""}</div>`;
const marker = (auto?: string) => (auto ? [{ name: "X-BHCMO-Auto", value: auto }] : undefined);

/** Reply in the guest's thread (Outlook keeps it in Sent Items). */
export async function msReply(access: string, graphId: string, body: string, auto?: string) {
  await graph(access, `/me/messages/${encodeURIComponent(graphId)}/reply`, { method: "POST", body: JSON.stringify({ message: { body: { contentType: "HTML", content: html(body) }, internetMessageHeaders: marker(auto) } }) });
}

/** A new email from the hotel's Outlook mailbox. */
export async function msSend(access: string, to: string, subject: string, body: string, footer = "", auto?: string) {
  await graph(access, "/me/sendMail", { method: "POST", body: JSON.stringify({ message: { subject, body: { contentType: "HTML", content: html(body, footer) }, toRecipients: [{ emailAddress: { address: to } }], internetMessageHeaders: marker(auto) }, saveToSentItems: true }) });
}
