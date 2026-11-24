import { NextResponse } from "next/server";
import { BillingError, billingEnabled, dodo, productFor, verifyFirebaseUser } from "@/lib/billing";
import { siteUrl } from "@/lib/blogCms";

/** Starts a Dodo checkout for Essential or Pro. The plan is granted later from Dodo, never from this redirect. */
export async function POST(req: Request) {
  try {
    const { idToken, plan } = (await req.json().catch(() => ({}))) as { idToken?: string; plan?: string };
    if (!billingEnabled()) throw new BillingError("Payments aren't switched on yet.", 503);
    if (plan !== "essential" && plan !== "pro") throw new BillingError("Unknown plan.");
    const product = productFor(plan);
    if (!product) throw new BillingError("This plan isn't available yet.", 503);
    const user = await verifyFirebaseUser(idToken);
    if (!user.email) throw new BillingError("Your account needs an email address to subscribe.");
    const session = await dodo().checkoutSessions.create({
      product_cart: [{ product_id: product, quantity: 1 }],
      customer: { email: user.email, name: user.name || user.email.split("@")[0] },
      metadata: { app_user_id: user.uid, plan },
      return_url: `${siteUrl}/settings?billing=done#billing`,
    });
    return NextResponse.json({ url: session.checkout_url });
  } catch (e) {
    const err = e instanceof BillingError ? e : new BillingError("Couldn't start checkout. Please try again.", 500);
    if (!(e instanceof BillingError)) console.error("checkout", e);
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
