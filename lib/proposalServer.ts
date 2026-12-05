import { serviceEmail } from "./serviceEmail";
/** Proposals on the server: stored in Firestore proposals/{id} (no client access), shown publicly by unguessable id. */
import { randomBytes } from "crypto";
import { adminDb } from "./firebaseAdmin";
import { InboxError, ensureStay, sendFromHotel, sendToGuest } from "./inbox/server";
import { brevoSend } from "./inbox/automation";
import { PlanError, planOf, takeQuota, upgradeMsg } from "./planServer";
import type { Lead } from "./inbox/analyze";
import { engineLink, proposalTotal, money, longDay, type Proposal, type ProposalLine } from "./proposal";

const db = () => { const d = adminDb(); if (!d) throw new InboxError("Proposals aren't switched on yet.", 503); return d; };
const col = () => db().collection("proposals");
const clip = (s: unknown, n: number) => String(s ?? "").slice(0, n);
const iso = (s: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) ? String(s) : null);
const lines = (a: unknown): ProposalLine[] => (Array.isArray(a) ? a : []).slice(0, 30).map((l) => ({
  label: clip(l?.label, 120), detail: clip(l?.detail, 200), qty: Math.min(Math.max(Math.round(Number(l?.qty) || 0), 0), 999),
  nights: l?.nights ? Math.min(Math.max(Math.round(Number(l.nights)), 0), 60) : undefined, price: Math.min(Math.max(Number(l?.price) || 0, 0), 1_000_000),
})).filter((l) => l.label.trim());

export async function saveProposal(uid: string, input: Partial<Proposal>) {
  const email = clip(input.guestEmail, 200).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InboxError("Add the guest's email address.");
  const now = Date.now();
  let existing: Proposal | null = null;
  if (input.id) {
    const s = await col().doc(String(input.id)).get();
    if (s.exists) { existing = s.data() as Proposal; if (existing.uid !== uid) throw new InboxError("Not found.", 404); }
  }
  if (existing && (existing.status === "accepted" || existing.status === "declined")) throw new InboxError("The guest has already answered this proposal. Make a new one to change it.");
  const id = existing?.id || randomBytes(15).toString("base64url");
  const h = input.hotel || ({} as Proposal["hotel"]);
  const p: Proposal = {
    id, uid, leadId: input.leadId ? clip(input.leadId, 300) : existing?.leadId,
    guestName: clip(input.guestName, 120) || email.split("@")[0], guestEmail: email,
    title: clip(input.title, 160) || "Your stay", intro: clip(input.intro, 3000),
    arrival: iso(input.arrival), departure: iso(input.departure),
    rooms: lines(input.rooms), extras: lines(input.extras), terms: clip(input.terms, 3000), validUntil: iso(input.validUntil),
    hotel: { name: clip(h.name, 120), town: clip(h.town, 120), address: clip(h.address, 200), color: /^#[0-9a-f]{6}$/i.test(String(h.color)) ? h.color : "#1f3b33", signer: clip(h.signer, 80), signerRole: clip(h.signerRole, 80), email: clip(h.email, 200), website: clip(h.website, 200), bookingUrl: /^https:\/\/[^\s]+$/i.test(String(h.bookingUrl || "")) && !/booking\.com|expedia|boutiquehotelscmo/i.test(String(h.bookingUrl)) ? clip(h.bookingUrl, 500) : "",
      photos: (Array.isArray(h.photos) ? h.photos : []).map(String).filter((u) => /^\/stays\/img\/[a-z0-9-]{1,80}\/[a-f0-9]{12}(\?v=\d+)?$/.test(u)).slice(0, 6) },
    guests: input.guests ? Math.min(Math.max(Math.round(Number(input.guests)), 1), 999) : null,
    currency: /^[A-Z]{3}$/.test(String(input.currency || "")) ? String(input.currency) : "USD",
    status: existing?.status || "draft", createdAt: existing?.createdAt || now, updatedAt: now,
    ...(existing?.sentAt ? { sentAt: existing.sentAt } : {}), ...(existing?.viewedAt ? { viewedAt: existing.viewedAt } : {}),
  };
  if (!p.rooms.length && !p.extras.length) throw new InboxError("Add at least one room or item.");
  await col().doc(id).set(JSON.parse(JSON.stringify(p)));
  if (p.leadId) await db().collection("hotels").doc(uid).collection("leads").doc(p.leadId).set({ proposalId: id }, { merge: true }).catch(() => undefined);
  return p;
}

