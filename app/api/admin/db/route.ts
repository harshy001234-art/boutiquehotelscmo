import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { adminAuth, firestoreDb } from "@/lib/firebaseAdmin";
import { isAdminEmail } from "@/lib/blogCms";
import { sqlCheck, sqlConfigured, sqlDb, sqlLive } from "@/lib/sqlDb";
import { STAYS_TAG } from "@/lib/staysServer";
import { EVENTS_TAG } from "@/lib/eventsServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

type Doc = { path: string; data: Record<string, unknown> };

/** Admin only: check our own database, and copy hotel pages, events and stats into it from Firestore (once). */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { idToken?: string; action?: string };
  const auth = adminAuth();
  const who = auth && b.idToken ? await auth.verifyIdToken(b.idToken).catch(() => null) : null;
  if (!who?.email_verified || !isAdminEmail(who.email)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  if (!sqlConfigured()) return NextResponse.json({ error: "DB_HOST, DB_NAME, DB_USER and DB_PASSWORD aren't all set in Hostinger yet." }, { status: 400 });

  try {
    if (b.action === "check") {
      const c = await sqlCheck();
      return NextResponse.json({ ...c, live: await sqlLive() });
    }
    if (b.action === "fresh") { // start clean: no copy, the site uses our database from now on
      await sqlCheck();
      await sqlDb.collection("system").doc("migration").set({ doneAt: Date.now(), copied: 0, fresh: true });
      revalidateTag(STAYS_TAG, "max"); revalidateTag(EVENTS_TAG, "max");
      return NextResponse.json({ ok: true, copied: 0 });
    }
    if (b.action === "migrate") {
      const fs = firestoreDb();
      if (!fs) return NextResponse.json({ error: "Firestore isn't configured." }, { status: 500 });
      await sqlCheck();
      const out: Doc[] = [];
      const grab = async (col: string) => (await fs.collection(col).get()).docs.forEach((d) => out.push({ path: `${col}/${d.id}`, data: d.data() }));
      const listings = await fs.collection("listings").get();
      for (const l of listings.docs) {
        out.push({ path: `listings/${l.id}`, data: l.data() });
        (await l.ref.collection("photos").get()).docs.forEach((p) => out.push({ path: `listings/${l.id}/photos/${p.id}`, data: p.data() }));
        const uid = l.get("uid") as string | undefined;
        if (uid) for (const sub of ["stats/demand", "meta/listing"]) {
          const s = await fs.doc(`hotels/${uid}/${sub}`).get();
          if (s.exists) out.push({ path: `hotels/${uid}/${sub}`, data: s.data()! });
        }
      }
      for (const c of ["events", "listingGeo", "venueGeo", "system"]) await grab(c);
      // Write in small batches; the switch flag goes last, so a failed copy changes nothing.
      for (let i = 0; i < out.length; i += 100) {
        const batch = sqlDb.batch();
        for (const d of out.slice(i, i + 100)) { const at = d.path.lastIndexOf("/"); batch.set(sqlDb.collection(d.path.slice(0, at)).doc(d.path.slice(at + 1)), d.data); }
        await batch.commit();
      }
      await sqlDb.collection("system").doc("migration").set({ doneAt: Date.now(), copied: out.length });
      revalidateTag(STAYS_TAG, "max"); revalidateTag(EVENTS_TAG, "max");
      return NextResponse.json({ ok: true, copied: out.length });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    console.error("admin db", e);
    return NextResponse.json({ error: (e as Error).message.replace(/password[^\s]*/gi, "password") }, { status: 500 });
  }
}
