import { NextResponse, after } from "next/server";
import { currencyFor } from "@/lib/rooms";
import { autoBuildPage } from "@/lib/autoPage";
import { googleCheck } from "@/lib/googleCheck";
import { revalidatePath, revalidateTag } from "next/cache";
import { adminAuth } from "@/lib/firebaseAdmin";
import { InboxError } from "@/lib/inbox/server";
import { STAYS_TAG, addPhoto, enquire, getOwn, publishFirstDraft, removePhoto, saveOwn, setPublished } from "@/lib/staysServer";
import { siteUrl } from "@/lib/blogCms";
import { pubDb } from "@/lib/sqlDb";
import { countryName, photoUrl, publishProblems, type Listing } from "@/lib/stays";
import { adminDb } from "@/lib/firebaseAdmin";
import { eventsForHotel, findSetupEvents, runEventRadar, studioEventFeed } from "@/lib/eventsServer";
import { BUILD_LEASE_MS, eventLocationKey, SETUP_EVENT_LEASE_MS, setupEventStatus, setupProgress, type SetupEventResult, type SetupProgress } from "@/lib/setupStatus";

export const runtime = "nodejs";
export const maxDuration = 300;

async function uidFrom(idToken?: string) {
  const auth = adminAuth();
  if (!auth) throw new InboxError("Hotel pages aren't switched on yet.", 503);
  try {
    const t = await auth.verifyIdToken(idToken || "");
    if (t.email_verified === false && t.firebase?.sign_in_provider === "password") throw new InboxError("Confirm your email first.", 403);
    return t.uid;
  } catch (e) { if (e instanceof InboxError) throw e; throw new InboxError("Please log in again.", 401); }
}
const refresh = (slug?: string) => { revalidateTag(STAYS_TAG, "max"); revalidatePath("/stays", "layout"); if (slug) revalidatePath(`/stays/hotel/${slug}`); revalidatePath("/sitemap.xml"); };

async function publishCompletedSetup(uid: string, listing: Partial<Listing>, stats: SetupProgress, managed: boolean) {
  const { slug } = listing;
  if (!managed || !slug || !stats.setupAttempts || !stats.builtAt || stats.built?.fromSite !== true ||
    stats.building || stats.built?.error || listing.published || listing.publishedAt || publishProblems(listing).length) return false;
  const result = await publishFirstDraft(uid, slug);
  if (result.publishedAt) Object.assign(listing, { published: true, publishedAt: result.publishedAt });
  if (result.changed) refresh(slug);
  return result.changed;
}

const reindexEvents = () => runEventRadar(true).then(() => undefined).catch((error) => console.error("events after publish", error));

async function queueEventSearch(uid: string, listing: Partial<Listing>, mode: "setup" | "retry" | "backfill") {
  const db = await pubDb();
  if (!db) throw new InboxError("Event search is temporarily unavailable.", 503);
  const key = eventLocationKey(listing);
  if (!key) return false;
  const stats = db.collection("hotels").doc(uid).collection("stats").doc("demand");
  const startedAt = Date.now();
  const claim = await db.runTransaction(async (tx) => {
    const current = ((await tx.get(stats)).data() || {}) as SetupProgress;
    const phase = setupProgress(current, !!listing.published, true).phase;
    if (phase !== "review" && phase !== "live") return null;
    const state = setupEventStatus(listing, current.setupEvents);
    const prior = current.setupEvents;
    if (mode === "backfill" ? state.state !== "found" || state.entries || prior?.backfillAttempted
      : state.state !== "idle" && !(mode === "retry" && state.state === "unavailable")) return null;
    const saved = mode === "backfill" ? prior?.result ?? null : null;
    tx.set(stats, { setupEvents: { key, startedAt, result: saved, backfillAttempted: mode === "backfill" } }, { merge: true });
    return { saved };
  });
  if (!claim) return false;
  after(async () => {
    let result: SetupEventResult;
    try {
      const address = /^Your street address|Example Lane/i.test(listing.address || "") ? "" : listing.address;
      result = await findSetupEvents({ ...listing, address } as Listing);
    } catch (error) {
      console.error("studio event search", error);
      result = { state: "unavailable", count: 0, sample: [] };
    }
    await db.runTransaction(async (tx) => {
      const { setupEvents } = ((await tx.get(stats)).data() || {}) as SetupProgress;
      if (setupEvents?.startedAt === startedAt && setupEvents.key === key) {
        tx.set(stats, { setupEvents: { key, startedAt, result: result.state !== "found" && claim.saved ? claim.saved : result } }, { merge: true });
      }
    });
  });
  return true;
}

