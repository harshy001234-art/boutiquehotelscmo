"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./auth";

export type ClientBilling = {
  enabled: boolean;
  plan: "trial" | "essential" | "pro" | "expired";
  trialEndsAt?: string;
  /** Every feature during the trial (hotels that joined from the Stays pages). */
  full?: boolean;
  trialDays?: number;
  hasBillingAccount?: boolean;
  subscription?: { status: string; renewsAt?: string; cancelAtPeriodEnd?: boolean };
};
export const PLAN_INFO = {
  trial: { name: "Free pilot", guests: 200, price: "$0" },
  essential: { name: "Essential", guests: 1000, price: "$39" },
  pro: { name: "Pro", guests: 10000, price: "$89" },
} as const;

/** The signed-in hotel's plan, from the server (which asks Dodo Payments). */
export function useBilling() {
  const { user, getToken, demo } = useAuth();
  const [billing, setBilling] = useState<ClientBilling | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const refresh = useCallback(async () => {
    if (!user || demo) {
      // Local demo only: a saved preview lets the billing screens be checked without accounts.
      let preview: ClientBilling | null = null;
      if (demo) try { preview = JSON.parse(localStorage.getItem("bhcmo-billing-preview") || "null"); } catch {}
      setBilling(preview || { enabled: false, plan: "pro" });
      return null;
    }
    try {
      const r = await fetch("/api/billing/status", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken: await getToken() }) });
      const d = (await r.json()) as ClientBilling & { error?: string };
      if (r.ok) { setBilling(d); setLoadFailed(false); return d; }
    } catch {}
    setLoadFailed(true);
    return null;
  }, [user, demo, getToken]);
  useEffect(() => { refresh(); }, [refresh]);

  const go = async (path: string, body: object) => {
    const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken: await getToken(), ...body }) });
    const d = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
    if (d.url) { window.location.href = d.url; return ""; }
    return d.error || "Something went wrong. Please try again.";
  };
  return { billing, loadFailed, refresh, checkout: (plan: "essential" | "pro") => go("/api/billing/checkout", { plan }), portal: () => go("/api/billing/portal", {}) };
}

export function timeLeft(iso?: string) {
  if (!iso) return "";
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms)) return "";
  if (ms <= 0) return "ended";
  const h = Math.ceil(ms / 3_600_000);
  return h > 24 ? `${Math.ceil(h / 24)} days left` : `${h} hour${h === 1 ? "" : "s"} left`;
}

/** The plan whose features apply: a full trial works like Pro. */
export const effectivePlan = (b: ClientBilling | null): "trial" | "essential" | "pro" | "expired" => (!b?.enabled ? "pro" : b.plan === "trial" && b.full ? "pro" : b.plan);
