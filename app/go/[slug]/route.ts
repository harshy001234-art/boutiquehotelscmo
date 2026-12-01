import { NextResponse } from "next/server";
import { incr, pubDb } from "@/lib/sqlDb";
import { listingBySlug } from "@/lib/staysServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const SITE = "https://boutiquehotelscmo.com";

/** Tracked hand-off from our pages to the hotel's own booking page: /go/{hotel}?from=event&e={event} */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = await listingBySlug(slug);
  if (!l) return NextResponse.redirect(`${SITE}/stays`, 302);
  const q = new URL(req.url).searchParams;
  const from = (q.get("from") || "page").replace(/[^a-z-]/g, "").slice(0, 20);
  const ev = (q.get("e") || "").replace(/[^a-z0-9-]/g, "").slice(0, 100);
  const dest = l.bookingUrl || l.website || `${SITE}/stays/hotel/${l.slug}`;
  const ua = req.headers.get("user-agent") || "";
  const d = await pubDb();
  if (d && !/bot|crawl|spider|preview|fetch|monitor|curl|wget/i.test(ua)) {
    const month = new Date().toISOString().slice(0, 7);
    const at = Date.now();
    await Promise.all([
      d.collection("clicks").add({ slug, uid: l.uid, from, event: ev || null, at }),
      // The hotel's own copy, so its dashboard can list recent clicks without scanning everyone's.
      d.collection("hotels").doc(l.uid).collection("clicks").add({ from, event: ev || null, at }),
      d.collection("hotels").doc(l.uid).collection("stats").doc("demand").set(
        { clicks: await incr(), months: { [month]: { clicks: await incr(), [from]: await incr() } }, lastClickAt: Date.now() }, { merge: true }),
    ]).catch((e) => console.error("go", (e as Error).message));
  }
  const u = new URL(dest);
  if (!/boutiquehotelscmo\.com$/.test(u.hostname)) { u.searchParams.set("utm_source", "boutiquehotelscmo"); u.searchParams.set("utm_medium", from); if (ev) u.searchParams.set("utm_campaign", ev.slice(0, 60)); }
  return NextResponse.redirect(u.toString(), 302);
}
