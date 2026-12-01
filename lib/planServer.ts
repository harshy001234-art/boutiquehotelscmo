/** Plan checks on the server: which plan a hotel is on, and trial quotas kept in hotels/{uid}/meta/usage. */
import { adminAuth, adminDb } from "./firebaseAdmin";
import { billingEnabled, billingFor } from "./billing";
import { accessFor, type PlanKey, type QuotaKey } from "./plan";

export class PlanError extends Error { constructor(msg: string, public status = 402) { super(msg); } }

export async function planOf(uid: string): Promise<PlanKey> {
  if (!billingEnabled()) return "pro";
  const auth = adminAuth();
  if (!auth) return "pro";
  const u = await auth.getUser(uid);
  const b = await billingFor({ email: (u.email || "").toLowerCase(), createdAt: new Date(u.metadata.creationTime).getTime(), uid });
  // The Stays offer: every feature during the trial.
  return !b.enabled ? "pro" : b.plan === "trial" && b.full ? "pro" : (b.plan as PlanKey);
}

/** Use one unit of a limited allowance. Returns false when it's used up (nothing is consumed then). */
export async function takeQuota(uid: string, plan: PlanKey, key: QuotaKey, n = 1) {
  const limit = accessFor(plan)[key];
  if (limit === Number.POSITIVE_INFINITY) return true;
  if (limit <= 0) return false;
  const db = adminDb();
  if (!db) return true;
  const ref = db.collection("hotels").doc(uid).collection("meta").doc("usage");
  return db.runTransaction(async (tx) => {
    const used = Number(((await tx.get(ref)).data() || {})[key] || 0);
    if (used + n > limit) return false;
    tx.set(ref, { [key]: used + n, updatedAt: Date.now() }, { merge: true });
    return true;
  });
}

export const upgradeMsg = (plan: PlanKey, what: string) =>
  plan === "expired" ? `Your free trial has ended. Choose a plan on the Billing page to keep using ${what}.`
  : plan === "trial" ? `You've used the free trial's ${what}. Choose a plan on the Billing page to keep going.`
  : `${what[0].toUpperCase()}${what.slice(1)} ${what.endsWith("s") ? "are" : "is"} part of the Pro plan. Upgrade on the Billing page.`;
