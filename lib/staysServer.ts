import { serviceEmail } from "./serviceEmail";
/** Stays on the server: listings in Firestore listings/{slug} (written only here), photos in listings/{slug}/photos/{id}. */
import { pubDb } from "./sqlDb";
import { roomList } from "./rooms";
import type { HotelKB } from "./profile";
import { randomBytes } from "crypto";
import { unstable_cache } from "next/cache";
import { adminAuth, adminDb } from "./firebaseAdmin";
import { InboxError } from "./inbox/server";
import { brevoSend } from "./inbox/automation";
import { extract, type Lead } from "./inbox/analyze";
import { AMENITIES, COLLECTIONS, COUNTRY_CODES, SECTIONS, STATES, parseCountry, placeName, publishProblems, slugify, type Listing } from "./stays";

export const STAYS_TAG = "stays";
const db = () => { const d = adminDb(); if (!d) throw new InboxError("Hotel pages aren't switched on yet.", 503); return d; };
/** Hotel pages, their photos and stats live in our own database once migrated (see lib/sqlDb). */
const pdb = async () => { const d = await pubDb(); if (!d) throw new InboxError("Hotel pages aren't switched on yet.", 503); return d; };
const col = async () => (await pdb()).collection("listings");
const clip = (s: unknown, n: number) => String(s ?? "").trim().slice(0, n);
const url = (s: unknown) => { const u = clip(s, 400); return /^https:\/\/[^\s/]+\.[^\s]+$/i.test(u) && !/boutiquehotelscmo\.com|example\.(com|org|net)|yourhotel/i.test(u) ? u : ""; };
const unwrap = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(unwrap);
  if (v && typeof v === "object") { const o = v as Record<string, unknown>; if (Array.isArray(o.__a) && Object.keys(o).length === 1) return (o.__a as unknown[]).map(unwrap); return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, unwrap(x)])); }
  return v;
};

type Profile = { name?: string; town?: string; address?: string; color?: string; bookingUrl?: string; website?: string; replyEmail?: string; avgRate?: number; kb?: HotelKB };
async function profileOf(uid: string) { return (unwrap((await db().collection("hotels").doc(uid).get()).data()?.profile) || {}) as Profile; }

/** Rooms and policies come from the hotel's saved answers, so there is one place to keep them true. */
function fromProfile(p: Profile) {
  const kb = (p.kb || {}) as HotelKB;
  const share = !!kb.roomTypes?.some((r) => (r.price || 0) > 0);
  const rooms = roomList(kb).slice(0, 10).map((r) => ({ label: r.name, detail: r.sleeps ? `Sleeps ${r.sleeps}` : "", price: share ? r.price ?? null : null }));
  const k = p.kb || {};
  return { rooms, policies: { checkIn: k.checkIn || "", checkOut: k.checkOut || "", cancellation: k.cancellation || "", pets: k.pets || "", parking: k.parking || "", breakfast: k.breakfast || "" } };
}

async function slugFor(uid: string, name: string, town: string) {
  const base = slugify(`${name} ${town}`) || "hotel";
  for (let i = 0; i < 50; i++) {
    const s = i ? `${base}-${i + 1}` : base;
    const d = await (await col()).doc(s).get();
    if (!d.exists || (d.data() as Listing).uid === uid) return s;
  }
  return `${base}-${randomBytes(3).toString("hex")}`;
}

async function ownSlug(uid: string) { return ((await (await pdb()).collection("hotels").doc(uid).collection("meta").doc("listing").get()).data() as { slug?: string } | undefined)?.slug || null; }

/** The hotel's page, or a starting point built from its profile. */
export async function getOwn(uid: string) {
  const slug = await ownSlug(uid);
  const p = await profileOf(uid);
  if (slug) {
    const d = await (await col()).doc(slug).get();
    if (d.exists) { const l = d.data() as Listing; return { listing: { ...l, ...fromProfile(p) }, problems: publishProblems(l) }; }
  }
  const draftCountry = parseCountry(p.town || "") || "US";
  const draft: Partial<Listing> = { name: p.name || "", town: (p.town || "").split(",")[0].trim(), country: draftCountry, state: draftCountry !== "US" ? "" : (STATES.find(([c, n]) => new RegExp(`\\b(${c}|${n})\\b`, "i").test(p.town || ""))?.[0]) || "",
    address: p.address || "", tagline: "", description: "", photos: [], collections: [], amenities: [], highlights: [], sections: {}, nearby: [], faqs: [], priceFrom: null, bookingUrl: url(p.bookingUrl), website: url(p.website), color: p.color, published: false, ...fromProfile(p) };
  return { listing: draft, problems: publishProblems(draft) };
}

