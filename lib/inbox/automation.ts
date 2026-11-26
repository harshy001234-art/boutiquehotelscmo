/**
 * Hourly inbox automations, triggered by an outside scheduler hitting /api/cron.
 * For each connected inbox: check for new enquiries, then, only if the hotel turned them on,
 *  - acknowledge brand-new enquiries ("we got your message, we'll reply soon"), once per guest,
 *  - send one gentle follow-up when a quote has gone quiet,
 *  - email the owner a morning briefing of guests still waiting.
 * Automatic emails never mention prices or availability, and never go to old backlog.
 */
import type { Lead } from "./analyze";
import { TYPE_LABEL } from "./analyze";
import { ackText, autoAnswer, draftFollowUp } from "./draft";
import type { HotelKB } from "../profile";
import { adminDocs, inboxCreds, scanInbox, sendToGuest } from "./server";

export type Automation = {
  briefing?: boolean;
  briefingTo?: string;
  briefingHour?: number; // hotel's local hour, default 8
  timezone?: string; // IANA, e.g. America/New_York
  autoAck?: boolean;
  /** "ack" = short "we got it" note; "answer" = also answer their questions from the hotel's saved answers. */
  ackMode?: "ack" | "answer";
  ackWithin?: string; // "within a few hours"
  autoFollowUp?: boolean;
  followUpDays?: number; // default 3
};

type Profile = { name?: string; signer?: string; signerRole?: string; voice?: string; avgRate?: number; bookingUrl?: string; replyEmail?: string; kb?: HotelKB };

const ACK_WINDOW = 6 * 36e5; // only acknowledge enquiries that arrived in the last 6 hours
const FOLLOW_MAX_AGE = 14 * 864e5;

const unwrap = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(unwrap);
  if (v && typeof v === "object") { const o = v as Record<string, unknown>; if (Array.isArray(o.__a) && Object.keys(o).length === 1) return (o.__a as unknown[]).map(unwrap); return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, unwrap(x)])); }
  return v;
};

function localParts(tz: string, at = new Date()) {
  try {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false });
    const p = Object.fromEntries(f.formatToParts(at).map((x) => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24 };
  } catch { return localParts("America/New_York", at); }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const ago = (t: number) => { const h = (Date.now() - t) / 36e5; return h < 48 ? `${Math.max(1, Math.round(h))}h` : `${Math.round(h / 24)} days`; };

function briefingHtml(hotel: string, waiting: Lead[], autoSent: { ack: number; follow: number }, site: string) {
  const unanswered = waiting.filter((l) => l.state === "needs-reply"), follow = waiting.filter((l) => l.state === "follow-up");
  const value = waiting.reduce((t, l) => t + (l.value || 0), 0);
  const rows = waiting.slice(0, 8).map((l) => `<tr><td style="padding:12px 0;border-top:1px solid #f0eee8"><b style="font-weight:600;color:#001f1f">${esc(l.guestName)}</b><br><span style="color:#5c7070;font-size:13px">${TYPE_LABEL[l.type]} · ${l.state === "follow-up" ? `quote quiet for ${ago(l.lastOutAt || l.lastInAt)}` : `waiting ${ago(l.lastInAt)}`}${l.rooms ? ` · ${l.rooms} room${l.rooms === 1 ? "" : "s"}` : ""}${l.arrival ? ` · ${l.arrival}` : ""}</span></td><td style="padding:12px 0;border-top:1px solid #f0eee8;text-align:right;font-weight:600;color:#001f1f;white-space:nowrap">${l.value ? money(l.value) : ""}</td></tr>`).join("");
  const auto = autoSent.ack || autoSent.follow ? `<p style="font-size:13px;color:#5c7070;margin:18px 0 0">In the last day we automatically sent ${[autoSent.ack && `${autoSent.ack} acknowledgement${autoSent.ack === 1 ? "" : "s"}`, autoSent.follow && `${autoSent.follow} follow-up${autoSent.follow === 1 ? "" : "s"}`].filter(Boolean).join(" and ")} for you.</p>` : "";
  return `<!DOCTYPE html><html><body style="margin:0;background:#f7f6f2"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f6f2;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:20px;padding:32px;font-family:Helvetica,Arial,sans-serif;color:#22383a">
<tr><td style="font-size:13px;color:#5c7070">Morning briefing · ${esc(hotel)}</td></tr>
<tr><td style="padding-top:10px;font-size:26px;font-weight:500;color:#001f1f;line-height:1.2">${waiting.length} guest${waiting.length === 1 ? " is" : "s are"} waiting on you${value ? `, about ${money(value)} in bookings` : ""}</td></tr>
<tr><td style="padding-top:8px;font-size:15px;color:#5c7070">${unanswered.length} unanswered · ${follow.length} quote${follow.length === 1 ? "" : "s"} to follow up. Replies are drafted and ready.</td></tr>
<tr><td style="padding-top:14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:15px">${rows}</table>${auto}</td></tr>
<tr><td style="padding-top:22px"><a href="${site}/inbox" style="display:inline-block;background:#001f1f;color:#fff;text-decoration:none;padding:13px 22px;border-radius:999px;font-weight:600">Open your inbox</a></td></tr>
<tr><td style="padding-top:24px;font-size:12px;color:#8a9a99">You get this when guests are waiting. Turn it off in Inbox → Automations.</td></tr>
</table></td></tr></table></body></html>`;
}

