import { NextResponse } from "next/server";
import { inboundKeyOk as keyOk } from "@/lib/inbox/inboundKey";
import { inboundDomain } from "@/lib/inbox/server";
import { siteUrl } from "@/lib/blogCms";

export const runtime = "nodejs";

/** One-time: open /api/inbox/inbound/setup?key=INBOUND_SECRET to register the inbound webhook with Brevo. */
export async function GET(req: Request) {
  if (!keyOk(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "BREVO_API_KEY missing" }, { status: 500 });
  const h = { "api-key": apiKey, "content-type": "application/json", accept: "application/json" };
  const list = (await (await fetch("https://api.brevo.com/v3/webhooks?type=inbound", { headers: h })).json().catch(() => ({}))) as { webhooks?: { id: number; url: string; domain?: string }[] };
  const url = `${siteUrl}/api/inbox/inbound?key=${process.env.INBOUND_SECRET}`;
  const have = (list.webhooks || []).find((w) => w.url === url);
  if (have) return NextResponse.json({ ok: true, already: true, id: have.id, domain: inboundDomain() });
  const r = await fetch("https://api.brevo.com/v3/webhooks", { method: "POST", headers: h,
    body: JSON.stringify({ type: "inbound", events: ["inboundEmailProcessed"], url, domain: inboundDomain(), description: "Hotel inbox forwarding" }) });
  const j = await r.json().catch(() => ({}));
  return NextResponse.json({ ok: r.ok, status: r.status, result: j, domain: inboundDomain() }, { status: r.ok ? 200 : 502 });
}
