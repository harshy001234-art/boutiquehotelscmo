import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { scrapeHotelSite } from "@/lib/autoPage";
import { previewSources } from "@/lib/eventsServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Owner diagnostics, nothing is saved:
 *   /api/cron/test?key=CRON_SECRET&site=somehotel.com     → what the page builder reads from a website
 *   /api/cron/test?key=CRON_SECRET&lat=40.75&lng=-73.99   → what each event source finds near a point
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const secret = (process.env.CRON_SECRET || "").trim(), given = q.get("key") || "";
  if (!(secret.length >= 16 && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret)))) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const out: Record<string, unknown> = { keys: { seatgeek: !!process.env.SEATGEEK_CLIENT_ID, ticketmaster: !!process.env.TICKETMASTER_API_KEY } };
  const site = q.get("site");
  if (site) {
    try { const s = await scrapeHotelSite(/^https?:\/\//.test(site) ? site : `https://${site}`, q.get("town") || ""); out.site = { ...s, text: `${s.text.length} chars`, description: s.description.slice(0, 600), images: s.images.slice(0, 10), imageCount: s.images.length }; }
    catch (e) { out.site = { error: (e as Error).message }; }
  }
  const lat = Number(q.get("lat")), lng = Number(q.get("lng"));
  if (lat && lng) out.events = await previewSources(lat, lng);
  return NextResponse.json(out, { headers: { "cache-control": "no-store" } });
}
