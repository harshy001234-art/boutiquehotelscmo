import { NextResponse } from "next/server";
import { billingEnabled, dodo, forgetBilling } from "@/lib/billing";

/** Dodo webhook: verified on the raw body, then the cached plan for that customer is cleared. */
export async function POST(req: Request) {
  if (!billingEnabled() || !process.env.DODO_PAYMENTS_WEBHOOK_KEY) return NextResponse.json({ error: "Billing is not configured" }, { status: 503 });
  const raw = await req.text();
  let event;
  try {
    event = dodo().webhooks.unwrap(raw, {
      headers: {
        "webhook-id": req.headers.get("webhook-id") ?? "",
        "webhook-signature": req.headers.get("webhook-signature") ?? "",
        "webhook-timestamp": req.headers.get("webhook-timestamp") ?? "",
      },
    });
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }
  const data = (event as { data?: { customer?: { email?: string } } }).data;
  forgetBilling(data?.customer?.email);
  console.log(`dodo webhook ${event.type}`);
  return NextResponse.json({ received: true });
}