export async function saveOwn(uid: string, input: Partial<Listing>, { incomplete = false, validateBooking = false } = {}) {
  const p = await profileOf(uid);
  let slug = await ownSlug(uid);
  const name = clip(input.name, 120), town = clip(input.town, 80);
  if (!name || (!incomplete && !town)) throw new InboxError("Add your hotel's name and town.");
  const country = COUNTRY_CODES.includes(String(input.country || "US")) ? String(input.country || "US") : "US";
  const state = country === "US" && STATES.some(([c]) => c === input.state) ? String(input.state) : "";
  if (!incomplete && country === "US" && !state) throw new InboxError("Pick your state.");
  const existing = slug ? ((await (await col()).doc(slug).get()).data() as Listing | undefined) : undefined;
  if (!existing) { slug = await slugFor(uid, name, town); }
  const now = Date.now();
  const keepPhotos = new Map((existing?.photos || []).map((x) => [x.id, x]));
  const photos = (Array.isArray(input.photos) ? input.photos : existing?.photos || []).filter((x) => keepPhotos.has(x.id)).map((x) => ({ ...keepPhotos.get(x.id)!, alt: clip(x.alt, 140) }));
  const l: Listing = {
    slug: slug!, uid, name, town, state, country, area: clip(input.area, 60), address: clip(input.address, 200),
    tagline: clip(input.tagline, 120), description: clip(input.description, 6000),
    photos, collections: (input.collections || []).filter((c) => COLLECTIONS.some((x) => x.id === c)).slice(0, 5),
    amenities: (input.amenities || []).filter((a) => AMENITIES.includes(a)).slice(0, 20),
    priceFrom: input.priceFrom && Number(input.priceFrom) > 0 ? Math.min(Math.round(Number(input.priceFrom)), 100000) : null,
    bookingUrl: url(input.bookingUrl), website: url(input.website), color: /^#[0-9a-f]{6}$/i.test(String(p.color)) ? p.color : "#1f3b33",
    highlights: (Array.isArray(input.highlights) ? input.highlights : []).map((h) => clip(h, 120)).filter(Boolean).slice(0, 6),
    sections: Object.fromEntries(SECTIONS.map((x) => [x.id, clip(input.sections?.[x.id], 3000)]).filter(([, v]) => v)),
    nearby: (Array.isArray(input.nearby) ? input.nearby : []).map((n) => ({ name: clip(n?.name, 80), distance: clip(n?.distance, 40) })).filter((n) => n.name).slice(0, 12),
    faqs: (Array.isArray(input.faqs) ? input.faqs : []).map((f) => ({ q: clip(f?.q, 160), a: clip(f?.a, 1000) })).filter((f) => f.q && f.a).slice(0, 10),
    ...fromProfile(p),
    published: existing?.published ?? false, createdAt: existing?.createdAt || now, updatedAt: now, ...(existing?.publishedAt ? { publishedAt: existing.publishedAt } : {}),
  };
  if (validateBooking && clip(input.bookingUrl, 400) && !l.bookingUrl) throw new InboxError("Enter a valid HTTPS booking link.");
  if (l.published && publishProblems(l).length) l.published = false;
  await (await col()).doc(l.slug).set(JSON.parse(JSON.stringify(l)));
  await (await pdb()).collection("hotels").doc(uid).collection("meta").doc("listing").set({ slug: l.slug });
  return { listing: l, problems: publishProblems(l) };
}

export async function setPublished(uid: string, on: boolean) {
  const slug = await ownSlug(uid);
  if (!slug) throw new InboxError("Save your page first.");
  const ref = (await col()).doc(slug);
  const l = (await ref.get()).data() as Listing;
  if (on) { const pr = publishProblems(l); if (pr.length) throw new InboxError(pr[0]); }
  await ref.set({ published: on, updatedAt: Date.now(), ...(on && !l.publishedAt ? { publishedAt: Date.now() } : {}) }, { merge: true });
  return { slug, published: on };
}

