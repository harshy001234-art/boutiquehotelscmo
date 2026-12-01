import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The browser's only way to the database. Every call needs a signed-in hotel, and every path must sit
 * under that hotel's own hotels/{uid} tree. Writes are limited to the parts the app edits in the browser;
 * plans, usage, stats, inbox settings and credentials are written by the server only.
 */
const SEG = /^[^/\s][^/]{0,699}$/;
const WRITE_COLLECTIONS = new Set(["guests", "reviews", "leads", "stays", "campaigns", "photos"]);
const WRITE_DOCS = new Set(["private/brevo", "meta/journey", "meta/google", "meta/ui"]);
const ROOT_FIELDS = new Set(["profile", "updatedAt"]);

function parse(path: unknown, uid: string) {
  const p = String(path || "").split("/");
  if (p.length < 2 || p[0] !== "hotels" || p[1] !== uid || !p.every((s) => SEG.test(s) && s !== "." && s !== "..")) return null;
  return p;
}
const canRead = (p: string[]) => !(p[2] === "private" && p[3] && p[3] !== "brevo");
function canWrite(p: string[], data: unknown, del: boolean) {
  if (p.length === 2) return !del && !!data && typeof data === "object" && Object.keys(data).every((k) => ROOT_FIELDS.has(k));
  if (p.length === 4 && WRITE_COLLECTIONS.has(p[2])) return true;
  if (p.length === 4 && WRITE_DOCS.has(`${p[2]}/${p[3]}`)) return true;
  return false;
}

type Write = { path: string; data?: Record<string, unknown>; merge?: boolean; del?: boolean };

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { idToken?: string; op?: string; path?: string; writes?: Write[] };
  const auth = adminAuth(), db = adminDb();
  if (!auth || !db) return NextResponse.json({ error: "Not available." }, { status: 503 });
  const who = b.idToken ? await auth.verifyIdToken(b.idToken).catch(() => null) : null;
  if (!who) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  const uid = who.uid;

  try {
    if (b.op === "get" || b.op === "list") {
      const p = parse(b.path, uid);
      if (!p || !canRead(p)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
      if (b.op === "get") {
        if (p.length % 2) return NextResponse.json({ error: "Not a document." }, { status: 400 });
        const s = await db.doc(p.join("/")).get();
        return NextResponse.json({ exists: s.exists, data: s.exists ? s.data() : null });
      }
      if (!(p.length % 2)) return NextResponse.json({ error: "Not a collection." }, { status: 400 });
      const snap = await db.collection(p.join("/")).get();
      return NextResponse.json({ docs: snap.docs.map((d) => ({ id: d.id, data: d.data() })) });
    }
    if (b.op === "write") {
      const writes = Array.isArray(b.writes) ? b.writes.slice(0, 500) : [];
      const batch = db.batch();
      for (const w of writes) {
        const p = parse(w.path, uid);
        if (!p || p.length % 2 || !canWrite(p, w.data, !!w.del)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
        if (w.data && JSON.stringify(w.data).length > 1_000_000) return NextResponse.json({ error: "That item is too large to save." }, { status: 413 });
        const ref = db.doc(p.join("/"));
        if (w.del) batch.delete(ref); else batch.set(ref, w.data || {}, { merge: p.length === 2 || !!w.merge });
      }
      await batch.commit();
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Unknown request." }, { status: 400 });
  } catch (e) {
    console.error("data", (e as Error).message);
    return NextResponse.json({ error: "Couldn't reach the database. Please try again." }, { status: 500 });
  }
}
