/**
 * Hourly inbox automations, triggered by an outside scheduler hitting /api/cron.
 * For each connected inbox: check for new enquiries, then, only if the hotel turned them on,
 *  - acknowledge brand-new enquiries ("we got your message, we'll reply soon"), once per guest,
 *  - send one gentle follow-up when a quote has gone quiet,
 *  - email the owner a morning briefing of guests still waiting.
 * Automatic emails never mention prices or availability, and never go to old backlog.
 */
import { isWaiting, needsReply } from "./waiting";
import type { Lead } from "./analyze";
import { TYPE_LABEL } from "./analyze";
import { ackText, autoAnswer, draftFollowUp } from "./draft";
import { aiReply } from "./aiServer";
import { nudgeUnbooked } from "../proposalServer";
const SITE_URL = "https://boutiquehotelscmo.com";
import { fmtHours, pct, results, usd } from "./results";
import { planOf, takeQuota } from "../planServer";
import { accessFor } from "../plan";
import type { HotelKB } from "../profile";
import { adminDocs, inboxCreds, scanInbox, sendFromHotel, sendToGuest } from "./server";
import { dueSteps, fillStep, mergeJourney, type Stay, type StepId } from "../journey";
import { upcomingEvents } from "../eventsServer";

type Peak = { name: string; date: string; venue: string; miles: number | null };
/** Big nights near the hotel in the next 14 days (Event Radar), for the Pro morning briefing. */
async function peaksNear(uid: string): Promise<Peak[]> {
  const slug = ((await adminDocs().collection("hotels").doc(uid).collection("meta").doc("listing").get()).data() as { slug?: string } | undefined)?.slug;
  if (!slug) return [];
  const soon = Date.now() + 14 * 864e5;
  return (await upcomingEvents()).filter((e) => e.at > Date.now() && e.at < soon && e.hotels.some((h) => h.slug === slug))
    .slice(0, 5).map((e) => ({ name: e.name, date: e.date, venue: e.venue, miles: e.hotels.find((h) => h.slug === slug)?.miles ?? null }));
}

export type Automation = {
  briefing?: boolean;
  briefingTo?: string;
  briefingHour?: number; // hotel's local hour, default 8
  monthlyReport?: boolean;
  timezone?: string; // IANA, e.g. America/New_York
  autoAck?: boolean;
  /** "ack" = short "we got it" note; "answer" = also answer their questions from the hotel's saved answers. */
  ackMode?: "ack" | "answer";
  ackWithin?: string; // "within a few hours"
  autoFollowUp?: boolean;
  followUpDays?: number; // default 3
};

type Profile = { address?: string; signerRole?: string; } & { name?: string; signer?: string; signerRole?: string; voice?: string; avgRate?: number; bookingUrl?: string; replyEmail?: string; kb?: HotelKB };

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