/** Publish a complete first-time draft once, including when setup is resumed. */
export async function publishFirstDraft(uid: string, slug: string) {
  const database = await pdb();
  const ref = database.collection("listings").doc(slug);
  return database.runTransaction(async (tx) => {
    const listing = (await tx.get(ref)).data() as Listing | undefined;
    if (!listing || listing.uid !== uid) return { publishedAt: null, changed: false };
    if (listing.published) return { publishedAt: listing.publishedAt || listing.updatedAt, changed: false };
    if (listing.publishedAt || publishProblems(listing).length) return { publishedAt: null, changed: false };
    const now = Date.now();
    tx.set(ref, { published: true, publishedAt: now, updatedAt: now }, { merge: true });
    return { publishedAt: now, changed: true };
  });
}

const MAX_PHOTOS = 12, MAX_BYTES = 700_000;
export async function addPhoto(uid: string, dataUrl: string, alt: string) {
  const slug = await ownSlug(uid);
  if (!slug) throw new InboxError("Save your page first.");
  const m = /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || "");
  if (!m) throw new InboxError("That file isn't a photo we can use. Try a JPG or PNG.");
  if (Buffer.byteLength(m[2], "base64") > MAX_BYTES) throw new InboxError("That photo is too large even after shrinking. Try a smaller one.");
  const ref = (await col()).doc(slug);
  const l = (await ref.get()).data() as Listing;
  if (l.photos.length >= MAX_PHOTOS) throw new InboxError(`You can add up to ${MAX_PHOTOS} photos.`);
  const id = randomBytes(6).toString("hex"), v = Date.now();
  await ref.collection("photos").doc(id).set({ data: dataUrl, createdAt: v });
  const photo = { id, alt: clip(alt, 140) || `${l.name}`, v };
  await ref.set({ photos: [...l.photos, photo], updatedAt: v }, { merge: true });
  return photo;
}

export async function removePhoto(uid: string, id: string) {
  const slug = await ownSlug(uid);
  if (!slug) throw new InboxError("Not found.", 404);
  const ref = (await col()).doc(slug);
  const l = (await ref.get()).data() as Listing;
  const photos = l.photos.filter((p) => p.id !== id);
  await ref.collection("photos").doc(id).delete().catch(() => undefined);
  const patch: Partial<Listing> = { photos, updatedAt: Date.now() };
  if (l.published && photos.length < 3) patch.published = false;
  await ref.set(patch, { merge: true });
  return { photos, published: patch.published ?? l.published };
}

/* ---------- Public reads (cached; saving revalidates the "stays" tag) ---------- */

const publishedListingsCached = unstable_cache(async (): Promise<Listing[]> => {
  const d = await pubDb();
  if (!d) return [] as Listing[];
  const snap = await d.collection("listings").where("published", "==", true).get();
  return snap.docs.map((x) => x.data() as Listing).sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0));
}, ["stays-published"], { revalidate: 3600, tags: [STAYS_TAG] });

const listingBySlugCached = unstable_cache(async (slug: string): Promise<Listing | null> => {
  const d = await pubDb();
  if (!d || !/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const s = await d.collection("listings").doc(slug).get();
  const l = s.data() as Listing | undefined;
  return l?.published ? l : null;
}, ["stays-listing"], { revalidate: 3600, tags: [STAYS_TAG] });

export async function listingPhoto(slug: string, id: string) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug) || !/^[a-f0-9]{12}$/.test(id)) return null;
  const s = await (await pdb()).collection("listings").doc(slug).collection("photos").doc(id).get();
  const m = /^data:(image\/\w+);base64,(.+)$/.exec((s.data() as { data?: string } | undefined)?.data || "");
  return m ? { type: m[1], bytes: Buffer.from(m[2], "base64") } : null;
}

/* ---------- Enquiries from the public page ---------- */

const hits = new Map<string, number[]>();
function limited(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now); hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return list.length > max;
}

export type EnquiryInput = { slug: string; name: string; email: string; arrival?: string; departure?: string; guests?: number; rooms?: number; occasion?: string; message: string; enquiry_extra?: string };
const OCC: Record<string, Lead["type"]> = { stay: "booking", wedding: "wedding", group: "group", corporate: "corporate", other: "general" };
const iso = (s?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s || "") ? s! : null);

