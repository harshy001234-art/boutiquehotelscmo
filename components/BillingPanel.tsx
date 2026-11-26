"use client";
import { useEffect, useRef, useState } from "react";
import { PLAN_INFO, timeLeft, useBilling, type ClientBilling } from "@/lib/useBilling";

const plans = [
  { id: "essential" as const, for: "For inns and B&Bs getting organized", feat: ["Email campaigns to 1,000 guests", "Inbox recovery: every enquiry, replies from your address", "Review replies and results"] },
  { id: "pro" as const, for: "One direct booking a month pays for it", feat: ["Everything in Essential, for 10,000 guests", "Instant replies, follow-ups and proposals", "Automatic guest emails and monthly report"] },
];

/** Hotel profile → Billing: current plan, choose a plan, manage the subscription. */
export function BillingPanel() {
  const { billing, refresh, checkout, portal } = useBilling();
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  // Back from checkout: the plan arrives from Dodo a few seconds later, so check a few times.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(location.search);
    if (!q.has("billing")) return;
    const clean = () => history.replaceState(null, "", location.pathname);
    if (["failed", "cancelled", "expired"].includes(q.get("status") || "")) {
      setMsg("The payment didn't go through, so nothing was charged. Please try again, or use a different card.");
      clean();
      return;
    }
    setMsg("Thank you! Confirming your payment…");
    let n = 0;
    const t = setInterval(async () => {
      const d = await refresh();
      if ((d && (d.plan === "essential" || d.plan === "pro")) || ++n > 10) {
        clearInterval(t);
        setMsg(d && (d.plan === "essential" || d.plan === "pro") ? `You're on ${PLAN_INFO[d.plan].name}. Thank you!` : "Payment received. Your plan can take a minute to appear; refresh this page shortly.");
        clean();
      }
    }, 3000);
    return () => clearInterval(t);
  }, [refresh]);

  // Came from "Choose Essential/Pro" on the website: go straight to checkout (unless already on that plan).
  const started = useRef(false);
  useEffect(() => {
    if (!billing || started.current || typeof window === "undefined") return;
    const want = new URLSearchParams(location.search).get("start");
    if (want !== "essential" && want !== "pro") return;
    started.current = true;
    history.replaceState(null, "", location.pathname);
    if (!billing.enabled) return;
    if (billing.plan === want || billing.plan === "pro") { setMsg(`You're already on ${PLAN_INFO[billing.plan as "essential" | "pro"].name}.`); return; }
    if (billing.plan === "essential" && want === "pro") { setMsg("To move from Essential to Pro, use Change plan and we'll switch you over."); return; }
    setBusy(want); setMsg("Opening checkout…");
    checkout(want).then((e) => { if (e) { setMsg(e); setBusy(""); } });
  }, [billing, checkout]);

  if (!billing) return <p className="muted" style={{ fontSize: 14 }}>Loading your plan…</p>;
  if (!billing.enabled) return <p className="muted" style={{ fontSize: 14 }}>Billing isn&apos;t switched on yet. Every feature is open for now.</p>;

  const paid = billing.plan === "essential" || billing.plan === "pro";
  const act = async (key: string, fn: () => Promise<string>) => { setBusy(key); setMsg(""); const e = await fn(); if (e) { setMsg(e); setBusy(""); } };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ background: paid ? "var(--meadow)" : billing.plan === "expired" ? "#fbe9ec" : "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 14, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={{ fontSize: 17, fontWeight: 500 }}>
          {paid ? `${PLAN_INFO[billing.plan as "essential" | "pro"].name} plan` : billing.plan === "trial" ? `Free trial · ${timeLeft(billing.trialEndsAt)}` : "Your free trial has ended"}
        </span>
        <span style={{ fontSize: 13, color: "var(--slate)" }}>
          {paid
            ? billing.subscription?.cancelAtPeriodEnd
              ? `Cancelled. Your plan stays active until ${new Date(billing.subscription.renewsAt || "").toLocaleDateString("en-US", { month: "long", day: "numeric" })}.`
              : `Up to ${PLAN_INFO[billing.plan as "essential" | "pro"].guests.toLocaleString("en-US")} guests.${billing.subscription?.renewsAt ? ` Renews ${new Date(billing.subscription.renewsAt).toLocaleDateString("en-US", { month: "long", day: "numeric" })}.` : ""}${billing.subscription?.status === "past_due" ? " Your last payment didn't go through; please update your card." : ""}`
            : billing.plan === "trial"
              ? "Up to 200 guests, 100 emails every 12 hours, 5 enquiries, 3 replies and 1 proposal. Choose a plan any time to remove the limits."
              : "Choose a plan to keep sending. Your designs, drafts and guests are all saved."}
        </span>
      </div>

      {paid ? (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => act("portal", portal)}>{busy === "portal" ? "Opening…" : "Manage billing"}</button>
          <a href="/contact" className="btn btn-o btn-sm">Change plan</a>
        </div>
      ) : (
        <div className="grid-2" style={{ gap: 12 }}>
          {plans.map((p) => (
            <div key={p.id} style={{ border: p.id === "pro" ? "1.5px solid var(--ink)" : "1.5px solid #e4e0d6", borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 8, background: p.id === "pro" ? "var(--lav)" : "#fff" }}>
              <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><b style={{ fontWeight: 500, fontSize: 17 }}>{PLAN_INFO[p.id].name}</b><span><b style={{ fontWeight: 500, fontSize: 22 }}>{PLAN_INFO[p.id].price}</b><span className="muted" style={{ fontSize: 13 }}>/mo</span></span></span>
              <span className="muted" style={{ fontSize: 13 }}>{p.for}</span>
              {p.feat.map((f) => <span key={f} style={{ fontSize: 13 }}>✓ {f}</span>)}
              <button type="button" className={p.id === "pro" ? "btn btn-sm" : "btn btn-o btn-sm"} style={{ marginTop: 6 }} disabled={!!busy} onClick={() => act(p.id, () => checkout(p.id))}>{busy === p.id ? "Opening checkout…" : `Choose ${PLAN_INFO[p.id].name}`}</button>
            </div>
          ))}
        </div>
      )}
      {msg && <p className="notice" role="status">{msg}</p>}
      <span className="muted" style={{ fontSize: 12 }}>Payments are handled securely by Dodo Payments, our reseller, who also takes care of sales tax.</span>
    </div>
  );
}