function briefingHtml(hotel: string, waiting: Lead[], autoSent: { ack: number; follow: number }, site: string, peaks: Peak[] = []) {
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const peakHtml = peaks.length ? `<p style="font-size:14px;color:#22383a;margin:22px 0 6px;font-weight:600">Busy nights coming up near you</p>${peaks.map((e) => `<div style="font-size:14px;color:#5c7070;padding:5px 0;border-top:1px solid #f0eee8"><b style="color:#001f1f;font-weight:600">${esc(day(e.date))}</b> · ${esc(e.name)} · ${esc(e.venue)}${e.miles != null ? ` · ${e.miles} mi` : ""}</div>`).join("")}<p style="font-size:13px;color:#5c7070;margin:8px 0 0">Demand rises on these dates. A good time to check your rates and send an offer.</p>` : "";
  const unanswered = waiting.filter(needsReply), follow = waiting.filter((l) => l.state === "follow-up");
  const value = waiting.filter((l) => l.stage !== "confirmed" && l.stage !== "lost").reduce((t, l) => t + (l.value || 0), 0);
  const rows = waiting.slice(0, 8).map((l) => `<tr><td style="padding:12px 0;border-top:1px solid #f0eee8"><b style="font-weight:600;color:#001f1f">${esc(l.guestName)}</b><br><span style="color:#5c7070;font-size:13px">${TYPE_LABEL[l.type]} · ${l.state === "follow-up" ? `quote quiet for ${ago(l.lastOutAt || l.lastInAt)}` : `waiting ${ago(l.lastInAt)}`}${l.rooms ? ` · ${l.rooms} room${l.rooms === 1 ? "" : "s"}` : ""}${l.arrival ? ` · ${l.arrival}` : ""}</span></td><td style="padding:12px 0;border-top:1px solid #f0eee8;text-align:right;font-weight:600;color:#001f1f;white-space:nowrap">${l.value ? money(l.value) : ""}</td></tr>`).join("");
  const auto = autoSent.ack || autoSent.follow ? `<p style="font-size:13px;color:#5c7070;margin:18px 0 0">In the last day we automatically sent ${[autoSent.ack && `${autoSent.ack} acknowledgement${autoSent.ack === 1 ? "" : "s"}`, autoSent.follow && `${autoSent.follow} follow-up${autoSent.follow === 1 ? "" : "s"}`].filter(Boolean).join(" and ")} for you.</p>` : "";
  return `<!DOCTYPE html><html><body style="margin:0;background:#f7f6f2"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f6f2;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:20px;padding:32px;font-family:Helvetica,Arial,sans-serif;color:#22383a">
<tr><td style="font-size:13px;color:#5c7070">Morning briefing · ${esc(hotel)}</td></tr>
${waiting.length ? `<tr><td style="padding-top:10px;font-size:26px;font-weight:500;color:#001f1f;line-height:1.2">${waiting.length} guest${waiting.length === 1 ? " is" : "s are"} waiting on you${value ? `, about ${money(value)} in bookings` : ""}</td></tr>
<tr><td style="padding-top:8px;font-size:15px;color:#5c7070">${unanswered.length} unanswered · ${follow.length} quote${follow.length === 1 ? "" : "s"} to follow up. Replies are drafted and ready.</td></tr>` : `<tr><td style="padding-top:10px;font-size:26px;font-weight:500;color:#001f1f;line-height:1.2">No one is waiting. ${peaks.length} busy night${peaks.length === 1 ? "" : "s"} coming up near you.</td></tr>`}
<tr><td style="padding-top:14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:15px">${rows}</table>${auto}${peakHtml}</td></tr>
<tr><td style="padding-top:22px"><a href="${site}/inbox" style="display:inline-block;background:#001f1f;color:#fff;text-decoration:none;padding:13px 22px;border-radius:999px;font-weight:600">Open your inbox</a></td></tr>
<tr><td style="padding-top:24px;font-size:12px;color:#8a9a99">You get this when guests are waiting or a busy night is near. Turn it off in Inbox → Automations.</td></tr>
</table></td></tr></table></body></html>`;
}

