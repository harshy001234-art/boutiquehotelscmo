/**
 * Hotel inbox over IMAP (read) and SMTP (send), server only.
 * The password is encrypted (AES-256-GCM) and stored in Firestore inboxes/{uid},
 * which client rules never expose. Only booking enquiries are kept: guest, dates,
 * rooms, state and a short snippet, never whole mailboxes.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { lookup } from "dns/promises";
import { isIP } from "net";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import nodemailer from "nodemailer";
import { adminDb } from "../firebaseAdmin";
import { buildLeads, isSystemSender, normSubject, type Lead, type Msg } from "./analyze";
import { aiEnabled, aiUnderstand } from "./aiServer";
import { missingFor, typeFor, type Intent } from "./understand";
import { roomsFor } from "../rooms";
import type { HotelKB } from "../profile";
import { mergeJourney, stayFromLead, type JourneySettings } from "../journey";
import { msAuthorizeUrl, msEnabled, msExchangeCode, msMe, msReadMailbox, msRefresh, msReply, msSend } from "./graph";
import { gAuthorizeUrl, gEnabled, gExchangeCode, gMe, gReadMailbox, gRefresh, gSend } from "./gmail";

export class InboxError extends Error { constructor(msg: string, public status = 400) { super(msg); } }

export type ImapCreds = { kind?: "imap"; email: string; password: string; imapHost: string; imapPort: number; smtpHost: string; smtpPort: number };
export type MsCreds = { kind: "ms"; email: string; refresh: string };
export type GoogleCreds = { kind: "google"; email: string; refresh: string };
/** Mail arrives by forwarding to {fwd}@INBOUND_DOMAIN; optional `send` lets us reply from the hotel's own address. */
export type ForwardCreds = { kind: "forward"; email: string; fwd: string; send?: GoogleCreds | MsCreds };
export type Creds = ImapCreds | MsCreds | GoogleCreds | ForwardCreds;
export type InboxMeta = { email: string; imapHost: string; connectedAt: number; forwardTo?: string; sendVia?: "google" | "ms"; lastInboundAt?: number; forwardConfirm?: { code?: string; link?: string; at: number }; lastScanAt?: number; lastScanDays?: number; scanned?: number; found?: number; error?: string };

export const PRESETS: Record<string, { imap: string; smtp: string; smtpPort: number }> = {
  "imap.gmail.com": { imap: "imap.gmail.com", smtp: "smtp.gmail.com", smtpPort: 465 },
  "imap.hostinger.com": { imap: "imap.hostinger.com", smtp: "smtp.hostinger.com", smtpPort: 465 },
  "imap.secureserver.net": { imap: "imap.secureserver.net", smtp: "smtpout.secureserver.net", smtpPort: 465 },
  "imap.zoho.com": { imap: "imap.zoho.com", smtp: "smtp.zoho.com", smtpPort: 465 },
  "imap.mail.yahoo.com": { imap: "imap.mail.yahoo.com", smtp: "smtp.mail.yahoo.com", smtpPort: 465 },
  "imap.mail.me.com": { imap: "imap.mail.me.com", smtp: "smtp.mail.me.com", smtpPort: 587 },
  "imap.fastmail.com": { imap: "imap.fastmail.com", smtp: "smtp.fastmail.com", smtpPort: 465 },
};

