/**
 * Plans and billing (server only). Payments run through Dodo Payments (Merchant of Record).
 * The hotel's plan is read from Dodo (customer by email → subscriptions) and cached briefly;
 * the Dodo webhook clears the cache so changes show up at once.
 *
 * Env: DODO_PAYMENTS_API_KEY, DODO_PAYMENTS_WEBHOOK_KEY, DODO_PAYMENTS_ENVIRONMENT (test_mode | live_mode),
 *      DODO_PRODUCT_ESSENTIAL, DODO_PRODUCT_PRO. Without an API key, billing is off and nothing is limited.
 */
import DodoPayments from "dodopayments";
import { firebaseConfig } from "./firebaseConfig";
import { adminDb } from "./firebaseAdmin";

export type PlanId = "trial" | "essential" | "pro";
export const PLAN_LIMITS: Record<PlanId, { guests: number; emailsPer12h: number | null; name: string; price: string }> = {
  trial: { guests: 200, emailsPer12h: null, name: "Free trial", price: "$0" },
  essential: { guests: 1000, emailsPer12h: null, name: "Essential", price: "$39" },
  pro: { guests: 10000, emailsPer12h: null, name: "Pro", price: "$89" },
};
export const TRIAL_DAYS = 30;

export type BillingStatus = {
  enabled: boolean;
  plan: PlanId | "expired";
  trialEndsAt?: string;
  /** A trial with every feature switched on (hotels that joined from the Stays pages). */
  full?: boolean;
  trialDays?: number;
  subscription?: { status: string; productId: string; renewsAt?: string; cancelAtPeriodEnd?: boolean };
};

const env = (k: string) => (process.env[k] || "").trim();
export const billingEnabled = () => !!env("DODO_PAYMENTS_API_KEY");
export const productFor = (plan: "essential" | "pro") => (plan === "essential" ? env("DODO_PRODUCT_ESSENTIAL") : env("DODO_PRODUCT_PRO"));

let client: DodoPayments | null = null;
export function dodo(): DodoPayments {
  if (!client) {
    client = new DodoPayments({
      bearerToken: env("DODO_PAYMENTS_API_KEY"),
      webhookKey: env("DODO_PAYMENTS_WEBHOOK_KEY") || undefined,
      // Never fall into live mode by accident: only the exact value switches it on.
      environment: env("DODO_PAYMENTS_ENVIRONMENT") === "live_mode" ? "live_mode" : "test_mode",
    });
  }
  return client;
}

export class BillingError extends Error { constructor(msg: string, public status = 400) { super(msg); } }

/** Firebase user from an ID token (uid, email, and when the account was created). */
/** `verified: false` lets a new account read its plan before confirming its email; paying still needs a confirmed email. */
export async function verifyFirebaseUser(idToken?: string, opts: { verified?: boolean } = {}) {
  if (!idToken) throw new BillingError("Please log in again.", 401);
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken }) });
  const d = (await r.json().catch(() => ({}))) as { users?: { localId: string; email?: string; emailVerified?: boolean; displayName?: string; createdAt?: string }[] };
  const u = d.users?.[0];
  if (!r.ok || !u?.localId) throw new BillingError("Your session has expired. Please log in again.", 401);
  if (u.emailVerified === false && opts.verified !== false) throw new BillingError("Please confirm your email address first. We sent you a 6-digit code.", 403);
  return { uid: u.localId, email: (u.email || "").toLowerCase(), name: u.displayName || "", createdAt: Number(u.createdAt || Date.now()) };
}

type Cached = { at: number; status: BillingStatus; customerId?: string };
const g = globalThis as unknown as { __bhcmoBilling?: Map<string, Cached>; __bhcmoTrialSends?: Map<string, number[]> };
const cache = (g.__bhcmoBilling ??= new Map());
export const forgetBilling = (email?: string) => { if (email) cache.delete(email.toLowerCase()); else cache.clear(); };

const LIVE = new Set(["active", "past_due"]);

