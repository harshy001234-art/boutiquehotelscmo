import { NextResponse } from "next/server";
import { BillingError, billingFor, verifyFirebaseUser } from "@/lib/billing";

export async function POST(req: Request) {
  try {
    const { idToken } = (await req.json().catch(() => ({}))) as { idToken?: string };
    const user = await verifyFirebaseUser(idToken, { verified: false });
    const { customerId, ...status } = await billingFor(user);
    return NextResponse.json({ ...status, hasBillingAccount: !!customerId });
  } catch (e) {
    const err = e instanceof BillingError ? e : new BillingError("Couldn't load your plan right now.", 500);
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