function key() {
  const secret = process.env.INBOX_SECRET || process.env.FIREBASE_SERVICE_ACCOUNT || "";
  if (!secret) throw new InboxError("Inbox connection isn't switched on yet.", 503);
  return createHash("sha256").update("bhcmo-inbox:" + secret).digest();
}
function seal(text: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}
function open(sealed: string) {
  const [iv, tag, enc] = sealed.split(".").map((s) => Buffer.from(s, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

/** Only real public mail servers: no internal addresses, no odd ports. */
async function checkHost(host: string, port: number, allowed: number[]) {
  if (!/^(?=.{4,253}$)([a-z0-9-]+\.)+[a-z]{2,}$/i.test(host) || isIP(host)) throw new InboxError("Enter the mail server name, like imap.yourhost.com.");
  if (!allowed.includes(port)) throw new InboxError(`Port ${port} isn't supported here. Use ${allowed.join(" or ")}.`);
  let addrs: { address: string }[] = [];
  try { addrs = await lookup(host, { all: true }); } catch { throw new InboxError(`We couldn't find the mail server ${host}. Check the spelling.`); }
  const priv = /^(10\.|127\.|0\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1$|f[cd]|fe80:)/i;
  if (!addrs.length || addrs.some((a) => priv.test(a.address))) throw new InboxError("That mail server address isn't allowed.");
}

function friendly(e: unknown) {
  const m = String((e as { responseText?: string; message?: string })?.responseText || (e as Error)?.message || e);
  if (/AUTHENTICATIONFAILED|Invalid credentials|authenticat|LOGIN failed|Username and Password not accepted|535/i.test(m)) return "The email or password wasn't accepted. For Gmail, use an app password, not your normal password.";
  if (/Application-specific password required|app password/i.test(m)) return "Your email provider needs an app password. Create one and paste it here.";
  if (/IMAP access is disabled|IMAP is disabled|not enabled for IMAP/i.test(m)) return "IMAP is switched off for this mailbox. Turn on IMAP in your email settings, then try again.";
  if (/ETIMEDOUT|ECONNREFUSED|ENOTFOUND|timeout/i.test(m)) return "We couldn't reach the mail server. Check the server name and try again.";
  return "We couldn't connect to the mailbox. Check the details and try again.";
}

function imapClient(c: ImapCreds) {
  return new ImapFlow({ host: c.imapHost, port: c.imapPort, secure: true, auth: { user: c.email, pass: c.password }, logger: false, socketTimeout: 60_000, connectionTimeout: 20_000, greetingTimeout: 15_000 } as ConstructorParameters<typeof ImapFlow>[0]);
}

const docs = () => { const db = adminDb(); if (!db) throw new InboxError("Inbox connection isn't switched on yet.", 503); return db; };
const metaRef = (uid: string) => docs().collection("hotels").doc(uid).collection("meta").doc("inbox");

export async function connectInbox(uid: string, input: { email: string; password: string; imapHost: string; imapPort?: number; smtpHost?: string; smtpPort?: number }) {
  const email = (input.email || "").trim().toLowerCase();
  const password = (input.password || "").replace(/\s+/g, input.imapHost === "imap.gmail.com" ? "" : " ").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InboxError("Enter the hotel's email address.");
  if (!password) throw new InboxError("Enter the password or app password.");
  const imapHost = (input.imapHost || "").trim().toLowerCase();
  const preset = PRESETS[imapHost];
  const c: ImapCreds = { kind: "imap", email, password, imapHost, imapPort: Number(input.imapPort) || 993,
    smtpHost: (input.smtpHost || preset?.smtp || imapHost.replace(/^imap\./, "smtp.")).trim().toLowerCase(), smtpPort: Number(input.smtpPort) || preset?.smtpPort || 465 };
  await checkHost(c.imapHost, c.imapPort, [993]);
  await checkHost(c.smtpHost, c.smtpPort, [465, 587]);
  const client = imapClient(c);
  try { await client.connect(); await client.mailboxOpen("INBOX", { readOnly: true }); }
  catch (e) { console.error("inbox connect", (e as Error).message); throw new InboxError(friendly(e)); }
  finally { await client.logout().catch(() => undefined); }
  await storeCreds(uid, c);
  const meta: InboxMeta = { email, imapHost, connectedAt: Date.now() };
  await metaRef(uid).set(meta);
  return meta;
}

export async function disconnectInbox(uid: string) {
  const c = await creds(uid).catch(() => null);
  if (c?.kind === "forward") await docs().collection("inboundAddrs").doc(c.fwd).delete();
  await docs().collection("inboxes").doc(uid).delete();
  await metaRef(uid).delete();
}

/** Save credentials (encrypted). */
export async function storeCreds(uid: string, c: Creds) {
  await docs().collection("inboxes").doc(uid).set({ sealed: seal(JSON.stringify(c)), email: c.email, kind: c.kind || "imap", updatedAt: Date.now() });
}

/** A fresh Outlook access token; Microsoft rotates refresh tokens, so the new one is saved. */
async function msAccess(uid: string, c: MsCreds) {
  try {
    const t = await msRefresh(c.refresh);
    if (t.refresh_token && t.refresh_token !== c.refresh) { c.refresh = t.refresh_token; await storeCreds(uid, c); }
    return t.access_token;
  } catch (e) {
    await metaRef(uid).set({ error: "Your Outlook connection has expired. Please connect your inbox again." }, { merge: true }).catch(() => undefined);
    throw new InboxError("Your Outlook connection has expired. Please connect your inbox again.", 409);
  }
}

/** A fresh Gmail access token from the saved refresh token. */
async function gAccess(uid: string, c: GoogleCreds) {
  try { return (await gRefresh(c.refresh)).access_token; }
  catch {
    await metaRef(uid).set({ error: "Your Google connection has expired. Please connect your inbox again." }, { merge: true }).catch(() => undefined);
    throw new InboxError("Your Google connection has expired. Please connect your inbox again.", 409);
  }
}
const mailHtml = (body: string, footer = "") => `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1f2a2a">${body.trim().split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("")}${footer ? `<p style="margin:22px 0 0;font-size:12px;color:#8a9a99">${esc(footer)}</p>` : ""}</div>`;

async function creds(uid: string): Promise<Creds> {
  const snap = await docs().collection("inboxes").doc(uid).get();
  if (!snap.exists) throw new InboxError("Connect your inbox first.", 404);
  try { return JSON.parse(open((snap.data() as { sealed: string }).sealed)) as Creds; }
  catch { throw new InboxError("Please connect your inbox again.", 409); }
}

const MAX_IN = 600, MAX_BODIES = 250;

/** Read the last `days` of INBOX and Sent, find enquiries, and save them as leads. */
export async function scanInbox(uid: string, days: number, rate: number) {
  const c = await creds(uid);
  days = Math.min(Math.max(Math.round(days) || 30, 1), 90);
  let read: { msgs: Msg[]; scanned: number };
  try {
    const sys = (f: string) => isSystemSender(f, c.email.split("@")[1]);
    read = c.kind === "forward" ? await storedMail(uid, days)
      : c.kind === "ms" ? await msReadMailbox(await msAccess(uid, c), c.email, days, sys)
      : c.kind === "google" ? await gReadMailbox(await gAccess(uid, c), c.email, days, sys)
      : await readMailbox(c, days);
  }
  catch (e) {
    if (e instanceof InboxError) throw e;
    console.error("inbox scan", (e as Error).message);
    await metaRef(uid).set({ error: friendly(e) }, { merge: true });
    throw new InboxError(friendly(e), 502);
  }
  const leads = buildLeads(read.msgs, { hotelEmail: c.email, rate });
  await understandLeads(uid, leads, rate);
  await saveLeads(uid, leads, Date.now() - days * 864e5);
  const meta: Partial<InboxMeta> = { lastScanAt: Date.now(), lastScanDays: days, scanned: read.scanned, found: leads.length, error: "" };
  await metaRef(uid).set(meta, { merge: true });
  return { scanned: read.scanned, found: leads.length };
}

/**
 * Read each enquiry once per new guest message: what they want, only the details they wrote,
 * and what is still missing. The value comes from the hotel's own room prices.
 */
async function understandLeads(uid: string, leads: Lead[], rate: number) {
  const hotelDoc = (await docs().collection("hotels").doc(uid).get()).data() as { profile?: { kb?: HotelKB } } | undefined;
  const kb = hotelDoc?.profile?.kb || {};
  const old = new Map((await docs().collection("hotels").doc(uid).collection("leads").get()).docs.map((d) => [d.id, d.data() as Partial<Lead>]));
  let calls = 0;
  for (const l of leads) {
    const readFor = l.lastInMessageId || String(l.lastInAt);
    const o = old.get(l.id);
    const keepType = l.type === "cancellation";
    if (o?.readFor === readFor && o.intent) {
      Object.assign(l, { intent: o.intent, asks: o.asks || [], missing: o.missing || [], quotes: o.quotes || {}, readFor, rooms: o.rooms ?? null, guests: o.guests ?? null, nights: o.nights ?? null, arrival: o.arrival ?? null, departure: o.departure ?? null, budget: o.budget ?? null });
      if (!keepType && o.type) l.type = o.type;
    } else if (aiEnabled() && calls < 20 && Date.now() - l.lastInAt < 60 * 864e5) {
      calls++;
      const u = await aiUnderstand(l.thread || l.snippet, l.subject, l.lastInAt);
      if (u) {
        Object.assign(l, { intent: u.intent, asks: u.asks, missing: u.missing, quotes: u.quotes, readFor, rooms: u.rooms, guests: u.guests, nights: u.nights, arrival: u.arrival, departure: u.departure, budget: u.budget, datesText: "" });
        if (!keepType) l.type = typeFor(u.intent);
      }
    }
    if (!l.intent) {
      // Without AI: the strict reader's values, and the type as the intent.
      const intent: Intent = l.type === "general" ? "question" : (l.type as Intent);
      l.intent = intent; l.missing = missingFor({ intent, rooms: l.rooms, guests: l.guests, nights: l.nights, arrival: l.arrival, departure: l.departure });
    }
    // Value from the hotel's own prices; only with a stated length of stay.
    if (!o?.valueByHand) {
      const price = roomsFor(kb, l.guests, l.rooms)[0]?.price || 0;
      void rate;
      l.value = price && l.nights ? Math.round(price * l.nights * (l.rooms || 1)) : l.budget ?? null;
    }
  }
}

/** INBOX and Sent for the last `days`, as plain messages. */
export async function readMailbox(c: ImapCreds, days: number) {
  const since = new Date(Date.now() - days * 864e5);
  const client = imapClient(c);
  const msgs: Msg[] = [];
  const domain = c.email.split("@")[1];
  let scanned = 0;
  try {
    await client.connect();
    // Incoming: cheap envelope pass first, then bodies only for likely guests.
    const lock = await client.getMailboxLock("INBOX", { readOnly: true });
    const candidates: number[] = [];
    try {
      const uids = ((await client.search({ since }, { uid: true })) || []) as number[];
      const recent = uids.slice(-MAX_IN);
      scanned = recent.length;
      if (recent.length) {
        for await (const m of client.fetch(recent, { uid: true, envelope: true, headers: ["list-unsubscribe", "list-id", "precedence", "auto-submitted", "x-autoreply"] }, { uid: true })) {
          const from = m.envelope?.from?.[0]?.address?.toLowerCase() || "";
          const h = (m.headers?.toString("utf8") || "").toLowerCase();
          if (!from || from === c.email || isSystemSender(from, domain)) continue;
          if (/list-unsubscribe:|list-id:|precedence:\s*(bulk|list|junk)|auto-submitted:\s*auto-|x-autoreply/.test(h)) continue;
          candidates.push(m.uid);
        }
      }
      for await (const m of client.fetch(candidates.slice(-MAX_BODIES), { uid: true, source: { start: 0, maxLength: 48_000 } } as Parameters<typeof client.fetch>[1], { uid: true })) {
        const p = await simpleParser(m.source as Buffer).catch(() => null);
        if (!p) continue;
        const from = p.from?.value?.[0];
        if (!from?.address) continue;
        msgs.push({ dir: "in", date: (p.date || new Date()).getTime(), from: from.address.toLowerCase(), fromName: from.name, to: [c.email], subject: p.subject || "",
          text: (p.text || "").slice(0, 8000), messageId: p.messageId, references: Array.isArray(p.references) ? p.references : p.references ? [p.references] : [] });
      }
    } finally { lock.release(); }

    // Outgoing: only messages to the guests we found.
    const guests = new Set(msgs.map((m) => m.from));
    const boxes = await client.list();
    const sent = boxes.find((b) => b.specialUse === "\\Sent")?.path || boxes.find((b) => /^(inbox[./])?sent( items| messages| mail)?$/i.test(b.path))?.path;
    if (sent && guests.size) {
      const lock2 = await client.getMailboxLock(sent, { readOnly: true }).catch(() => null);
      if (lock2) try {
        const uids = ((await client.search({ since }, { uid: true })) || []) as number[];
        const mine: number[] = [];
        for await (const m of client.fetch(uids.slice(-MAX_IN), { uid: true, envelope: true }, { uid: true })) {
          const to = [...(m.envelope?.to || []), ...(m.envelope?.cc || [])].map((a) => a.address?.toLowerCase() || "");
          if (to.some((t) => guests.has(t))) mine.push(m.uid);
        }
        for await (const m of client.fetch(mine.slice(-MAX_BODIES), { uid: true, source: { start: 0, maxLength: 32_000 } } as Parameters<typeof client.fetch>[1], { uid: true })) {
          const p = await simpleParser(m.source as Buffer).catch(() => null);
          if (!p) continue;
          const to = [p.to, p.cc].flat().filter(Boolean).flatMap((x) => (Array.isArray(x) ? x : [x])).flatMap((x) => x!.value.map((v: { address?: string }) => (v.address || "").toLowerCase()));
          const auto = String(p.headers.get("x-bhcmo-auto") || "") as Msg["auto"];
          msgs.push({ dir: "out", date: (p.date || new Date()).getTime(), from: c.email, to, subject: p.subject || "", text: (p.text || "").slice(0, 6000), messageId: p.messageId, auto: auto || undefined });
        }
      } finally { lock2.release(); }
    }
  } finally { await client.logout().catch(() => undefined); }
  return { msgs, scanned };
}

/** Merge new scan results with what staff already changed by hand. */
async function saveLeads(uid: string, leads: Lead[], since: number) {
  const col = docs().collection("hotels").doc(uid).collection("leads");
  const existing = new Map((await col.get()).docs.map((d) => [d.id, d.data() as Partial<Lead>]));
  // Earlier versions keyed enquiries by guest only: keep those ids for the same guest and subject.
  const legacy = new Map<string, string>();
  for (const [id, o] of existing) if (o.guestEmail && o.subject) legacy.set(`${o.guestEmail}\u0000${normSubject(o.subject).toLowerCase()}`, id);
  for (const l of leads) { const old = legacy.get(`${l.guestEmail}\u0000${normSubject(l.subject).toLowerCase()}`); if (old && old !== l.id && !leads.some((x) => x.id === old)) l.id = old; }
  let batch = docs().batch(), n = 0;
  for (const l of leads) {
    const old = existing.get(l.id);
    const next: Lead = { ...l };
    if (old?.stageByHand) { next.stage = old.stage as Lead["stage"]; next.stageByHand = true; }
    if (old?.valueByHand) { next.value = old.value ?? null; next.valueByHand = true; }
    if (old?.notes) next.notes = old.notes;
    if (old?.ignored) next.ignored = true;
    if (old?.ackSentAt) next.ackSentAt = old.ackSentAt;
    if (old?.atRiskAt) next.atRiskAt = Math.min(old.atRiskAt, next.atRiskAt ?? Infinity);
    if (old?.lostReason) next.lostReason = old.lostReason;
    if (old?.proposalId) next.proposalId = old.proposalId;
    if (old?.awaitingBooking) next.awaitingBooking = true;
    // Enquiries from the hotel's public page aren't in the mailbox: keep their newest message and history.
    if (old?.source) {
      next.source = old.source;
      next.firstAt = Math.min(old.firstAt ?? next.firstAt, next.firstAt);
      if ((old.lastInAt ?? 0) > next.lastInAt) {
        next.lastInAt = old.lastInAt!; next.snippet = old.snippet || next.snippet;
        if (!next.lastOutAt || next.lastOutAt < old.lastInAt!) next.state = "needs-reply";
      }
    }
    if (old?.stage === next.stage && old.stageAt) next.stageAt = old.stageAt;
    else if (old && old.stage !== next.stage) next.stageAt = Date.now();
    if (old?.followUpSentAt) next.followUpSentAt = old.followUpSentAt;
    // Staff marked it done: keep it done unless the guest wrote again after that.
    if (old?.stageByHand && (old.stage === "confirmed" || old.stage === "lost") && next.lastInAt <= (old.stageAt ?? 0)) next.state = "replied";
    const clean = JSON.parse(JSON.stringify(next));
    // Unchanged enquiries aren't written again: every write is also a read for each open inbox.
    if (old && same(old, clean)) continue;
    batch.set(col.doc(l.id), clean);
    if (++n % 400 === 0) { await batch.commit(); batch = docs().batch(); }
  }
  // Bookings confirmed by email join the guest journey.
  for (const l of leads) {
    const old = existing.get(l.id);
    if (l.stage === "confirmed" && old?.stage !== "confirmed" && !old?.stageByHand) await ensureStay(uid, l);
  }
  // Drop old results from this period that no longer read as enquiries, unless staff worked on them.
  const found = new Set(leads.map((l) => l.id));
  for (const [id, old] of existing) {
    if (found.has(id) || old.source || old.stageByHand || old.notes || old.valueByHand || (old.firstAt ?? 0) < since) continue;
    batch.delete(col.doc(id));
    if (++n % 400 === 0) { await batch.commit(); batch = docs().batch(); }
  }
  await batch.commit();
}

const sortKeys = (v: unknown): unknown => (Array.isArray(v) ? v.map(sortKeys) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, sortKeys((v as Record<string, unknown>)[k])])) : v);
const same = (a: unknown, b: unknown) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