function reportHtml(hotel: string, label: string, r: ReturnType<typeof results>, site: string) {
  const tile = (big: string, small: string) => `<td width="50%" style="padding:6px"><div style="background:#f7f6f2;border-radius:14px;padding:16px"><div style="font-size:26px;font-weight:600;color:#001f1f">${big}</div><div style="font-size:13px;color:#5c7070;padding-top:4px">${small}</div></div></td>`;
  const reasons = r.reasons.length ? `<p style="font-size:14px;color:#22383a;margin:18px 0 6px;font-weight:600">Why enquiries were lost</p>${r.reasons.map(([w, n]) => `<div style="font-size:14px;color:#5c7070;padding:4px 0">${esc(w)}: ${n}</div>`).join("")}` : "";
  return `<!DOCTYPE html><html><body style="margin:0;background:#f7f6f2"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f6f2;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:20px;padding:32px;font-family:Helvetica,Arial,sans-serif;color:#22383a">
<tr><td style="font-size:13px;color:#5c7070">Monthly results · ${esc(hotel)}</td></tr>
<tr><td style="padding-top:10px;font-size:26px;font-weight:500;color:#001f1f;line-height:1.2">${esc(label)}: ${usd(r.bookedValue)} booked from your inbox</td></tr>
<tr><td style="padding-top:16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${tile(String(r.enquiries), "Enquiries")}${tile(`${r.confirmed} (${pct(r.conversion)})`, "Confirmed")}</tr><tr>${tile(usd(r.recoveredValue), "Recovered after a late reply or follow-up")}${tile(fmtHours(r.medianReplyHours), "Typical reply time")}</tr></table></td></tr>
<tr><td>${r.bookedValue ? `<div style="margin-top:16px;background:#eef8ee;border-radius:14px;padding:14px 16px;font-size:14px;color:#22383a"><b style="font-weight:600">Direct vs. OTA:</b> ${usd(r.bookedValue)} booked direct. Through a booking site at a typical 18% commission, about ${usd(Math.round(r.bookedValue * 0.18))} of that would have gone in fees.</div>` : ""}${reasons}${r.open ? `<p style="font-size:14px;color:#5c7070;margin-top:16px">${r.open} enquiries are still open${r.openValue ? `, about ${usd(r.openValue)}` : ""}.</p>` : ""}</td></tr>
<tr><td style="padding-top:20px"><a href="${site}/inbox" style="display:inline-block;background:#001f1f;color:#fff;text-decoration:none;padding:13px 22px;border-radius:999px;font-weight:600">See full results</a></td></tr>
<tr><td style="padding-top:22px;font-size:12px;color:#8a9a99">Values are estimates from each enquiry or the amount you set. Turn this email off in Inbox → Automations.</td></tr>
</table></td></tr></table></body></html>`;
}

export async function brevoSend(to: string, subject: string, html: string, from?: { name: string; replyTo?: string }) {
  const fromName = from;
  const key = (process.env.BREVO_API_KEY || "").trim(), sender = (process.env.BREVO_SENDER_EMAIL || "").trim();
  if (!key || !sender) throw new Error("Brevo not configured");
  const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": key, accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({ sender: { name: fromName?.name || "boutiquehotelscmo", email: sender }, ...(fromName?.replyTo ? { replyTo: { email: fromName.replyTo } } : {}), to: [{ email: to }], subject, htmlContent: html, tags: [fromName ? "journey" : "briefing"] }) });
  if (!r.ok) throw new Error(`Brevo ${r.status}`);
}

