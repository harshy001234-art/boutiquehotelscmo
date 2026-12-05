/**
 * Reads hotel emails without any paid AI: rules that spot booking enquiries, pull out
 * dates, rooms and guests, and work out which guests are still waiting for a reply.
 * Pure functions, shared by the server scan and the tests.
 */
import * as chrono from "chrono-node";

export type EnquiryType = "wedding" | "corporate" | "group" | "booking" | "cancellation" | "general";
export type LeadState = "needs-reply" | "follow-up" | "replied" | "cancellation";
export type Stage = "new" | "replied" | "quoted" | "confirmed" | "lost";

export type Msg = {
  dir: "in" | "out";
  date: number;
  from: string;
  fromName?: string;
  to: string[];
  subject: string;
  text: string;
  messageId?: string;
  references?: string[];
  /** Sent automatically by us ("ack" = we got your enquiry). */
  auto?: "ack" | "follow-up";
  /** Outlook message id, for replying in the thread. */
  graphId?: string;
};

export type Lead = {
  id: string;
  guestEmail: string;
  guestName: string;
  type: EnquiryType;
  subject: string;
  firstAt: number;
  lastInAt: number;
  lastOutAt: number | null;
  state: LeadState;
  /** Where the hotel has it in its pipeline. Set by the scan until staff change it. */
  stage: Stage;
  stageByHand?: boolean;
  quoted: boolean;
  rooms: number | null;
  nights: number | null;
  guests: number | null;
  arrival: string | null; // yyyy-mm-dd
  departure: string | null;
  datesText: string;
  budget: number | null;
  value: number | null;
  valueByHand?: boolean;
  priority: "high" | "medium" | "low";
  snippet: string;
  lastInMessageId: string | null;
  lastInGraphId?: string | null;
  /** Subject of the message we'd be replying to, so the reply stays in that thread. */
  lastInSubject?: string;
  references: string[];
  messages: number;
  notes?: string;
  /** Staff said this isn't a booking enquiry. */
  ignored?: boolean;
  ackSentAt?: number;
  followUpSentAt?: number;
  /** When the hotel first answered (automatic notes don't count). */
  firstReplyAt?: number | null;
  /** First time we flagged it as slipping: waiting a day or more, or a quote gone quiet. */
  atRiskAt?: number;
  /** When the stage last changed. */
  stageAt?: number;
  lostReason?: string;
  proposalId?: string;
  /** Accepted a proposal; waiting for them to book and pay on the hotel's booking engine. */
  awaitingBooking?: boolean;
  /** "stays" when it came from the hotel's public page rather than email. */
  source?: string;
  enquiryAlertFailed?: boolean;
  /** The guest's own words across the enquiry (latest parts only), for reading and AI. */
  thread?: string;
  /** What the guest wants, read by AI: booking, availability, price, wedding, group, corporate, change, cancellation, question. */
  intent?: string;
  /** Topics the guest asked about (parking, pets, breakfast…). */
  asks?: string[];
  /** What we still need from the guest to quote: arrival, departure, guests, rooms. */
  missing?: string[];
  /** The guest's exact words behind each detail, so nothing is a guess. */
  quotes?: Partial<Record<"rooms" | "guests" | "nights" | "arrival" | "departure" | "budget", string>>;
  /** Which message the understanding above was read from. */
  readFor?: string;
  updatedAt: number;
};

const WORDNUM: Record<string, number> = { a: 1, an: 1, one: 1, single: 1, two: 2, couple: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, "a couple of": 2, few: 3 };
const NUM = String.raw`(\d{1,3}|a couple of|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty)`;
const toNum = (s: string) => (/^\d+$/.test(s) ? Number(s) : WORDNUM[s.toLowerCase()] ?? null);

/** Senders and mail that are never a guest enquiry. */
const SYSTEM_SENDER = /(^|[._-])(no-?reply|do-?not-?reply|notifications?|mailer-daemon|postmaster|bounce|news(letter)?|marketing|billing|invoice|alerts?|updates?)([._-]|@)/i;
const SYSTEM_DOMAIN = /@([a-z0-9-]+\.)*(booking\.com|expedia\.com|expediapartnercentral\.com|airbnb\.com|tripadvisor\.com|google\.com|googlemail\.com|youtube\.com|facebook\.com|facebookmail\.com|instagram\.com|linkedin\.com|stripe\.com|paypal\.com|amazon\.com|apple\.com|microsoft\.com|brevo\.com|sendinblue\.com|mailchimp\.com|hubspot\.com|shopify\.com|squareup\.com|cloudbeds\.com|mews\.com|siteminder\.com|hostinger\.com|godaddy\.com|wix\.com|zoom\.us|slack\.com|canva\.com|dodopayments\.com|boutiquehotelscmo\.com|amazonaws\.com|aws\.com|amazon\.in|webshare\.io|github\.com|vercel\.com|notion\.so|figma\.com|openai\.com|anthropic\.com)$/i;