async function brevoSend(to: string, subject: string, html: string) {
  const key = (process.env.BREVO_API_KEY || "").trim(), from = (process.env.BREVO_SENDER_EMAIL || "").trim();
  if (!key || !from) throw new Error("Brevo not configured");
  const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": key, accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({ sender: { name: "boutiquehotelscmo", email: from }, to: [{ email: to }], subject, htmlContent: html, tags: ["briefing"] }) });
  if (!r.ok) throw new Error(`Brevo ${r.status}`);
}

/** Run everything for one hotel. Errors stay inside so one mailbox can't stop the others. */
export async function runForHotel(uid: string, site: string) {
  const db = adminDocs();
  const hotelRef = db.collection("hotels").doc(uid);
  const [hotelSnap, metaSnap] = await Promise.all([hotelRef.get(), hotelRef.collection("meta").doc("inbox").get()]);
  const profile = (unwrap(hotelSnap.data()?.profile) || {}) as Profile;
  const meta = (metaSnap.data() || {}) as { automation?: Automation; lastBriefingDate?: string; email?: string };
  const a = meta.automation || {};
  const log: string[] = [];

  try { await scanInbox(uid, 14, profile.avgRate || 0); } catch (e) { log.push(`scan: ${(e as Error).message}`); }
  const leads = (await hotelRef.collection("leads").get()).docs.map((d) => d.data() as Lead).filter((l) => !l.ignored);
  const now = Date.now();
  let acks = 0, follows = 0;

  if (a.autoAck || a.autoFollowUp) {
    const c = await inboxCreds(uid);
    for (const l of leads) {
      try {
        if (a.autoAck && l.state === "needs-reply" && !l.ackSentAt && now - l.lastInAt < ACK_WINDOW && acks < 20) {
          const body = a.ackMode === "answer" ? autoAnswer(l, { name: profile.name || "", signer: profile.signer || "", signerRole: profile.signerRole || "", voice: profile.voice || "", bookingUrl: profile.bookingUrl, kb: profile.kb }, a.ackWithin || "as soon as possible") : ackText(l, profile, a.ackWithin || "as soon as possible");
          await sendToGuest(uid, l, l.subject, body, "ack", c);
          await hotelRef.collection("leads").doc(l.id).set({ ackSentAt: now }, { merge: true });
          acks++;
        } else if (a.autoFollowUp && l.state === "follow-up" && !l.followUpSentAt && l.lastOutAt && now - l.lastOutAt < FOLLOW_MAX_AGE
          && now - l.lastOutAt >= (a.followUpDays || 3) * 864e5 && !(l.stageByHand && (l.stage === "confirmed" || l.stage === "lost")) && follows < 20) {
          const d = draftFollowUp(l, { name: profile.name || "", signer: profile.signer || "", signerRole: profile.signerRole || "", voice: profile.voice || "" });
          await sendToGuest(uid, l, d.subject, d.body, "follow-up", c);
          await hotelRef.collection("leads").doc(l.id).set({ followUpSentAt: now, lastOutAt: now, state: "replied" }, { merge: true });
          follows++;
        }
      } catch (e) { log.push(`send ${l.id}: ${(e as Error).message}`); }
    }
  }

  // Morning briefing, once per local day, only when someone is waiting.
  if (a.briefing && a.briefingTo) {
    const { date, hour } = localParts(a.timezone || "America/New_York");
    if (hour >= (a.briefingHour ?? 8) && meta.lastBriefingDate !== date) {
      const fresh = (await hotelRef.collection("leads").get()).docs.map((d) => d.data() as Lead).filter((l) => !l.ignored && (l.state === "needs-reply" || l.state === "follow-up"));
      const dayAgo = now - 864e5;
      const sent = { ack: leads.filter((l) => (l.ackSentAt || 0) > dayAgo).length + acks, follow: leads.filter((l) => (l.followUpSentAt || 0) > dayAgo).length + follows };
      if (fresh.length) {
        fresh.sort((x, y) => (y.value || 0) - (x.value || 0));
        try { await brevoSend(a.briefingTo, `${fresh.length} guest${fresh.length === 1 ? "" : "s"} waiting on ${profile.name || "you"}`, briefingHtml(profile.name || "Your hotel", fresh, sent, site)); log.push("briefing sent"); }
        catch (e) { log.push(`briefing: ${(e as Error).message}`); }
      }
      await hotelRef.collection("meta").doc("inbox").set({ lastBriefingDate: date }, { merge: true });
    }
  }
  await hotelRef.collection("meta").doc("inbox").set({ lastAutoAt: now, lastAutoLog: log.slice(0, 10) }, { merge: true });
  return { uid, acks, follows, log };
}

/** All connected inboxes, one after another. */
export async function runAll(site: string) {
  const db = adminDocs();
  const lockRef = db.collection("system").doc("cron");
  const lock = await lockRef.get();
  if (lock.exists && Date.now() - ((lock.data() as { at?: number }).at || 0) < 10 * 60_000) return { skipped: "already running" };
  await lockRef.set({ at: Date.now() });
  const out = [];
  try {
    for (const d of (await db.collection("inboxes").get()).docs) {
      try { out.push(await runForHotel(d.id, site)); } catch (e) { out.push({ uid: d.id, error: (e as Error).message }); }
    }
  } finally { await lockRef.set({ at: 0, last: Date.now(), hotels: out.length }); }
  return { hotels: out.length };
}
