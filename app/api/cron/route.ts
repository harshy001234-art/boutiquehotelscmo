import { NextResponse, after } from "next/server";
import { timingSafeEqual } from "crypto";
import { runAll } from "@/lib/inbox/automation";
import { runEventRadar } from "@/lib/eventsServer";
import { siteUrl } from "@/lib/blogCms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Called every hour by an outside scheduler (e.g. cron-job.org):
 *   https://boutiquehotelscmo.com/api/cron?key=CRON_SECRET
 * Answers at once and does the work in the background, so the scheduler never times out.
 */
async function handle(req: Request) {
  const secret = (process.env.CRON_SECRET || "").trim();
  const given = new URL(req.url).searchParams.get("key") || req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  const ok = secret.length >= 16 && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  after(async () => { try { const r = await runAll(siteUrl); console.log("cron", JSON.stringify(r)); } catch (e) { console.error("cron", e); }
    try { const ev = await runEventRadar(new URL(req.url).searchParams.get("events") === "now"); console.log("events", JSON.stringify(ev)); } catch (e) { console.error("events", e); } });
  return NextResponse.json({ ok: true, started: new Date().toISOString() }, { status: 202 });
}
export const GET = handle;
export const POST = handle;