const TYPE_RULES: [EnquiryType, RegExp][] = [
  ["cancellation", /\b(cancel(l?ed|l?ing|lation)? (my|our|the) (reservation|booking|stay|room)|need to cancel|want to cancel|refund (for|of) (my|our) (stay|booking|reservation))\b/i],
  ["wedding", /\b(wedding|bride|groom|bridal|rehears(al)? dinner|elop(e|ement)|vow renewal|honeymoon)\b/i],
  ["corporate", /\b(corporate (rate|stay|booking|event|retreat)|offsite|off-site|team (retreat|trip|building|offsite)|company (retreat|trip|event|offsite)|conference|meeting room|board ?room|business (trip|travel|stay))\b/i],
  ["group", /\b(group (booking|rate|stay|of \d+)|block of rooms|room block|family reunion|tour group|several rooms|multiple rooms|party of \d+)\b/i],
];
/** What a guest says when they want to stay. Both an intent and a stay detail are needed. */
const INTENT = /\b(availab(le|ility)|vacanc(y|ies)|do you have|would (like|love) to (book|reserve|stay)|we('d| would) like to (book|stay|reserve)|looking (for|to book)|planning (a|our|to)|want to (book|reserve|stay)|(i|we)\s+(need|want)\s+(a\s+)?(room|rooms|hotel)|(hotel|room|booking|reservation)\s+(enquiry|inquiry|request)|like to reserve|hoping to (book|stay)|(could|can|may) (you|we|i) (book|reserve)|price for|rate for|rates for|what('?s| is| are| would be) (your|the) (rates?|prices?|cost)|(rooms?|suites?) for (\d+|one|two|three|four|five) (nights?|people|guests|adults)|is (it|there) (any )?(availab|a room|room)|any rooms|how much (is|for|would)|quote for|enquir(y|e|ing)|inquir(y|e|ing) about (a |your )?(room|stay|availability|rates|booking|wedding|event|group))\b/i;
const STAY = /\b(\d+|a|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)\s+(nights?|days?|rooms?|suites?|guests|adults|people|persons|pax)\b|\b(book|reserve|need|want)\s+(a\s+|an\s+|the\s+|your\s+)?(hotel|room|stay|cottage|cabin|villa)\b|\b(hotel|room|booking|reservation|stay)\s+(enquiry|inquiry|request|booking)\b|\bstay\s+for\s+\d|\b(check[- ]?in|check[- ]?out|arriv(e|al|ing) on|staying (with you|at your)|stay (with you|at your|at the)|your (hotel|inn|property|rooms?|suites?|cottages?|b&b)|king room|queen room|double room|twin room|suite|accommodation|overnight|weekend (stay|getaway)|honeymoon)\b/i;
/** Business mail that mentions rooms, bookings or rates for other reasons. */
const NOT_GUEST = /\b(invoice|receipt|gst|vat|tax (invoice|receipt)|subscription|renew(al)?|billing|payment (failed|received|due|method)|your (account|order|plan|password|website|site|domain|listing|google business)|verify|verification code|otp|unsubscribe|newsletter|webinar|demo|free trial|seo|backlinks?|guest post|link (insertion|building|exchange)|sponsored post|marketing services|web design|app development|outsourc|partnership opportunity|collaborat(e|ion) (with|on)|influencer|press release|shipping|delivered|tracking number|job (application|opening)|resume|cv)\b/i;
/** A real quote: an actual amount or a proposal, not just the word "rate". */
const QUOTE_CUE = /(\$\s?\d|\b\d[\d,]*\s?(usd|dollars)\b|\b(quotation|proposal (is )?attached|attached (is )?(our |a )?(quote|proposal)|(our|the) (group |nightly |room )?rate (is|would be|for)\s*\$?\d|total (cost|price|comes to)\s*(is|would be)?\s*\$?\d)\b)/i;
const CONFIRMED_CUE = /\b(confirm(ed|ation) (number|code|#)|your (reservation|booking) is confirmed|booking confirmed|we look forward to welcoming you on)\b/i;

const clean = (t: string) => t.replace(/\r/g, "").replace(/ /g, " ");

/** Cut quoted history ("On ... wrote:", "> lines", signatures) so we read only what the guest just wrote. */
export function latestPart(text: string) {
  const t = clean(text);
  const cut = t.search(/\n\s*(On .{4,120}wrote:|-{2,}\s*Original Message|From: .+\n(Sent|Date): |_{5,}|Sent from my (iPhone|iPad|Android|phone))/i);
  const body = cut > 0 ? t.slice(0, cut) : t;
  return body.split("\n").filter((l) => !/^\s*>/.test(l)).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function isSystemSender(addr: string, hotelDomain?: string) {
  const a = addr.toLowerCase();
  if (!a.includes("@")) return true;
  if (SYSTEM_SENDER.test(a.split("@")[0] + "@") || SYSTEM_DOMAIN.test(a)) return true;
  if (hotelDomain && a.endsWith("@" + hotelDomain) && !/gmail|yahoo|outlook|hotmail|icloud/.test(hotelDomain)) return true;
  return false;
}

export function classify(subject: string, text: string): EnquiryType | null {
  const s = `${subject}\n${text}`.slice(0, 4000);
  const notGuest = (NOT_GUEST.test(s) ? 1 : 0) + (/https?:\/\//.test(s) && (s.match(/https?:\/\//g) || []).length > 4 ? 1 : 0);
  const intent = INTENT.test(s), stay = STAY.test(s);
  for (const [type, re] of TYPE_RULES) {
    if (!re.test(s)) continue;
    if (type === "cancellation") return notGuest ? null : type;
    // Weddings, groups and corporate stays still need a stay detail or a clear ask.
    if ((stay || intent) && !notGuest) return type;
  }
  if (notGuest) return null;
  if (intent && stay) {
    const rooms = extract(s, Date.now()).rooms;
    return rooms && rooms >= 4 ? "group" : "booking";
  }
  return null;
}

export type Extracted = { rooms: number | null; nights: number | null; guests: number | null; arrival: string | null; departure: string | null; datesText: string; budget: number | null };

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Only real dates the guest wrote ("Dec 12", "12/3", "next Friday", "tomorrow"); "for 2 days" is a length, not a date. */
const EXPLICIT_DATE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b|\b\d{1,2}[\/.-]\d{1,2}\b|\b(mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(tomorrow|tonight|christmas|new year'?s|thanksgiving|easter)\b|\b\d{1,2}(st|nd|rd|th)\b/i;
const DURATION = /^\s*(for\s+|in\s+)?(\d+|a|an|one|two|three|four|five|six|seven)\s+(days?|nights?|weeks?|months?)\s*$/i;

export function extract(text: string, sentAt: number): Extracted {
  const t = clean(text);
  let rooms: number | null = null, nights: number | null = null, guests: number | null = null, budget: number | null = null;
  const r = t.match(new RegExp(String.raw`\b${NUM}\s+(?:double |king |queen |twin |single |standard |deluxe |guest |hotel |separate |connecting |adjoining )?(?:rooms?|suites?|cottages?|cabins?)\b`, "i"));
  if (r) rooms = toNum(r[1]);
  const n = t.match(new RegExp(String.raw`\b${NUM}[- ]nights?\b`, "i"));
  const dd = t.match(new RegExp(String.raw`\b${NUM}[- ]days?\b`, "i"));
  if (n) nights = toNum(n[1]);
  else if (dd) nights = toNum(dd[1]); // "for 3 days": treat as that many nights for the estimate
  else if (/\b(a |the )?weekend\b/i.test(t)) nights = 2;
  const g = t.match(new RegExp(String.raw`\b${NUM}\s+(?:guests?|people|persons?|adults?|pax|attendees|of us|travel(l)?ers)\b`, "i")) || t.match(/\bparty of (\d{1,3})\b/i);
  if (g) guests = toNum(g[1]);
  else if (/\b(my (wife|husband|partner)|the two of us|couple)\b/i.test(t)) guests = 2;
  const b = t.match(/\b(?:budget|spend|up to|around|about)\D{0,20}\$\s?([\d,]{2,7})|\$\s?([\d,]{2,7})\s*(?:budget|total|max)/i);
  if (b) budget = Number((b[1] || b[2]).replace(/,/g, "")) || null;

  let arrival: string | null = null, departure: string | null = null, datesText = "";
  try {
    const ref = new Date(sentAt);
    const found = chrono.en.parse(t, ref, { forwardDate: true }).filter((x) => x.start.isCertain("month") && x.start.isCertain("day") && EXPLICIT_DATE.test(x.text) && !DURATION.test(x.text));
    if (found[0]) {
      const a = found[0].start.date();
      while (a.getTime() < sentAt - 2 * 864e5) a.setFullYear(a.getFullYear() + 1);
      arrival = ymd(a);
      datesText = found[0].text;
      let end = found[0].end?.date();
      if (!end && found[1] && found[1].start.isCertain("day")) { const e = found[1].start.date(); if (e > a && e.getTime() - a.getTime() < 45 * 864e5) { end = e; datesText = `${found[0].text} – ${found[1].text}`; } }
      if (end && end > a) { departure = ymd(end); if (!nights) nights = Math.round((end.getTime() - a.getTime()) / 864e5) || null; }
      else if (nights) departure = ymd(new Date(a.getTime() + nights * 864e5));
    }
  } catch { /* dates are a nice-to-have */ }
  if (rooms && rooms > 300) rooms = null;
  if (nights && nights > 60) nights = null;
  if (guests && guests > 2000) guests = null;
  return { rooms, nights, guests, arrival, departure, datesText, budget };
}

const nameFrom = (name: string | undefined, email: string) => {
  const n = (name || "").replace(/["']/g, "").trim();
  if (n && !n.includes("@")) return n;
  const local = email.split("@")[0].replace(/[._-]+/g, " ").replace(/\d+/g, "").trim();
  return local ? local.replace(/\b\w/g, (c) => c.toUpperCase()) : email;
};

export const normSubject = (s: string) => s.replace(/^\s*((re|fw|fwd|aw|sv)\s*:\s*)+/i, "").trim();

/**
 * Group messages by guest and decide each guest's state.
 * `rate` is the hotel's own average nightly rate, used only for the estimate.
 */
export function buildLeads(msgs: Msg[], opts: { hotelEmail: string; rate: number; now?: number; followUpDays?: number }): Lead[] {
  const now = opts.now ?? Date.now();
  const hotel = opts.hotelEmail.toLowerCase();
  const domain = hotel.split("@")[1];
  // One enquiry per guest. A new one starts only if they write again after a long gap (a new trip).
  const GAP = 30 * 864e5;
  const byThread = new Map<string, { guest: string; list: Msg[]; from: number; to: number }>();
  const inbound = msgs.filter((m) => m.dir === "in" && m.from && m.from.toLowerCase() !== hotel).sort((x, y) => x.date - y.date);
  const lastGroup = new Map<string, string>();
  for (const m of inbound) {
    const guest = m.from.toLowerCase();
    const k0 = lastGroup.get(guest);
    const g0 = k0 ? byThread.get(k0) : undefined;
    if (g0 && m.date - g0.to <= GAP) { g0.list.push(m); g0.to = m.date; continue; }
    const k = g0 ? `${guest}#${new Date(m.date).toISOString().slice(0, 7)}` : guest;
    byThread.set(k, { guest, list: [m], from: m.date, to: m.date });
    lastGroup.set(guest, k);
  }
  for (const m of msgs) {
    if (m.dir !== "out") continue;
    const guest = m.to.map((x) => x.toLowerCase()).find((x) => x !== hotel);
    if (!guest) continue;
    // Our emails belong with the guest's conversation they were written during.
    const g = [...byThread.values()].filter((x) => x.guest === guest && m.date >= x.from - 864e5).sort((x, y) => y.from - x.from)[0];
    if (g) g.list.push(m);
  }
  const out: Lead[] = [];
  for (const [groupId, { guest, list }] of byThread) {
    const ins = list.filter((m) => m.dir === "in").sort((a, b) => a.date - b.date);
    if (!ins.length || isSystemSender(guest, domain)) continue;
    // An automatic "we got your enquiry" note is not an answer: the guest is still waiting.
    const outs = list.filter((m) => m.dir === "out" && m.auto !== "ack").sort((a, b) => a.date - b.date);
    // The enquiry: the first message from this guest that reads like one.
    let type: EnquiryType | null = null, first: Msg | null = null;
    for (const m of ins) { const ty = classify(m.subject, latestPart(m.text)); if (ty) { type = ty; first = m; break; } }
    if (!type || !first) continue;
    const allIn = ins.filter((m) => m.date >= first!.date);
    const guestText = allIn.map((m) => latestPart(m.text)).join("\n\n");
    const lastIn = allIn[allIn.length - 1];
    const lastOut = outs[outs.length - 1] || null;
    const repliedAfter = lastOut && lastOut.date > lastIn.date;
    const firstReply = outs.find((m) => m.date > first!.date) || null;
    const quoted = outs.some((m) => m.date >= first!.date && QUOTE_CUE.test(latestPart(m.text)));
    const confirmed = outs.some((m) => m.date >= first!.date && CONFIRMED_CUE.test(latestPart(m.text)));
    const laterType = allIn.map((m) => classify(m.subject, latestPart(m.text))).filter(Boolean).pop();
    if (laterType === "cancellation") type = "cancellation";
    // Newest details win (a guest who changes dates or rooms), older messages fill the gaps.
    const ex = [...allIn].reverse().map((m) => extract(latestPart(m.text), m.date)).reduce((acc, e) => {
      for (const k of Object.keys(e) as (keyof Extracted)[]) if ((acc[k] === null || acc[k] === "") && e[k] !== null && e[k] !== "") (acc as Record<string, unknown>)[k] = e[k];
      return acc;
    }, { rooms: null, nights: null, guests: null, arrival: null, departure: null, datesText: "", budget: null } as Extracted);
    let state: LeadState;
    if (type === "cancellation") state = repliedAfter ? "replied" : "cancellation";
    else if (!repliedAfter) state = "needs-reply";
    else if (quoted && !confirmed && now - lastOut!.date > (opts.followUpDays ?? 3) * 864e5) state = "follow-up";
    else state = "replied";
    // Show only what the guest actually said; the value estimate may assume 1 room and 2 nights.
    const nights = ex.nights;
    const rooms = ex.rooms;
    const estN = nights ?? (type === "booking" ? 2 : null), estR = rooms ?? (type === "booking" ? 1 : null);
    const value = opts.rate > 0 && estR && estN ? Math.round(estR * estN * opts.rate) : ex.budget;
    const waitingH = state === "needs-reply" ? (now - lastIn.date) / 36e5 : 0;
    const priority: Lead["priority"] = type === "cancellation" ? "medium"
      : type === "wedding" || type === "corporate" || type === "group" || (value ?? 0) >= 2000 || waitingH >= 48 || state === "follow-up" ? "high"
      : type === "booking" ? "medium" : "low";
    const stage: Stage = type === "cancellation" ? "lost" : confirmed ? "confirmed" : quoted ? "quoted" : repliedAfter || lastOut ? "replied" : "new";
    out.push({
      id: groupId.replace(/[^a-z0-9@._#-]/g, "_"),
      guestEmail: guest,
      guestName: nameFrom(first.fromName, guest),
      type, subject: normSubject(first.subject) || "(no subject)",
      firstAt: first.date, lastInAt: lastIn.date, lastOutAt: lastOut?.date ?? null,
      state, stage, quoted,
      rooms, nights, guests: ex.guests, arrival: ex.arrival, departure: ex.departure, datesText: ex.datesText, budget: ex.budget,
      value: value ?? null, priority,
      snippet: latestPart(lastIn.text).slice(0, 600),
      thread: guestText.slice(-3000),
      lastInMessageId: lastIn.messageId ?? null,
      lastInSubject: lastIn.subject || "",
      ...(lastIn.graphId ? { lastInGraphId: lastIn.graphId } : {}),
      references: [...(lastIn.references ?? []), ...(lastIn.messageId ? [lastIn.messageId] : [])].slice(-10),
      messages: allIn.length + outs.filter((m) => m.date >= first!.date).length,
      firstReplyAt: firstReply?.date ?? null,
      ...((state === "follow-up" || (state === "needs-reply" && waitingH >= 24) || (firstReply && firstReply.date - first.date >= 864e5)) ? { atRiskAt: state === "follow-up" ? (lastOut?.date ?? now) : (firstReply && firstReply.date - first.date >= 864e5 ? first.date + 864e5 : now) } : {}),
      stageAt: confirmed || quoted ? (lastOut?.date ?? now) : first.date,
      updatedAt: now,
    });
  }
  const rank = { "needs-reply": 0, "follow-up": 1, cancellation: 2, replied: 3 } as const;
  const pri = { high: 0, medium: 1, low: 2 } as const;
  return out.sort((a, b) => rank[a.state] - rank[b.state] || pri[a.priority] - pri[b.priority] || b.lastInAt - a.lastInAt);
}

export const LOST_REASONS = ["Price", "Dates not available", "Booked somewhere else", "Guest stopped replying", "Not a fit for us", "Plans changed", "Other"];

export const TYPE_LABEL: Record<EnquiryType, string> = { wedding: "Wedding", corporate: "Corporate", group: "Group", booking: "Room booking", cancellation: "Cancellation", general: "Question" };
export const STAGES: { id: Stage; label: string }[] = [
  { id: "new", label: "New" }, { id: "replied", label: "Replied" }, { id: "quoted", label: "Quote sent" }, { id: "confirmed", label: "Confirmed" }, { id: "lost", label: "Lost" },
];