/** Send a reply from the hotel's own mailbox, in the guest's thread. */
export async function sendReply(uid: string, leadId: string, subject: string, body: string) {
  if (!body.trim()) throw new InboxError("The reply is empty.");
  const ref = docs().collection("hotels").doc(uid).collection("leads").doc(leadId);
  const snap = await ref.get();
  if (!snap.exists) throw new InboxError("That enquiry wasn't found.", 404);
  const lead = snap.data() as Lead;
  await sendToGuest(uid, lead, subject, body);
  const now = Date.now();
  await ref.set({ lastOutAt: now, state: "replied", ...(lead.stageByHand ? {} : { stage: lead.stage === "new" ? "replied" : lead.stage }), updatedAt: now }, { merge: true });
  return { ok: true };
}

/** Deliver one email to a guest from the hotel's mailbox. `auto` marks automatic messages so scans can tell them apart. */
export async function sendToGuest(uid: string, lead: Lead, subject: string, body: string, auto?: "ack" | "follow-up", c?: Creds) {
  c = c || (await creds(uid));
  if (c.kind === "forward") {
    if (!c.send) throw new InboxError("Sending from here isn't set up yet. Use Reply in Gmail, or allow sending in Inbox.", 409);
    await sendToGuest(uid, lead, subject, body, auto, c.send);
    await storeMail(uid, [{ dir: "out", date: Date.now(), from: c.email, to: [lead.guestEmail], subject: subject || lead.subject, text: body, auto }]);
    return;
  }
  // Reply to the guest's latest message under its own subject, or Gmail starts a new thread.
  const base = lead.lastInMessageId && lead.lastInSubject ? lead.lastInSubject : subject || lead.subject;
  const subj = /^re:/i.test(base) ? base : `Re: ${normSubject(base) || lead.subject}`;
  if (c.kind === "ms") {
    const access = await msAccess(uid, c);
    try { if (lead.lastInGraphId) await msReply(access, lead.lastInGraphId, body, auto); else await msSend(access, lead.guestEmail, subj, body, "", auto); }
    catch (e) { console.error("outlook send", (e as Error).message); throw new InboxError("Couldn't send from your Outlook mailbox. Please try again.", 502); }
    return;
  }
  if (c.kind === "google") {
    const access = await gAccess(uid, c);
    try { await gSend(access, { from: c.email, to: lead.guestEmail, subject: subj, text: body.trim(), html: mailHtml(body), inReplyTo: lead.lastInMessageId || undefined, references: lead.references, threadId: lead.lastInGraphId || undefined, auto }); }
    catch (e) { console.error("gmail send", (e as Error).message); throw new InboxError("Couldn't send from your Gmail. Please try again.", 502); }
    return;
  }
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1f2a2a">${body.trim().split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("")}</div>`;
  // Our own marker only: an "Auto-Submitted" header makes Gmail split the message into its own thread.
  const headers = auto ? { "X-BHCMO-Auto": auto } : undefined;
  const transport = nodemailer.createTransport({ host: c.smtpHost, port: c.smtpPort, secure: c.smtpPort === 465, auth: { user: c.email, pass: c.password }, connectionTimeout: 20_000 });
  let raw: Buffer;
  try {
    const info = await transport.sendMail({ from: c.email, to: lead.guestEmail, subject: subj, text: body.trim(), html, headers,
      inReplyTo: lead.lastInMessageId || undefined, references: lead.references?.length ? lead.references : undefined });
    if (!info.accepted?.length) throw new Error("not accepted");
    // A copy for the hotel's Sent folder (Gmail files it by itself).
    raw = await new Promise<Buffer>((res, rej) => nodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail({ from: c!.email, to: lead.guestEmail, subject: subj, text: body.trim(), html, headers, messageId: info.messageId, inReplyTo: lead.lastInMessageId || undefined, date: new Date() }, (err, i) => (err ? rej(err) : res(i.message as Buffer))));
  } catch (e) { console.error("inbox send", (e as Error).message); throw new InboxError(friendly(e).replace("connect to the mailbox", "send from your mailbox"), 502); }
  if (c.imapHost !== "imap.gmail.com") {
    const client = imapClient(c);
    try { await client.connect(); const sent = (await client.list()).find((b) => b.specialUse === "\\Sent")?.path; if (sent) await client.append(sent, raw, ["\\Seen"]); }
    catch { /* the guest got it; the Sent copy is a nice-to-have */ } finally { await client.logout().catch(() => undefined); }
  }
}