/** Hotel actions need a login; "enquiry" comes from a traveller on a public page. */
export async function POST(req: Request) {
  try {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown> & { action?: string; idToken?: string };
    if (b.action === "enquiry") {
      const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
      return NextResponse.json(await enquire(b as never, ip, siteUrl));
    }
    const uid = await uidFrom(b.idToken);
    switch (b.action) {
      case "setup-status":
      case "setup-save": {
        const db = await pubDb();
        if (!db) throw new InboxError("Hotel setup is temporarily unavailable.", 503);
        const account = db.collection("hotels").doc(uid);
        const [own, hotel, progress] = await Promise.all([
          getOwn(uid), account.get(), account.collection("stats").doc("demand").get(),
        ]);
        const profile = hotel.data()?.profile;
        const stats = (progress.data() || {}) as SetupProgress;
        if (b.action === "setup-status") {
          if (await publishCompletedSetup(uid, own.listing, stats, !!profile?.onboarding)) after(reindexEvents);
          const status = setupProgress(stats, !!own.listing.published, !!profile?.onboarding);
          const address = own.listing.address || "";
          const listing = { ...own.listing, address: /^Your street address|Example Lane/i.test(address) ? "" : address };
          const { state, count, sample } = setupEventStatus(listing, stats.setupEvents);
          return NextResponse.json({ ...status, aiAvailable: !!process.env.GROQ_API_KEY, listing, events: { state, count, sample } });
        }
        const status = setupProgress(stats, !!own.listing.published, !!profile?.onboarding);
        if (status.phase !== "review") throw new InboxError("Your draft isn’t ready for edits yet.", 409);
        const input = (b.listing || {}) as Partial<Listing>;
        const { listing } = await saveOwn(uid, {
          ...own.listing, name: input.name, town: input.town, country: input.country, state: input.state, address: input.address,
          description: input.description, bookingUrl: input.bookingUrl, collections: input.collections,
        }, { incomplete: true, validateBooking: true });
        const region = listing.country && listing.country !== "US" ? countryName(listing.country) : listing.state;
        const town = [listing.town, region].filter(Boolean).join(", ");
        await account.set({ profile: { name: listing.name, town, address: listing.address, bookingUrl: listing.bookingUrl } }, { merge: true });
        refresh(listing.slug);
        return NextResponse.json({ listing });
      }
      case "setup-events": {
        const { listing } = await getOwn(uid);
        const started = await queueEventSearch(uid, listing, b.retry === true ? "retry" : "setup");
        return NextResponse.json({ ok: true, started });
      }
      case "get": return NextResponse.json(await getOwn(uid));
      case "findRooms": {
        // Room types from the hotel page first, else read from the hotel's own website.
        const me = await getOwn(uid);
        const page = (me.listing.rooms || []).map((r) => ({ name: r.label, sleeps: null, price: r.price ?? null }));
        if (page.length) return NextResponse.json({ rooms: page, currency: currencyFor(me.listing.country), from: "page" });
        const { findRooms } = await import("@/lib/roomsServer");
        const site = String(me.listing.website || b.website || "");
        const f = await findRooms(site, me.listing.country);
        return NextResponse.json({ rooms: f.rooms, currency: f.currency, from: "site", site });
      }
      case "setup-build":
      case "autobuild": {
        const initial = b.action === "setup-build";
        const db = await pubDb();
        if (!db) return NextResponse.json({ error: "Hotel setup is temporarily unavailable." }, { status: 503 });
        const account = db.collection("hotels").doc(uid);
        const profile = initial ? (await account.get()).data()?.profile as { onboarding?: unknown; website?: string; name?: string; town?: string; rooms?: string; type?: string } | undefined : undefined;
        if (initial && !profile?.onboarding) return NextResponse.json({ error: "Save your hotel details first." }, { status: 409 });
        const site = String(initial ? profile?.website || "" : b.website || "").trim();
        if (!/^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(site)) return NextResponse.json({ error: "Enter your hotel’s website, like yourhotel.com." }, { status: 400 });
        const stats = account.collection("stats").doc("demand");
        const startedAt = Date.now();
        const claimed = await db.runTransaction(async (tx) => {
          const prior = (await tx.get(stats)).data() as SetupProgress | undefined;
          const attempts = prior?.setupAttempts || 0;
          if (prior?.building && startedAt - prior.building < BUILD_LEASE_MS) return false;
          if (initial && setupProgress(prior || {}, false, true, startedAt).phase !== "idle") return false;
          tx.set(stats, { building: startedAt, buildStart: startedAt, built: null, builtAt: null, ...(initial ? { setupAttempts: attempts + 1 } : {}) }, { merge: true });
          return true;
        });
        if (!claimed) return NextResponse.json({ ok: true, started: false });
        const hints = profile ? { name: profile.name, town: profile.town, rooms: profile.rooms, type: profile.type } : (b.hints || {}) as never;
        after(async () => {
          let result;
          try {
            result = await autoBuildPage(uid, site, { force: !initial && !!b.force, hints, publish: !initial, setup: initial });
            await stats.set({ building: 0, built: result, builtAt: Date.now() }, { merge: true });
          } catch (error) {
            console.error("autobuild", error);
            await stats.set({ building: 0, built: { error: "Setup interrupted." }, ...(initial ? { builtAt: Date.now() } : {}) }, { merge: true });
            return;
          }
          let published = result.published;
          if (initial && !published) {
            try {
              const [{ listing }, saved] = await Promise.all([getOwn(uid), stats.get()]);
              published = await publishCompletedSetup(uid, listing, saved.data() as SetupProgress, true);
            } catch (error) { console.error("setup publication", error); }
          }
          if (!initial || !published) refresh(result.slug);
          if (published) await reindexEvents();
        });
        return NextResponse.json({ ok: true, started: true }, { status: 202 });
      }
      case "google": return NextResponse.json(await googleCheck(uid));
      case "demand": {
        const own = await getOwn(uid);
        const account = (await pubDb())?.collection("hotels").doc(uid);
        const stats = ((await account?.collection("stats").doc("demand").get())?.data() || {}) as SetupProgress & { clicks?: number; months?: Record<string, Record<string, number>> };
        if (account && stats.setupAttempts && stats.builtAt && !own.listing.published && !own.listing.publishedAt && !own.problems.length) {
          try {
            const managed = !!(await account.get()).data()?.profile?.onboarding;
            if (await publishCompletedSetup(uid, own.listing, stats, managed)) after(reindexEvents);
          } catch (error) { console.error("recover setup publication", error); }
        }
        const slug = own.listing.published ? own.listing.slug : undefined;
        const month = new Date().toISOString().slice(0, 7);
        const feed = await studioEventFeed(own.listing, stats.setupEvents);
        const events = feed.events.slice(0, 12);
        const now = new Date(); const keys = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1)).toISOString().slice(0, 7));
        const months = keys.map((k) => ({ month: k, clicks: stats.months?.[k]?.clicks || 0, event: stats.months?.[k]?.event || 0 }));
        const cur = stats.months?.[month] || {};
        const sources = { event: cur.event || 0, page: cur.page || 0, other: Math.max(0, (cur.clicks || 0) - (cur.event || 0) - (cur.page || 0)) };
        const ph = (own.listing.photos || [])[0];
        const st = stats as { buildStart?: number; stRead?: number; stWrite?: number; stPhotos?: number };
        const since = st.buildStart || 0;
        // What the current build has really finished (empty when no build has run since sign-up).
        const stage = { read: !!since && (st.stRead || 0) >= since, write: !!since && (st.stWrite || 0) >= since, photos: !!since && (st.stPhotos || 0) >= since };
        return NextResponse.json({ stage, descOk: (own.listing.description || "").trim().length >= 200, buildError: stats.built?.error || null, cover: ph && own.listing.slug ? photoUrl(own.listing.slug, ph) : null, town: own.listing.town || "", country: own.listing.country || (own.listing.town ? "US" : ""), months, sources, lastMonth: months[10]?.clicks || 0, eventsCount: feed.count, eventState: feed.state, linkedEventsCount: feed.linkedCount, building: !!stats.building && Date.now() - stats.building < BUILD_LEASE_MS, builtAt: stats.builtAt || null, setupAttempts: stats.setupAttempts || 0, photos: (own.listing.photos || []).length, problems: own.problems, website: own.listing.website || "", published: !!slug, slug: slug || null, bookingUrl: !!own.listing.bookingUrl, clicksMonth: stats.months?.[month]?.clicks || 0, fromEvents: stats.months?.[month]?.event || 0, clicksTotal: stats.clicks || 0, events });
      }
      case "events": {
        const own = await getOwn(uid);
        const stats = (await (await pubDb())?.collection("hotels").doc(uid).collection("stats").doc("demand").get())?.data() as SetupProgress | undefined;
        const scan = setupEventStatus(own.listing, stats?.setupEvents);
        const backfill = scan.state === "found" && !scan.entries && !stats?.setupEvents?.backfillAttempted;
        const fresh = scan.state === "idle" && await queueEventSearch(uid, own.listing, "setup");
        const refreshing = scan.state === "searching" || fresh || (backfill
          ? await queueEventSearch(uid, own.listing, "backfill")
          : !!stats?.setupEvents?.backfillAttempted && scan.state === "found" && !scan.entries && Date.now() - stats.setupEvents.startedAt < SETUP_EVENT_LEASE_MS);
        const feed = await studioEventFeed(own.listing, stats?.setupEvents);
        return NextResponse.json({ town: own.listing.town || "", ...feed, state: fresh && !feed.count ? "searching" : feed.state, refreshing });
      }
      case "clicks": {
        // Recent booking clicks (90 days) with the event each came from, for the dashboard's detail panels.
        const db = await pubDb();
        const since = Date.now() - 90 * 86_400_000;
        type C = { from?: string; event?: string | null; at?: number };
        const own = ((await db?.collection("hotels").doc(uid).collection("clicks").get())?.docs || []).map((x) => x.data() as C);
        const legacy = ((await db?.collection("clicks").where("uid", "==", uid).where("at", ">=", since).get())?.docs || []).map((x) => x.data() as C);
        const seen = new Set<string>();
        const list = [...own, ...legacy].filter((c) => { const k = `${c.at}|${c.event || ""}`; if (seen.has(k)) return false; seen.add(k); return true; }).filter((c) => (c.at || 0) >= since).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 500);
        const me = await getOwn(uid);
        const evs = me.listing.published && me.listing.slug ? await eventsForHotel(me.listing.slug, 1000) : [];
        const names = new Map(evs.map((e) => [e.slug, e.name]));
        const pretty = (s: string) => s.replace(/-\d{4}-\d{2}-\d{2}.*$/, "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        return NextResponse.json({ clicks: list.map((c) => ({ at: c.at || 0, from: c.from || "page", event: c.event || null, eventName: c.event ? names.get(c.event) || pretty(c.event) : null })) });
      }
      case "syncBooking": {
        // Hotel setup changed the booking link or website: keep the hotel page in step.
        const me = await getOwn(uid);
        if (!me.listing.slug || !me.listing.name || !me.listing.town) return NextResponse.json({ ok: true });
        const bookingUrl = String(b.bookingUrl ?? me.listing.bookingUrl ?? ""), website = String(b.website ?? me.listing.website ?? "");
        if (bookingUrl === (me.listing.bookingUrl || "") && website === (me.listing.website || "")) return NextResponse.json({ ok: true });
        const r = await saveOwn(uid, { ...me.listing, bookingUrl, website } as never); refresh(r.listing.slug);
        return NextResponse.json({ ok: true });
      }
      case "save": { const r = await saveOwn(uid, (b.listing || {}) as never); refresh(r.listing.slug); return NextResponse.json(r); }
      case "photo": { const r = await addPhoto(uid, String(b.data || ""), String(b.alt || "")); refresh(); return NextResponse.json(r); }
      case "removePhoto": { const r = await removePhoto(uid, String(b.id || "")); refresh(); return NextResponse.json(r); }
      case "publish": { const r = await setPublished(uid, !!b.on); refresh(r.slug); after(() => runEventRadar(true).then(() => undefined).catch(() => undefined)); /* add or drop this hotel's events now */ return NextResponse.json(r); }
      default: return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e) {
    const err = e instanceof InboxError ? e : new InboxError("Something went wrong. Please try again.", 500);
    if (!(e instanceof InboxError)) console.error("stays", e);
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
