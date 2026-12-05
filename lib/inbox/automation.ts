import { serviceEmail } from "../serviceEmail";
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

const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const ago = (t: number) => { const h = (Date.now() - t) / 36e5; return h < 48 ? `${Math.max(1, Math.round(h))}h` : `${Math.round(h / 24)} days`; };

function briefingEmail(hotel: string, waiting: Lead[], autoSent: { ack: number; follow: number }, site: string, peaks: Peak[] = []) {
  const unanswered = waiting.filter(needsReply).length;
  const follow = waiting.filter((lead) => lead.state === "follow-up").length;
  const value = waiting.filter((lead) => lead.stage !== "confirmed" && lead.stage !== "lost").reduce((sum, lead) => sum + (lead.value || 0), 0);
  const guestRows: [string, string][] = waiting.slice(0, 8).map((lead) => [
    lead.guestName,
    [TYPE_LABEL[lead.type], lead.state === "follow-up" ? `Quote waiting ${ago(lead.lastOutAt || lead.lastInAt)}` : `Waiting ${ago(lead.lastInAt)}`, lead.rooms && `${lead.rooms} room(s)`, lead.arrival, lead.value && money(lead.value)].filter(Boolean).join(" · "),
  ]);
  const eventRows: [string, string][] = peaks.map((event) => [event.date, [event.name, event.venue, event.miles != null && `${event.miles} mi`].filter(Boolean).join(" · ")]);
  const sent = autoSent.ack || autoSent.follow ? `In the past day your automations sent ${autoSent.ack} acknowledgements and ${autoSent.follow} follow-ups.` : undefined;
  return serviceEmail({
    title: waiting.length ? `${waiting.length} ${waiting.length === 1 ? "guest is" : "guests are"} waiting` : "Your inbox is up to date",
    category: "Morning briefing",
    intro: `${hotel} · ${unanswered} unanswered · ${follow} quotes to follow up${value ? ` · ${money(value)} estimated value` : ""}`,
    sections: [
      ...(guestRows.length ? [{ label: "Guests to follow up with", rows: guestRows }] : []),
      ...(eventRows.length ? [{ label: "Upcoming events near your hotel", rows: eventRows }] : []),
      ...(sent ? [{ label: "Automation activity", text: sent }] : []),
    ],
    action: { label: "Open hotel inbox", href: `${site}/inbox` },
    note: "Manage this briefing under Inbox → Automations.",
  });
}

function reportEmail(hotel: string, label: string, r: ReturnType<typeof results>, site: string) {
  return serviceEmail({
    title: `${usd(r.bookedValue)} booked through your inbox`,
    category: "Monthly results",
    intro: `${hotel} · ${label}`,
    sections: [
      { label: "Performance", rows: [
        ["Enquiries", String(r.enquiries)],
        ["Confirmed", `${r.confirmed} (${pct(r.conversion)})`],
        ["Recovered value", usd(r.recoveredValue)],
        ["Typical reply time", fmtHours(r.medianReplyHours)],
        ["Open enquiries", `${r.open}${r.openValue ? ` · ${usd(r.openValue)} estimated` : ""}`],
      ] },
      ...(r.bookedValue ? [{ label: "Estimated commission comparison", text: `At an 18% commission, ${usd(r.bookedValue)} in bookings would incur about ${usd(Math.round(r.bookedValue * 0.18))} in fees.` }] : []),
      ...(r.reasons.length ? [{ label: "Why enquiries were lost", rows: r.reasons.map(([reason, count]): [string, string] => [reason, String(count)]) }] : []),
    ],
    action: { label: "See full results", href: `${site}/inbox` },
    note: "Values come from your estimates or the amounts you enter. Manage this report under Inbox → Automations.",
  });
}

export async function brevoSend(to: string, subject: string, { html, text }: ReturnType<typeof serviceEmail>, from?: { name: string; replyTo?: string; tag?: string }) {
  const key = (process.env.BREVO_API_KEY || "").trim().replace(/^["']|["']$/g, "");
  const sender = (process.env.BREVO_SENDER_EMAIL || "").trim().replace(/^["']|["']$/g, "").toLowerCase();
  if (!key || !sender) throw new Error("Brevo not configured");
  const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": key, accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({ sender: { name: from?.name || "boutiquehotelscmo", email: sender }, ...(from?.replyTo ? { replyTo: { email: from.replyTo } } : {}), to: [{ email: to }], subject, htmlContent: html, textContent: text, tags: [from?.tag || (from ? "journey" : "briefing")] }) });
  if (!r.ok) {
    const error = await r.json().catch(() => null) as { code?: string } | null;
    const code = typeof error?.code === "string" && /^[a-z_]{1,64}$/i.test(error.code) ? ` (${error.code})` : "";
    throw new Error(`Brevo ${r.status}${code}`);
  }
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
        try { await brevoSend(a.briefingTo, subject, briefingEmail(profile.name || "Your hotel", fresh, sent, site, peaks)); log.push("briefing sent"); }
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
        try { await brevoSend(a.briefingTo, `${label}: ${usd(r.bookedValue)} booked from ${r.enquiries} enquiries`, reportEmail(profile.name || "Your hotel", label, r, site)); log.push("monthly report sent"); }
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
          await brevoSend(st.guestEmail, m.subject, serviceEmail({ title: m.subject, category: "Guest correspondence", brand: hotel.name, sections: [{ text: m.body, linkify: true }], note: footer }), { name: hotel.name, replyTo: profile.replyEmail });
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