/** Run everything for one hotel. Errors stay inside so one mailbox can't stop the others. */
export async function runForHotel(uid: string, site: string) {
  const db = adminDocs();
  const hotelRef = db.collection("hotels").doc(uid);
  const [hotelSnap, metaSnap] = await Promise.all([hotelRef.get(), hotelRef.collection("meta").doc("inbox").get()]);
  const profile = (unwrap(hotelSnap.data()?.profile) || {}) as Profile;
  const meta = (metaSnap.data() || {}) as { automation?: Automation; lastBriefingDate?: string; lastReportMonth?: string; email?: string };
  const plan = await planOf(uid).catch(() => "pro" as const);
  const can = accessFor(plan);
  // Settings stay as the hotel chose them; the plan decides what actually runs.
  const a: Automation = { ...(meta.automation || {}) };
  if (!can.autoReplies) { a.autoAck = false; a.autoFollowUp = false; }
  if (!can.briefing) a.briefing = false;
  if (!can.monthly) a.monthlyReport = false;
  const log: string[] = [];

  try { await scanInbox(uid, 14, profile.avgRate || 0); } catch (e) { log.push(`scan: ${(e as Error).message}`); }
  const leads = (await hotelRef.collection("leads").get()).docs.map((d) => d.data() as Lead).filter((l) => !l.ignored);
  const now = Date.now();
  let acks = 0, follows = 0;

  // Accepted proposals not yet booked on the hotel's engine get one reminder after a day.
  if (a.autoFollowUp) { try { await nudgeUnbooked(uid, SITE_URL); } catch (e) { log.push(`book nudge: ${(e as Error).message}`); } }
  if (a.autoAck || a.autoFollowUp) {
    const c = await inboxCreds(uid);
    for (const l of leads) {
      try {
        if (a.autoAck && l.state === "needs-reply" && !l.ackSentAt && now - l.lastInAt < ACK_WINDOW && acks < 20 && await takeQuota(uid, plan, "inboxSends")) {
          const hotelInfo = { name: profile.name || "", signer: profile.signer || "", signerRole: profile.signerRole || "", voice: profile.voice || "", bookingUrl: profile.bookingUrl, kb: profile.kb };
          const tpl = a.ackMode === "answer" ? autoAnswer(l, hotelInfo, a.ackWithin || "as soon as possible") : ackText(l, profile, a.ackWithin || "as soon as possible");
          // A personal note written from the guest's own words when AI is on; the template if AI is off or its text fails the checks.
          const body = (await aiReply(l, l.thread || l.snippet, hotelInfo, tpl, "auto", a.ackWithin || "as soon as possible")) || tpl;
          await sendToGuest(uid, l, l.subject, body, "ack", c);
          await hotelRef.collection("leads").doc(l.id).set({ ackSentAt: now }, { merge: true });
          acks++;
        } else if (a.autoFollowUp && l.state === "follow-up" && !l.followUpSentAt && l.lastOutAt && now - l.lastOutAt < FOLLOW_MAX_AGE
          && now - l.lastOutAt >= (a.followUpDays || 3) * 864e5 && !(l.stageByHand && (l.stage === "confirmed" || l.stage === "lost")) && follows < 20 && await takeQuota(uid, plan, "inboxSends")) {
          const fh = { name: profile.name || "", signer: profile.signer || "", signerRole: profile.signerRole || "", voice: profile.voice || "", kb: profile.kb };
          const d = draftFollowUp(l, fh);
          const fbody = (await aiReply(l, l.thread || l.snippet, fh, d.body, "follow")) || d.body;
          await sendToGuest(uid, l, d.subject, fbody, "follow-up", c);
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
      const fresh = (await hotelRef.collection("leads").get()).docs.map((d) => d.data() as Lead).filter((l) => !l.ignored && isWaiting(l));
      const dayAgo = now - 864e5;
      const sent = { ack: leads.filter((l) => (l.ackSentAt || 0) > dayAgo).length + acks, follow: leads.filter((l) => (l.followUpSentAt || 0) > dayAgo).length + follows };
      const peaks = await peaksNear(uid).catch(() => [] as Peak[]);
      if (fresh.length || peaks.length) {
        fresh.sort((x, y) => (y.value || 0) - (x.value || 0));
        const subject = fresh.length ? `${fresh.length} guest${fresh.length === 1 ? "" : "s"} waiting on ${profile.name || "you"}` : `Busy nights near ${profile.name || "you"}: ${peaks[0].name}`;
        try { await brevoSend(a.briefingTo, subject, briefingHtml(profile.name || "Your hotel", fresh, sent, site, peaks)); log.push("briefing sent"); }
        catch (e) { log.push(`briefing: ${(e as Error).message}`); }
      }
      await hotelRef.collection("meta").doc("inbox").set({ lastBriefingDate: date }, { merge: true });
    }
  }
  // Monthly results, in the first days of each month, for the month before.
  if (a.monthlyReport && a.briefingTo) {
    const { date, hour } = localParts(a.timezone || "America/New_York");
    const [y, m, d] = date.split("-").map(Number);
    const key = `${y}-${String(m).padStart(2, "0")}`;
    if (d <= 3 && hour >= (a.briefingHour ?? 8) && meta.lastReportMonth !== key) {
      const from = Date.UTC(m === 1 ? y - 1 : y, m === 1 ? 11 : m - 2, 1), to = Date.UTC(y, m - 1, 1);
      const label = new Date(from).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
      const all = (await hotelRef.collection("leads").get()).docs.map((x) => x.data() as Lead);
      const r = results(all, { from, to, label });
      if (r.enquiries) {
        try { await brevoSend(a.briefingTo, `${label}: ${usd(r.bookedValue)} booked from ${r.enquiries} enquiries`, reportHtml(profile.name || "Your hotel", label, r, site)); log.push("monthly report sent"); }
        catch (e) { log.push(`report: ${(e as Error).message}`); }
      }
      await hotelRef.collection("meta").doc("inbox").set({ lastReportMonth: key }, { merge: true });
    }
  }
  await hotelRef.collection("meta").doc("inbox").set({ lastAutoAt: now, lastAutoLog: log.slice(0, 10) }, { merge: true });
  return { uid, acks, follows, log };
}

/** Guest-journey emails due today for one hotel. Sent from the hotel's mailbox when connected, otherwise in the hotel's name through our sender. */
export async function runJourney(uid: string) {
  const db = adminDocs();
  const hotelRef = db.collection("hotels").doc(uid);
  const [hotelSnap, jSnap] = await Promise.all([hotelRef.get(), hotelRef.collection("meta").doc("journey").get()]);
  if (!jSnap.exists) return { sent: 0 };
  const jraw = jSnap.data() as Record<string, unknown> & { timezone?: string; lastRunDate?: string };
  const j = mergeJourney(jraw as never);
  if (!j.welcome.on && !j.thanks.on && !j.comeback.on) return { sent: 0 };
  const profile = (unwrap(hotelSnap.data()?.profile) || {}) as Profile;
  const { date, hour } = localParts(jraw.timezone || "America/New_York");
  if (hour < 9 || hour > 20) return { sent: 0, note: "outside sending hours" };
  const plan = await planOf(uid).catch(() => "pro" as const);
  if (accessFor(plan).journeyEmails <= 0) return { sent: 0, note: `not on ${plan}` };
  const stays = (await hotelRef.collection("stays").get()).docs.map((d) => d.data() as Stay);
  const hotel = { name: profile.name || "our hotel", signer: profile.signer, signerRole: profile.signerRole, bookingUrl: profile.bookingUrl };
  let sent = 0;
  const errors: string[] = [];
  for (const st of stays) {
    for (const id of dueSteps(st, j, date) as StepId[]) {
      if (!(await takeQuota(uid, plan, "journeyEmails"))) return { sent, note: "trial allowance used" };
      const m = fillStep(j[id], st, hotel, j);
      const footer = id === "comeback" ? `${profile.address ? profile.address + " · " : ""}Don't want emails like this? Just reply "unsubscribe".` : "";
      try {
        const viaHotel = await sendFromHotel(uid, st.guestEmail, m.subject, m.body, footer);
        if (!viaHotel) {
          const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1f2a2a;max-width:560px">${m.body.split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("")}${footer ? `<p style="margin:22px 0 0;font-size:12px;color:#8a9a99">${esc(footer)}</p>` : ""}</div>`;
          await brevoSend(st.guestEmail, m.subject, html, { name: hotel.name, replyTo: profile.replyEmail });
        }
        await hotelRef.collection("stays").doc(st.id).set({ sent: { ...(st.sent || {}), [id]: Date.now() } }, { merge: true });
        st.sent = { ...(st.sent || {}), [id]: Date.now() };
        sent++;
      } catch (e) { errors.push(`${st.id}/${id}: ${(e as Error).message}`); }
      if (sent >= 50) break;
    }
  }
  await hotelRef.collection("meta").doc("journey").set({ lastRunAt: Date.now(), lastRunSent: sent, lastRunErrors: errors.slice(0, 5) }, { merge: true });
  return { sent, errors };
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
    const inboxIds = (await db.collection("inboxes").get()).docs.map((d) => d.id);
    for (const id of inboxIds) {
      try { out.push(await runForHotel(id, site)); } catch (e) { out.push({ uid: id, error: (e as Error).message }); }
    }
    for (const d of (await db.collection("journeys").get()).docs) {
      try { out.push({ uid: d.id, journey: await runJourney(d.id) }); } catch (e) { out.push({ uid: d.id, error: (e as Error).message }); }
    }
  } finally { await lockRef.set({ at: 0, last: Date.now(), hotels: out.length }); }
  return { hotels: out.length };
}