/** The hotel's current plan. Paid subscription wins; otherwise the 30-day trial; otherwise expired. */
/** Hotels that joined from the Stays pages: a 30-day trial with every feature. Kept in offers/{uid}. */
export const STAYS_TRIAL_DAYS = 30;
export async function offerFor(uid?: string): Promise<{ trialDays: number; full: boolean } | null> {
  if (!uid) return null;
  try {
    const db = adminDb(); if (!db) return null;
    const o = (await db.collection("offers").doc(uid).get()).data() as { trialDays?: number; full?: boolean } | undefined;
    return o?.trialDays ? { trialDays: Math.min(Number(o.trialDays) || TRIAL_DAYS, 60), full: !!o.full } : null;
  } catch { return null; }
}
/** Give a brand-new account the Stays offer. Only within a day of signing up, and only once. */
export async function claimStaysOffer(user: { uid: string; createdAt: number }) {
  if (Date.now() - user.createdAt > 86_400_000) return false;
  const db = adminDb(); if (!db) return false;
  const ref = db.collection("offers").doc(user.uid);
  if ((await ref.get()).exists) return true;
  await ref.set({ trialDays: STAYS_TRIAL_DAYS, full: true, source: "stays", at: Date.now() });
  return true;
}

export async function billingFor(user: { email: string; createdAt: number; uid?: string }): Promise<BillingStatus & { customerId?: string }> {
  const offer = await offerFor(user.uid);
  const days = offer?.trialDays || TRIAL_DAYS;
  const trialEnds = user.createdAt + days * 86_400_000;
  const trial: BillingStatus = { enabled: true, plan: Date.now() < trialEnds ? "trial" : "expired", trialEndsAt: new Date(trialEnds).toISOString(), trialDays: days, ...(offer?.full ? { full: true } : {}) };
  if (!billingEnabled()) return { enabled: false, plan: "pro" };
  if (!user.email) return trial;
  const hit = cache.get(user.email);
  if (hit && Date.now() - hit.at < 60_000) return { ...hit.status, customerId: hit.customerId };

  const c = dodo();
  const customers = await c.customers.list({ email: user.email, page_size: 10 });
  let best: { status: string; product_id: string; next_billing_date?: string; cancel_at_next_billing_date?: boolean; customerId: string } | null = null;
  let customerId: string | undefined;
  for (const cu of customers.items) {
    customerId ??= cu.customer_id;
    const subs = await c.subscriptions.list({ customer_id: cu.customer_id, page_size: 50 });
    for (const s of subs.items) {
      const stillPaid = LIVE.has(s.status) || (s.status === "cancelled" && s.next_billing_date && new Date(s.next_billing_date).getTime() > Date.now() && s.cancel_at_next_billing_date);
      if (!stillPaid) continue;
      const rank = s.product_id === productFor("pro") ? 2 : s.product_id === productFor("essential") ? 1 : 0;
      const bestRank = best ? (best.product_id === productFor("pro") ? 2 : 1) : -1;
      if (rank > bestRank) best = { ...s, customerId: cu.customer_id };
    }
  }
  const status: BillingStatus = best
    ? { enabled: true, plan: best.product_id === productFor("pro") ? "pro" : "essential", trialEndsAt: trial.trialEndsAt, subscription: { status: best.status, productId: best.product_id, renewsAt: best.next_billing_date, cancelAtPeriodEnd: !!best.cancel_at_next_billing_date } }
    : trial;
  cache.set(user.email, { at: Date.now(), status, customerId: best?.customerId ?? customerId });
  return { ...status, customerId: best?.customerId ?? customerId };
}

/** Throws if this send is not allowed on the hotel's plan; records trial sends. */
export function checkSendAllowed(uid: string, b: BillingStatus, recipients: number, kind: "send" | "test") {
  if (!b.enabled) return;
  if (b.plan === "expired") throw new BillingError("Your free trial has ended. Choose a plan on the Billing page to keep sending.", 402);
  const lim = PLAN_LIMITS[b.plan === "trial" && b.full ? "pro" : b.plan];
  if (kind === "send" && recipients > lim.guests) {
    throw new BillingError(`Your ${lim.name} plan sends to up to ${lim.guests.toLocaleString("en-US")} guests. Pick a smaller group or upgrade on the Billing page.`, 402);
  }
  if (lim.emailsPer12h) {
    const sends = (g.__bhcmoTrialSends ??= new Map());
    const now = Date.now(), win = 12 * 3_600_000;
    const recent = (sends.get(uid) || []).filter((t: number) => now - t < win);
    if (recent.length + recipients > lim.emailsPer12h) {
      const left = Math.max(0, lim.emailsPer12h - recent.length);
      const resetIn = recent.length ? Math.ceil((win - (now - recent[0])) / 3_600_000) : 12;
      throw new BillingError(`The free trial sends up to ${lim.emailsPer12h} emails every 12 hours. You have ${left} left; the limit resets in about ${resetIn} hour${resetIn === 1 ? "" : "s"}. Upgrade to send more.`, 429);
    }
    sends.set(uid, [...recent, ...Array(recipients).fill(now)]);
  }
}