export async function enquire(input: EnquiryInput, ip: string, site: string) {
  // Older pages can still post autofilled website/fax fields. Only inspect the non-editable trap.
  if (input.enquiry_extra) throw new InboxError("We couldn’t submit this form. Reload the page and try again.");
  const arrival = iso(input.arrival), departure = iso(input.departure);
  if (arrival && departure && departure <= arrival) throw new InboxError("Check-out must be after check-in.");
  if (limited(`ip:${ip}`, 6, 3600_000)) throw new InboxError("Too many enquiries from here. Please try again later.", 429);
  const l = await listingBySlug(clip(input.slug, 80));
  if (!l) throw new InboxError("This hotel isn't taking enquiries here right now.", 404);
  const email = clip(input.email, 200).toLowerCase(), name = clip(input.name, 100), message = clip(input.message, 3000);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InboxError("Enter your email so the hotel can reply.");
  if (name.length < 2) throw new InboxError("Enter your name.");
  if (message.length < 10) throw new InboxError("Add a short message for the hotel.");
  if (limited(`em:${email}:${l.slug}`, 3, 86400_000)) throw new InboxError("You've already sent this hotel a few enquiries today. They'll be in touch.", 429);

  const nightsFromDates = arrival && departure && departure > arrival ? Math.round((Date.parse(departure) - Date.parse(arrival)) / 864e5) : null;
  const ex = extract(message, Date.now());
  const rooms = Math.min(Math.max(Math.round(Number(input.rooms) || 0), 0), 100) || ex.rooms || 1;
  const guests = Math.min(Math.max(Math.round(Number(input.guests) || 0), 0), 500) || ex.guests;
  const nights = nightsFromDates || ex.nights;
  const type = OCC[input.occasion || "stay"] || "booking";
  const profile = await profileOf(l.uid);
  const rate = profile.avgRate || l.priceFrom || 0;
  const now = Date.now();
  const database = db();
  const account = database.collection("hotels").doc(l.uid);
  const leads = account.collection("leads");
  let ref = leads.doc(email.replace(/[^a-z0-9@._-]/g, "_"));
  let old = (await ref.get()).data() as Lead | undefined;
  // A past guest whose last enquiry is already booked or lost is starting a new trip: give it its own card.
  if (old && (old.stage === "confirmed" || old.stage === "lost")) {
    ref = leads.doc(`${ref.id}#${new Date().toISOString().slice(0, 10)}`);
    old = (await ref.get()).data() as Lead | undefined;
  }
  const dates = arrival ? `${arrival}${departure ? ` to ${departure}` : ""}` : "";
  const summary = [dates && `Dates: ${dates}`, guests && `Guests: ${guests}`, input.rooms && `Rooms: ${rooms}`].filter(Boolean).join(" · ");
  const lead: Lead = {
    id: ref.id, guestEmail: email, guestName: name, type, subject: old?.subject || `Enquiry from your hotel page`,
    firstAt: old?.firstAt || now, lastInAt: now, lastOutAt: old?.lastOutAt ?? null, state: "needs-reply",
    stage: old?.stageByHand ? old.stage : old?.stage && old.stage !== "lost" ? old.stage : "new", ...(old?.stageByHand ? { stageByHand: true } : {}),
    quoted: old?.quoted || false, rooms, nights: nights ?? null, guests: guests ?? null, arrival: arrival || ex.arrival, departure: departure || ex.departure, datesText: dates,
    budget: ex.budget, value: old?.valueByHand ? old.value : rate && nights ? Math.round(rate * rooms * nights) : null, ...(old?.valueByHand ? { valueByHand: true } : {}),
    priority: type === "wedding" || type === "group" || type === "corporate" ? "high" : "medium",
    snippet: `${message}${summary ? `\n\n${summary}` : ""}`, lastInMessageId: null, references: [], messages: (old?.messages || 0) + 1,
    stageAt: old?.stageAt || now, updatedAt: now, source: "stays",
    ...(old?.notes ? { notes: old.notes } : {}), ...(old?.proposalId ? { proposalId: old.proposalId } : {}),
  };
  await ref.set(JSON.parse(JSON.stringify(lead)));

  // Tell the hotel now, and give the guest a copy.
  const validEmail = (address?: string) => {
    const value = typeof address === "string" ? address.trim() : "";
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value : undefined;
  };
  const hotelEmail = validEmail(profile.replyEmail);
  let to = hotelEmail;
  if (!to) {
    try {
      const meta = (await account.collection("meta").doc("inbox").get()).data() as { automation?: { briefingTo?: string }; email?: string } | undefined;
      to = validEmail(meta?.email) || validEmail(meta?.automation?.briefingTo);
    } catch (error) { console.error("stays enquiry notification settings", error); }
  }
  if (!to) {
    try { to = validEmail((await adminAuth()?.getUser(l.uid))?.email); }
    catch (error) { console.error("stays enquiry owner address", error); }
  }
  const facts: [string, string][] = [];
  if (dates) facts.push(["Dates", dates]);
  if (guests) facts.push(["Guests", String(guests)]);
  if (input.rooms) facts.push(["Rooms", String(rooms)]);
  const topics: Record<string, string> = { wedding: "Wedding", group: "Group trip", corporate: "Work trip or retreat", other: "General question" };
  const topic = topics[input.occasion || ""];
  if (typeof topic === "string") facts.push(["Topic", topic]);
  const messageSection = { label: "Guest message", text: message };
  const hotelNotice = to ? brevoSend(to, `New enquiry from ${name}`, serviceEmail({
    title: "New guest enquiry", category: "Hotel inbox", intro: `${name} sent a message from your ${l.name} hotel page.`,
    sections: [{ label: "Enquiry details", rows: [["From", name], ["Email", email], ...facts] }, messageSection],
    action: { label: "Open hotel inbox", href: `${site}/inbox` },
    note: "Reply from your studio inbox to keep the conversation with the enquiry.",
  }), { name: "boutiquehotelscmo", tag: "stays-hotel-enquiry" }) : Promise.reject(new Error("No hotel notification address"));
  const guestCopy = brevoSend(email, `Your enquiry to ${l.name}`, serviceEmail({
    title: "Your enquiry has been sent", category: "Enquiry copy", brand: l.name,
    intro: `Hi ${name.split(/\s+/)[0]}, your message went to the team at ${l.name}. They can reply to you by email.`,
    sections: [...(facts.length ? [{ label: "Stay details", rows: facts }] : []), messageSection],
    action: { label: "View hotel page", href: `${site}/stays/hotel/${l.slug}` },
    note: "This email is a copy of your enquiry. The hotel will confirm any reservation separately.",
  }), { name: l.name, replyTo: hotelEmail || to, tag: "stays-guest-enquiry-copy" });
  const [notice, copy] = await Promise.allSettled([hotelNotice, guestCopy]);
  if (notice.status === "rejected") {
    console.error("stays enquiry hotel email failed", { listing: l.slug, error: notice.reason });
    await database.runTransaction(async (tx) => {
      const current = (await tx.get(ref)).data() as Lead | undefined;
      if (current?.lastInAt === now) tx.set(ref, { enquiryAlertFailed: true }, { merge: true });
    }).catch((error) => console.error("stays enquiry notification status", error));
  }
  if (copy.status === "rejected") console.error("stays enquiry guest copy failed", { listing: l.slug, error: copy.reason });
  return { ok: true, guestCopyAccepted: copy.status === "fulfilled" };
}

/** Never read the database while the site is being built (each build worker would read everything, which uses up the daily quota),
 *  and never let a database hiccup take a page down: empty results instead, and they are not cached. */
export const duringBuild = () => process.env.NEXT_PHASE === "phase-production-build";
export async function safeRead<T>(fn: () => Promise<T>, empty: T): Promise<T> {
  if (duringBuild()) return empty;
  try { return await fn(); } catch (e) { console.error("db read", (e as Error).message); return empty; }
}
export const publishedListings = (): Promise<Listing[]> => safeRead(() => publishedListingsCached(), [] as Listing[]);
export const listingBySlug = (slug: string): Promise<Listing | null> => safeRead(() => listingBySlugCached(slug), null as Listing | null);
/** For jobs that change data (the event radar): errors are thrown, never read as an empty list. */
export const publishedListingsStrict = (): Promise<Listing[]> => publishedListingsCached();
