import { NextResponse } from "next/server";
import { BillingError, claimStaysOffer, forgetBilling, verifyFirebaseUser } from "@/lib/billing";

/** A hotel that came from the Stays pages claims its 30-day, all-features trial right after signing up. */
export async function POST(req: Request) {
  try {
    const { idToken } = (await req.json().catch(() => ({}))) as { idToken?: string };
    const user = await verifyFirebaseUser(idToken, { verified: false });
    const ok = await claimStaysOffer(user);
    forgetBilling(user.email);
    return NextResponse.json({ ok });
  } catch (e) {
    const err = e instanceof BillingError ? e : new BillingError("Couldn't apply the offer.", 500);
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
