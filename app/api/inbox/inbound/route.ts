import { NextResponse } from "next/server";
import { inboundKeyOk as keyOk } from "@/lib/inbox/inboundKey";
import { handleInbound } from "@/lib/inbox/server";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Brevo inbound parsing posts forwarded hotel mail here: /api/inbox/inbound?key=INBOUND_SECRET */
export async function POST(req: Request) {
  if (!keyOk(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { items?: unknown[] };
  const out: string[] = [];
  for (const it of (body.items || []).slice(0, 20)) {
    try { out.push(await handleInbound(it as never)); }
    catch (e) { console.error("inbound", (e as Error).message); out.push("error"); }
  }
  // Always 200 so Brevo doesn't retry mail we chose to drop.
  return NextResponse.json({ ok: true, out });
}