export { creds as inboxCreds, docs as adminDocs };

const TZ = /^[A-Za-z_]+(\/[A-Za-z_+-]+){1,2}$/;
/** Save the hotel's automation choices (validated). */
export async function saveAutomation(uid: string, a: Record<string, unknown>) {
  const email = String(a.briefingTo || "").trim().toLowerCase();
  if ((a.briefing || a.monthlyReport) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InboxError("Enter the owner's email address.");
  const clean = {
    briefing: !!a.briefing, monthlyReport: !!a.monthlyReport, briefingTo: email.slice(0, 200), briefingHour: Math.min(Math.max(Math.round(Number(a.briefingHour) || 8), 5), 12),
    timezone: TZ.test(String(a.timezone || "")) ? String(a.timezone) : "America/New_York",
    autoAck: !!a.autoAck, ackMode: a.ackMode === "answer" ? "answer" : "ack", ackWithin: ["as soon as possible", "within a few hours", "within one business day", "by tomorrow morning"].includes(String(a.ackWithin)) ? String(a.ackWithin) : "as soon as possible",
    autoFollowUp: !!a.autoFollowUp, followUpDays: Math.min(Math.max(Math.round(Number(a.followUpDays) || 3), 2), 10),
  };
  await metaRef(uid).set({ automation: clean }, { merge: true });
  return clean;
}

/** Add a confirmed enquiry to the hotel's stays (for guest-journey emails) and to its guest list. */
export async function ensureStay(uid: string, l: Lead) {
  const db = docs();
  const st = stayFromLead(l);
  const ref = db.collection("hotels").doc(uid).collection("stays").doc(st.id);
  if (!(await ref.get()).exists) await ref.set(JSON.parse(JSON.stringify(st)));
  const g = db.collection("hotels").doc(uid).collection("guests").doc(l.guestEmail.toLowerCase().replace(/\//g, "_"));
  if (!(await g.get()).exists) await g.set({ email: l.guestEmail.toLowerCase(), name: l.guestName, tag: "Booked", added: new Date().toISOString() });
}

const clip = (s: unknown, n: number) => String(s ?? "").slice(0, n);
/** Save guest-journey settings and register the hotel for the hourly runner. */
export async function saveJourney(uid: string, input: Partial<JourneySettings> & { timezone?: string }) {
  const j = mergeJourney(input);
  const step = (x: JourneySettings["welcome"], days: number[]) => ({ on: !!x.on, days: days.includes(Number(x.days)) ? Number(x.days) : days[Math.min(1, days.length - 1)], subject: clip(x.subject, 200), body: clip(x.body, 4000) });
  const review = clip(j.reviewUrl, 500).trim();
  if (review && !/^https:\/\/[^\s]+\.[^\s]+/i.test(review)) throw new InboxError("The review link should start with https://");
  const clean: JourneySettings = {
    welcome: step(j.welcome, [1, 2, 3, 5, 7]), thanks: step(j.thanks, [1, 2, 3]), comeback: step(j.comeback, [60, 90, 120, 180]),
    reviewUrl: review, offer: clip(j.offer, 300),
  };
  for (const k of ["welcome", "thanks", "comeback"] as const) if (clean[k].on && (!clean[k].subject.trim() || !clean[k].body.trim())) throw new InboxError("Each email you switch on needs a subject and a message.");
  const tz = TZ.test(String(input.timezone || "")) ? String(input.timezone) : "America/New_York";
  const db = docs();
  await db.collection("hotels").doc(uid).collection("meta").doc("journey").set({ ...clean, timezone: tz, updatedAt: Date.now() });
  const any = clean.welcome.on || clean.thanks.on || clean.comeback.on;
  if (any) await db.collection("journeys").doc(uid).set({ on: true, updatedAt: Date.now() }); else await db.collection("journeys").doc(uid).delete();
  return clean;
}

/** A new (not reply) email from the hotel's own mailbox. Returns false when no mailbox is connected. */
export async function sendFromHotel(uid: string, to: string, subject: string, body: string, footer = "") {
  const snap = await docs().collection("inboxes").doc(uid).get();
  if (!snap.exists) return false;
  let c = await creds(uid);
  if (c.kind === "forward") { if (!c.send) return false; c = c.send; }
  if (c.kind === "ms") { await msSend(await msAccess(uid, c), to, subject, body, footer, "journey"); return true; }
  if (c.kind === "google") { await gSend(await gAccess(uid, c), { from: c.email, to, subject, text: body.trim() + (footer ? `\n\n${footer}` : ""), html: mailHtml(body, footer), auto: "journey" }); return true; }
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1f2a2a">${body.trim().split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("")}${footer ? `<p style="margin:22px 0 0;font-size:12px;color:#8a9a99">${esc(footer)}</p>` : ""}</div>`;
  const transport = nodemailer.createTransport({ host: c.smtpHost, port: c.smtpPort, secure: c.smtpPort === 465, auth: { user: c.email, pass: c.password }, connectionTimeout: 20_000 });
  const info = await transport.sendMail({ from: c.email, to, subject, text: body.trim() + (footer ? `\n\n${footer}` : ""), html, headers: { "X-BHCMO-Auto": "journey" } });
  if (!info.accepted?.length) throw new Error("not accepted");
  return true;
}

/** Step 1 of "Sign in with Microsoft": a one-time state tied to this hotel. */
export async function msStart(uid: string, site: string) {
  if (!msEnabled()) throw new InboxError("Outlook connection isn't switched on yet.", 503);
  const state = randomBytes(24).toString("base64url");
  await docs().collection("oauthStates").doc(state).set({ uid, exp: Date.now() + 10 * 60_000 });
  return { url: msAuthorizeUrl(site, state) };
}

/** Step 2: Microsoft sends the hotel back with a code. Returns where to send the browser. */
export async function msFinish(code: string, state: string, site: string) {
  const ref = docs().collection("oauthStates").doc(state);
  const snap = await ref.get();
  if (!snap.exists) return "/inbox?ms=expired";
  const { uid, exp } = snap.data() as { uid: string; exp: number };
  await ref.delete();
  if (Date.now() > exp) return "/inbox?ms=expired";
  try {
    const t = await msExchangeCode(code, site);
    if (!t.refresh_token) return "/inbox?ms=failed&why=no_refresh_token";
    const me = await msMe(t.access_token).catch((e) => { throw new Error(`me:${(e as Error).message.replace(/[^\w: -]/g, "").slice(0, 60)}`); });
    if (!me.email) return "/inbox?ms=failed&why=no_email";
    await storeCreds(uid, { kind: "ms", email: me.email, refresh: t.refresh_token });
    await metaRef(uid).set({ email: me.email, imapHost: "outlook", connectedAt: Date.now() });
    return "/inbox?ms=connected";
  } catch (e) { const why = (e as Error).message.replace(/[^\w: -]/g, "").slice(0, 80); console.error("ms finish", why); return `/inbox?ms=failed&why=${encodeURIComponent(why)}`; }
}

/** "Continue with Google", step 1: a one-time state tied to this hotel. */
export async function gStart(uid: string, site: string, hint?: string) {
  if (!gEnabled()) throw new InboxError("Google sign-in isn't switched on yet. Please use an app password for now.", 503);
  const state = randomBytes(24).toString("base64url");
  await docs().collection("oauthStates").doc(state).set({ uid, exp: Date.now() + 10 * 60_000 });
  return { url: gAuthorizeUrl(site, state, hint && /^[^\s@]+@[^\s@]+$/.test(hint) ? hint : undefined) };
}

/** Step 2: Google sends the hotel back with a code. Returns where to send the browser. */
export async function gFinish(code: string, state: string, site: string, scope: string) {
  const ref = docs().collection("oauthStates").doc(state);
  const snap = await ref.get();
  if (!snap.exists) return "/inbox?g=expired";
  const { uid, exp } = snap.data() as { uid: string; exp: number };
  await ref.delete();
  if (Date.now() > exp) return "/inbox?g=expired";
  if (!/gmail\.send/.test(scope)) return "/inbox?g=scopes";
  try {
    const t = await gExchangeCode(code, site);
    if (!t.refresh_token) return "/inbox?g=failed&why=no_refresh_token";
    const me = await gMe(t.access_token);
    if (!me.email) return "/inbox?g=failed&why=no_email";
    const send: GoogleCreds = { kind: "google", email: me.email, refresh: t.refresh_token };
    const cur = await creds(uid).catch(() => null);
    if (cur?.kind !== "forward") return "/inbox?g=forward-first";
    if (cur.email !== me.email) return `/inbox?g=other&email=${encodeURIComponent(me.email)}`;
    await storeCreds(uid, { ...cur, send });
    await metaRef(uid).set({ sendVia: "google" }, { merge: true });
    return "/inbox?g=connected";
  } catch (e) { const why = (e as Error).message.replace(/[^\w: -]/g, "").slice(0, 80); console.error("google finish", why); return `/inbox?g=failed&why=${encodeURIComponent(why)}`; }
}


/* ---------- Forwarding: mail comes in by Gmail/Workspace auto-forward, replies still go from the hotel's address ---------- */

export const inboundDomain = () => (process.env.INBOUND_DOMAIN || "in.boutiquehotelscmo.com").toLowerCase();
const mailCol = (uid: string) => docs().collection("hotels").doc(uid).collection("mail");
type Stored = Msg & { at: number };

/** Turn on forwarding for this hotel: a private address only our server knows about. */
export async function connectForward(uid: string, emailIn: string) {
  const email = (emailIn || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InboxError("Enter the hotel's email address.");
  const cur = await creds(uid).catch(() => null);
  // Readable and tied to the hotel (e.g. reservations.grandhotel-k3f9), with a short random tail so it can't be guessed.
  const same = cur?.kind === "forward" && cur.email === email && !/^h[0-9a-f]{14}$/.test(cur.fwd);
  const base = (email.split("@")[0] + "." + (email.split("@")[1] || "").split(".")[0]).replace(/gmail$|googlemail$/, "").toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, "").slice(0, 28) || "hotel";
  const fwd = same ? (cur as ForwardCreds).fwd : `${base}-${randomBytes(3).toString("hex").slice(0, 4)}`;
  if (cur?.kind === "forward" && cur.fwd !== fwd) await docs().collection("inboundAddrs").doc(cur.fwd).delete();
  const send = cur?.kind === "forward" && cur.email === email ? cur.send : undefined;
  await docs().collection("inboundAddrs").doc(fwd).set({ uid, email, createdAt: Date.now() });
  await storeCreds(uid, { kind: "forward", email, fwd, ...(send ? { send } : {}) });
  const meta: InboxMeta = { email, imapHost: "forward", connectedAt: Date.now(), forwardTo: `${fwd}@${inboundDomain()}`, ...(send ? { sendVia: send.kind === "ms" ? "ms" : "google" } : {}) };
  await metaRef(uid).set(meta);
  return meta;
}

/** Stop sending from the hotel's own address (forwarding keeps working). */
export async function dropSend(uid: string) {
  const c = await creds(uid);
  if (c.kind !== "forward") return;
  await storeCreds(uid, { kind: "forward", email: c.email, fwd: c.fwd });
  await metaRef(uid).set({ sendVia: null }, { merge: true });
}

export async function storeMail(uid: string, msgs: Msg[]) {
  const batch = docs().batch();
  for (const m of msgs) {
    const id = createHash("sha1").update(`${m.messageId || ""}|${m.dir}|${m.date}|${m.from}|${m.subject}`).digest("hex").slice(0, 24);
    batch.set(mailCol(uid).doc(id), JSON.parse(JSON.stringify({ ...m, text: (m.text || "").slice(0, 6000), at: Date.now() })));
  }
  await batch.commit();
}

/** Mail that reached us by forwarding, read back like a mailbox. */
async function storedMail(uid: string, days: number) {
  const since = Date.now() - days * 864e5;
  const snap = await mailCol(uid).where("date", ">=", since).get();
  const msgs = snap.docs.map((d) => d.data() as Stored);
  return { msgs: msgs as Msg[], scanned: msgs.length };
}

type Inbound = {
  MessageId?: string; InReplyTo?: string; Subject?: string; SentAtDate?: string; RawTextBody?: string; ExtractedMarkdownMessage?: string; RawHtmlBody?: string;
  From?: { Address?: string; Name?: string }; ReplyTo?: { Address?: string; Name?: string } | null; To?: { Address?: string }[]; Recipients?: string[];
  Headers?: Record<string, string | string[]>;
};

const strip = (h: string) => h.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, " ").replace(/<br\s*\/?>|<\/p>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/[ \t]+/g, " ").trim();
const hdr = (h: Inbound["Headers"], k: string) => { if (!h) return ""; const e = Object.entries(h).find(([n]) => n.toLowerCase() === k); const v = e?.[1]; return Array.isArray(v) ? v.join(" ") : v || ""; };

/** One email from the inbound webhook. Keeps guest enquiries only; everything else is dropped unread. */
export async function handleInbound(it: Inbound) {
  const rcpts = [...(it.Recipients || []), ...(it.To || []).map((t) => t.Address || "")].map((a) => a.toLowerCase());
  const dom = "@" + inboundDomain();
  const token = rcpts.find((a) => a.endsWith(dom))?.split("@")[0];
  if (!token) return "no-recipient";
  const map = await docs().collection("inboundAddrs").doc(token).get();
  if (!map.exists) return "unknown";
  const { uid, email } = map.data() as { uid: string; email: string };
  const from = (it.ReplyTo?.Address || it.From?.Address || "").toLowerCase();
  const subject = it.Subject || "";
  const text = (it.RawTextBody || it.ExtractedMarkdownMessage || strip(it.RawHtmlBody || "")).trim();

  // Gmail's "confirm forwarding" message: show the code in Inbox so the hotel can finish setup.
  if (/forwarding-noreply@google\.com/.test(from) || /forwarding confirmation/i.test(subject)) {
    const code = (text.match(/confirmation code:?\s*(\d{6,12})/i) || subject.match(/#(\d{6,12})/) || [])[1];
    const link = (text.match(/https:\/\/mail(?:-settings)?\.google\.com\/mail\/[^\s>"]+/) || [])[0];
    await metaRef(uid).set({ forwardConfirm: { code: code || "", link: link || "", at: Date.now() }, lastInboundAt: Date.now() }, { merge: true });
    return "confirm";
  }
  await metaRef(uid).set({ lastInboundAt: Date.now() }, { merge: true });
  if (!from || from === email || isSystemSender(from, email.split("@")[1])) return "skipped";
  if (hdr(it.Headers, "list-unsubscribe") || hdr(it.Headers, "list-id") || /bulk|list|junk/i.test(hdr(it.Headers, "precedence")) || /auto-replied|auto-generated/i.test(hdr(it.Headers, "auto-submitted"))) return "skipped";

  const msg: Msg = { dir: "in", date: Date.parse(it.SentAtDate || "") || Date.now(), from, fromName: it.ReplyTo?.Name || it.From?.Name || "", to: [email], subject, text: text.slice(0, 6000),
    messageId: it.MessageId || hdr(it.Headers, "message-id") || undefined, references: hdr(it.Headers, "references").split(/\s+/).filter(Boolean) };
  // Keep it if it reads as an enquiry, or the guest already has one with us (a follow-up question).
  const isLead = buildLeads([msg], { hotelEmail: email, rate: 0 }).length > 0;
  const known = !isLead && !(await mailCol(uid).where("from", "==", from).limit(1).get()).empty;
  if (!isLead && !known) return "not-enquiry";
  await storeMail(uid, [msg]);
  const prof = (await docs().collection("hotels").doc(uid).get()).data()?.profile as { avgRate?: number } | undefined;
  await scanInbox(uid, 30, Number(prof?.avgRate) || 0).catch((e) => console.error("inbound scan", (e as Error).message));
  return "saved";
}

/** Staff replied in Gmail themselves: record it so the enquiry stops showing as waiting. */
export async function markReplied(uid: string, leadId: string, text = "") {
  const c = await creds(uid);
  const lead = (await docs().collection("hotels").doc(uid).collection("leads").doc(leadId).get()).data() as Lead | undefined;
  if (!lead) throw new InboxError("Enquiry not found.", 404);
  if (c.kind === "forward") await storeMail(uid, [{ dir: "out", date: Date.now(), from: c.email, to: [lead.guestEmail], subject: lead.lastInSubject || lead.subject, text: text || "(replied in Gmail)" }]);
  await docs().collection("hotels").doc(uid).collection("leads").doc(leadId).set({ state: "replied", lastOutAt: Date.now() }, { merge: true });
}