export async function listProposals(uid: string) {
  const snap = await col().where("uid", "==", uid).get();
  return snap.docs.map((d) => d.data() as Proposal).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 100);
}

/** For the public page. Marks it viewed the first time the guest opens it. */
export async function publicProposal(id: string, markViewed = true) {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(id)) return null;
  const s = await col().doc(id).get().catch(() => null);
  if (!s?.exists) return null;
  const p = s.data() as Proposal;
  if (p.status === "draft") return null;
  if (markViewed && p.status === "sent") { p.status = "viewed"; p.viewedAt = Date.now(); await s.ref.set({ status: "viewed", viewedAt: p.viewedAt }, { merge: true }); }
  return p;
}

const firstName = (n: string) => { const f = n.split(/\s+/)[0]; return /^[A-Za-z][a-z'-]+$/.test(f) ? f : ""; };

export async function sendProposal(uid: string, id: string, site: string) {
  const s = await col().doc(id).get();
  if (!s.exists || (s.data() as Proposal).uid !== uid) throw new InboxError("Not found.", 404);
  const p = s.data() as Proposal;
  if (p.status === "accepted" || p.status === "declined") throw new InboxError("The guest has already answered this proposal.");
  // Sending the same proposal again is free; a new proposal uses the plan's allowance.
  if (!p.sentAt) { const plan = await planOf(uid); if (!(await takeQuota(uid, plan, "proposals"))) throw new PlanError(upgradeMsg(plan, "proposals")); }
  const link = `${site}/p/${p.id}`;
  const name = firstName(p.guestName);
  const body = [
    name ? `Hi ${name},` : "Hello,",
    `Thank you for thinking of ${p.hotel.name}. Your proposal${p.arrival ? ` for ${longDay(p.arrival)}` : ""} is ready: ${link}`,
    `It has the rooms, details and total in one place${p.validUntil ? `, and it's held for you until ${longDay(p.validUntil)}` : ""}. You can accept it right on the page, or simply reply with any questions.`,
    ["Warm regards,", p.hotel.signer, [p.hotel.signerRole, p.hotel.name].filter(Boolean).join(", ")].filter(Boolean).join("\n"),
  ].join("\n\n");
  const subject = `Your proposal from ${p.hotel.name}`;
  const leadRef = p.leadId ? db().collection("hotels").doc(uid).collection("leads").doc(p.leadId) : null;
  const lead = leadRef ? ((await leadRef.get()).data() as Lead | undefined) : undefined;
  const hasInbox = (await db().collection("inboxes").doc(uid).get()).exists;
  if (lead && hasInbox) await sendToGuest(uid, lead, lead.subject, body);
  else if (!(await sendFromHotel(uid, p.guestEmail, subject, body))) {
    await brevoSend(p.guestEmail, subject, serviceEmail({
      title: "Your stay proposal is ready", category: "Stay proposal", brand: p.hotel.name,
      intro: name ? `Hi ${name}, here are the details for your stay at ${p.hotel.name}.` : `Here are the details for your stay at ${p.hotel.name}.`,
      sections: [{ label: "Proposal details", rows: [
        ["Proposal", p.title],
        ...(p.arrival ? [["Arrival", longDay(p.arrival)] as [string, string]] : []),
        ["Total", money(proposalTotal(p), p.currency)],
        ...(p.validUntil ? [["Valid until", longDay(p.validUntil)] as [string, string]] : []),
      ] }],
      action: { label: "Review your proposal", href: link },
      note: "You can reply to this email if you have any questions.",
    }), { name: p.hotel.name, replyTo: p.hotel.email });
  }
  const now = Date.now();
  await s.ref.set({ status: p.status === "viewed" ? "viewed" : "sent", sentAt: now }, { merge: true });
  if (leadRef && lead) await leadRef.set({ quoted: true, lastOutAt: now, state: "replied", updatedAt: now, ...(lead.stageByHand && lead.stage !== "new" && lead.stage !== "replied" ? {} : { stage: "quoted", stageAt: now }) }, { merge: true });
  return { ok: true, link };
}

/** The guest accepts or declines on the public page. */
export async function respond(id: string, accept: boolean, name: string, note: string, site: string) {
  const p = await publicProposal(id, false);
  if (!p) throw new InboxError("This proposal isn't available.", 404);
  if (p.status === "accepted" || p.status === "declined") throw new InboxError("You've already answered this proposal. Reply to the hotel's email if anything has changed.", 409);
  if (p.validUntil && new Date(p.validUntil + "T23:59:59").getTime() < Date.now()) throw new InboxError("This proposal has expired. Please reply to the hotel and they'll send a new one.", 410);
  if (accept && clip(name, 120).trim().length < 2) throw new InboxError("Type your full name to accept.");
  const now = Date.now();
  await col().doc(id).set({ status: accept ? "accepted" : "declined", respondedAt: now, responseName: clip(name, 120), responseNote: clip(note, 1000) }, { merge: true });

  const hotelRef = db().collection("hotels").doc(p.uid);
  if (p.leadId) {
    const leadRef = hotelRef.collection("leads").doc(p.leadId);
    const lead = (await leadRef.get()).data() as Lead | undefined;
    if (lead) {
      // With a booking engine, accepting is not a booking: the enquiry waits until the guest books and pays there.
      const viaEngine = accept && !!p.hotel.bookingUrl;
      await leadRef.set({ stage: !accept ? "lost" : viaEngine ? "quoted" : "confirmed", stageByHand: true, stageAt: now, state: "replied", updatedAt: now, ...(accept ? { value: proposalTotal(p), valueByHand: true, arrival: p.arrival ?? lead.arrival, departure: p.departure ?? lead.departure, awaitingBooking: viaEngine } : { lostReason: "Declined proposal" }) }, { merge: true });
      if (accept && !viaEngine) await ensureStay(p.uid, { ...lead, arrival: p.arrival ?? lead.arrival, departure: p.departure ?? lead.departure });
    }
  } else if (accept && !p.hotel.bookingUrl) {
    await ensureStay(p.uid, { id: `p-${p.id}`, guestEmail: p.guestEmail, guestName: p.guestName, arrival: p.arrival, departure: p.departure, rooms: p.rooms.reduce((t, r) => t + r.qty, 0) } as Lead);
  }
  // Tell the hotel straight away.
  const meta = (await hotelRef.collection("meta").doc("inbox").get()).data() as { automation?: { briefingTo?: string }; email?: string } | undefined;
  const to = meta?.automation?.briefingTo || p.hotel.email || meta?.email;
  if (to) {
    await brevoSend(to, `${p.guestName} ${accept ? "accepted" : "declined"} your proposal`, serviceEmail({
      title: accept ? "Proposal accepted" : "Proposal declined", category: "Hotel inbox",
      intro: `${p.guestName} ${accept ? "accepted" : "declined"} “${p.title}”.`,
      sections: [{ label: "Proposal details", rows: [
        ["Guest", p.guestName],
        ["Email", p.guestEmail],
        ["Total", money(proposalTotal(p), p.currency)],
        ...(p.arrival ? [["Arrival", longDay(p.arrival)] as [string, string]] : []),
      ] }, ...(note ? [{ label: "Guest note", text: note }] : [])],
      action: { label: "Open hotel inbox", href: `${site}/inbox` },
      note: accept && p.hotel.bookingUrl
        ? "The guest continued to your booking engine. Select Booking received once the reservation arrives."
        : undefined,
    })).catch((e) => console.error("proposal notify", e));
  }
  return { ok: true, status: accept ? "accepted" : "declined" };
}

/** The guest pressed "Book and pay": remember it, then send them to the hotel's booking engine on their dates. */
export async function bookingLinkFor(id: string) {
  const p = await publicProposal(id, false);
  if (!p || p.status !== "accepted" || !p.hotel.bookingUrl) return null;
  if (!p.bookClickedAt) await col().doc(id).set({ bookClickedAt: Date.now() }, { merge: true });
  return engineLink(p.hotel.bookingUrl, p.arrival, p.departure, p.rooms.reduce((t, r) => t + (r.qty || 0), 0));
}

/** The hotel saw the reservation and payment arrive: the enquiry becomes Confirmed and the guest joins the journey. */
export async function markBooked(uid: string, id: string) {
  const s = await col().doc(id).get();
  const p = s.data() as Proposal | undefined;
  if (!p || p.uid !== uid) throw new InboxError("Not found.", 404);
  if (p.status !== "accepted") throw new InboxError("The guest hasn't accepted this proposal yet.");
  const now = Date.now();
  await col().doc(id).set({ bookedAt: now }, { merge: true });
  const hotelRef = db().collection("hotels").doc(uid);
  if (p.leadId) {
    const leadRef = hotelRef.collection("leads").doc(p.leadId);
    const lead = (await leadRef.get()).data() as Lead | undefined;
    if (lead) {
      await leadRef.set({ stage: "confirmed", stageByHand: true, stageAt: now, state: "replied", awaitingBooking: false, updatedAt: now }, { merge: true });
      await ensureStay(uid, { ...lead, arrival: p.arrival ?? lead.arrival, departure: p.departure ?? lead.departure });
    }
  } else {
    await ensureStay(uid, { id: `p-${p.id}`, guestEmail: p.guestEmail, guestName: p.guestName, arrival: p.arrival, departure: p.departure, rooms: p.rooms.reduce((t, r) => t + r.qty, 0) } as Lead);
  }
  return { ...p, bookedAt: now };
}

/** A day after accepting without booking: one friendly reminder with the booking link. */
export async function nudgeUnbooked(uid: string, site: string) {
  const snap = await col().where("uid", "==", uid).where("status", "==", "accepted").get();
  let n = 0;
  for (const d of snap.docs) {
    const p = d.data() as Proposal;
    if (!p.hotel.bookingUrl || p.bookedAt || p.bookNudgedAt || !p.respondedAt || Date.now() - p.respondedAt < 24 * 36e5 || Date.now() - p.respondedAt > 6 * 864e5) continue;
    if (p.arrival && new Date(p.arrival + "T12:00:00").getTime() < Date.now()) continue;
    const first = (p.guestName || "").split(" ")[0];
    const body = [first ? `Hi ${first},` : "Hello,", `Thank you again for accepting your proposal${p.arrival ? ` for ${longDay(p.arrival)}` : ""}. Your room is reserved once the booking is completed, so here is the link to finish it whenever you're ready:`, `${site}/p/${p.id}/book`, "If anything has changed, just reply to this email and we'll adjust it.", ["Warm regards,", p.hotel.signer, [p.hotel.signerRole, p.hotel.name].filter(Boolean).join(", ")].filter(Boolean).join("\n")].join("\n\n");
    try {
      if (p.leadId) {
        const lead = (await db().collection("hotels").doc(uid).collection("leads").doc(p.leadId).get()).data() as Lead | undefined;
        if (lead) { await sendToGuest(uid, lead, lead.subject, body, "follow-up"); await d.ref.set({ bookNudgedAt: Date.now() }, { merge: true }); n++; }
      }
    } catch (e) { console.error("book nudge", (e as Error).message); }
  }
  return n;
}