/** Thin banner at the top of the app during the trial or after it ends. */
export function BillingBanner({ billing }: { billing: ClientBilling | null }) {
  if (!billing?.enabled || billing.plan === "essential" || billing.plan === "pro") return null;
  const ended = billing.plan === "expired";
  return (
    <div style={{ background: ended ? "#fbe9ec" : "var(--ink)", color: ended ? "var(--oxblood)" : "#d6e0de", fontSize: 13, textAlign: "center", padding: "8px 16px" }}>
      {ended ? "Your free trial has ended. Your data is safe. " : <>Free trial · <b style={{ color: "#fff", fontWeight: 500 }}>{timeLeft(billing.trialEndsAt)}</b> · </>}
      <a href="/billing" style={{ fontWeight: 600, color: ended ? "inherit" : "var(--meadow)" }}>{ended ? "Choose a plan →" : "See plans →"}</a>
    </div>
  );
}

/** Small plan label for the account button and menu. */
export function PlanBadge({ billing, big }: { billing: ClientBilling | null; big?: boolean }) {
  if (!billing?.enabled) return null;
  const paid = billing.plan === "essential" || billing.plan === "pro";
  const label = paid ? PLAN_INFO[billing.plan as "essential" | "pro"].name : billing.plan === "trial" ? (big ? `Free trial · ${timeLeft(billing.trialEndsAt)}` : "Trial") : "Trial ended";
  const [bg, fg] = billing.plan === "pro" ? ["var(--ink)", "var(--meadow)"] : billing.plan === "essential" ? ["var(--meadow)", "var(--forest)"] : billing.plan === "trial" ? ["transparent", "var(--slate)"] : ["#fbe9ec", "var(--oxblood)"];
  return <span className="pill" style={{ background: bg, color: fg, border: billing.plan === "trial" ? "1px solid var(--line)" : 0, fontSize: big ? 12 : 11, padding: big ? "3px 9px" : "2px 8px", fontWeight: 600, letterSpacing: ".02em" }}>{billing.plan === "pro" ? "✦ " : ""}{label}</span>;
}
