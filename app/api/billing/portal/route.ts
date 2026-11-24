import { NextResponse } from "next/server";
import { BillingError, billingFor, dodo, verifyFirebaseUser } from "@/lib/billing";
import { siteUrl } from "@/lib/blogCms";

/** A short-lived link to Dodo's customer portal: invoices, card, cancel. */
export async function POST(req: Request) {
  try {
    const { idToken } = (await req.json().catch(() => ({}))) as { idToken?: string };
    const user = await verifyFirebaseUser(idToken);
    const b = await billingFor(user);
    if (!b.customerId) throw new BillingError("You don't have a subscription yet.");
    const s = await dodo().customers.customerPortal.create(b.customerId, { return_url: `${siteUrl}/settings#billing` });
    return NextResponse.json({ url: s.link });
  } catch (e) {
    const err = e instanceof BillingError ? e : new BillingError("Couldn't open billing right now.", 500);
    if (!(e instanceof BillingError)) console.error("portal", e);
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
