import { NextResponse, after } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { adminAuth } from "@/lib/firebaseAdmin";
import { pubDb } from "@/lib/sqlDb";
import { isAdminEmail } from "@/lib/blogCms";
import { STAYS_TAG } from "@/lib/staysServer";
import { runEventRadar } from "@/lib/eventsServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin only: list every hotel page, and hide pages (one, or all that are live). */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { idToken?: string; action?: string; slug?: string };
  const auth = adminAuth(), db = await pubDb();
  if (!auth || !db) return NextResponse.json({ error: "Server not configured." }, { status: 500 });
  const who = b.idToken ? await auth.verifyIdToken(b.idToken).catch(() => null) : null;
  if (!who?.email_verified || !isAdminEmail(who.email)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const snap = await db.collection("listings").get();
  const rows = snap.docs.map((d) => { const l = d.data() as { name?: string; town?: string; country?: string; state?: string; published?: boolean; uid?: string; updatedAt?: number }; return { slug: d.id, name: l.name || d.id, place: [l.town, l.state || l.country].filter(Boolean).join(", "), published: !!l.published, updatedAt: l.updatedAt || 0 }; });
  if (b.action === "hide" || b.action === "hideAll") {
    const targets = rows.filter((r) => r.published && (b.action === "hideAll" || r.slug === b.slug));
    await Promise.all(targets.map((r) => db.collection("listings").doc(r.slug).set({ published: false, updatedAt: Date.now() }, { merge: true })));
    revalidateTag(STAYS_TAG, "max"); revalidatePath("/stays", "layout"); revalidatePath("/sitemap.xml");
    targets.forEach((r) => revalidatePath(`/stays/hotel/${r.slug}`));
    after(() => runEventRadar(true).then(() => undefined).catch(() => undefined));
    targets.forEach((r) => (r.published = false));
    return NextResponse.json({ hidden: targets.length, rows });
  }
  return NextResponse.json({ rows });
}
