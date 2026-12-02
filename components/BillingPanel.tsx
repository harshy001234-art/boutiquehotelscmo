"use client";
import { Button } from "@/components/ui/Button";
import { useEffect, useRef, useState } from "react";
import { PLAN_INFO, timeLeft, useBilling, type ClientBilling } from "@/lib/useBilling";

const plans = [
  { id: "essential" as const, for: "For boutique hotels, inns and B&Bs getting organized direct", feat: ["Enquiry inbox and instant offers, for 1,000 guests", "Event Radar, with your hotel first on nearby event pages", "Repeat-guest emails and holiday campaigns"] },
  { id: "pro" as const, for: "One direct booking a month pays for it", feat: ["Everything in Essential, for 10,000 guests", "Instant replies and follow-ups", "Peak demand alerts and a monthly direct vs. OTA report"] },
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
  // On success the page leaves for checkout, so the spinner stays; on failure the button says why.
  const act = async (key: string, fn: () => Promise<string>) => { setBusy(key); setMsg(""); const e = await fn(); if (e) { setBusy(""); throw new Error(e); } await new Promise(() => undefined); };

  const fmt = (d?: string | null) => d ? new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric" }) : "";
  const sub = billing.subscription;
  const status = paid
    ? sub?.cancelAtPeriodEnd ? `Cancelled · active until ${fmt(sub.renewsAt)}` : sub?.status === "past_due" ? "Payment failed · please update your card" : sub?.renewsAt ? `Renews ${fmt(sub.renewsAt)}` : "Active"
    : billing.plan === "trial" ? `Ends in ${timeLeft(billing.trialEndsAt).replace(/ left$/, "")}` : "Your guests, designs and drafts are saved";
  const pill = paid ? (sub?.status === "past_due" ? ["Action needed", "#fbe9ec", "var(--oxblood)"] : ["Active", "var(--meadow)", "var(--forest)"]) : billing.plan === "trial" ? ["Trial", "rgba(205,250,206,.16)", "var(--meadow)"] : ["Ended", "#fbe9ec", "var(--oxblood)"];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ background: "var(--ink)", color: "#fff", borderRadius: 20, padding: "22px 24px", display: "flex", flexDirection: "column", gap: 16, position: "relative", overflow: "hidden" }}>
        <span aria-hidden style={{ position: "absolute", width: 320, height: 320, right: -120, top: -170, borderRadius: "50%", background: "radial-gradient(circle, rgba(169,235,169,.22), rgba(169,235,169,0) 65%)" }} />
        <span style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", position: "relative" }}>
          <span style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ fontSize: 12, letterSpacing: ".12em", textTransform: "uppercase", color: "#8fa6a4" }}>Current plan</span>
            <b style={{ fontSize: 26, fontWeight: 500, letterSpacing: "-0.02em" }}>{paid ? PLAN_INFO[billing.plan as "essential" | "pro"].name : billing.plan === "trial" ? "Free trial" : "Trial ended"}</b>
            <span style={{ fontSize: 14, color: "#b9cbc9" }}>{status}</span>
          </span>
          <span className="pill" style={{ background: pill[1], color: pill[2], fontSize: 12, fontWeight: 600 }}>{pill[0]}</span>
        </span>
        {billing.plan === "trial" && billing.trialEndsAt && (
          <span style={{ height: 6, borderRadius: 3, background: "rgba(255,255,255,.14)", overflow: "hidden", position: "relative" }}>
            <span style={{ display: "block", height: "100%", borderRadius: 3, background: "var(--meadow)", width: `${Math.min(100, Math.max(4, 100 - ((new Date(billing.trialEndsAt).getTime() - Date.now()) / (72 * 3600e3)) * 100))}%` }} />
          </span>
        )}
      </div>

      {paid ? (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Button size="sm" disabled={!!busy && busy !== "portal"} onClick={() => act("portal", portal)} loadingLabel="Opening…" errorText={(e) => `${(e as Error).message} Try again, or email us.`}>Manage billing</Button>
          <a href="/contact" className="btn btn-o btn-sm">Change plan</a>
        </div>
      ) : (
        <div className="grid-2" style={{ gap: 14 }}>
          {plans.map((p) => {
            const pro = p.id === "pro";
            return (
              <div key={p.id} style={{ border: pro ? "1.5px solid var(--teal)" : "1px solid #e6e3dc", borderRadius: 14, padding: 20, display: "flex", flexDirection: "column", gap: 10, background: "#fff", boxShadow: pro ? "0 18px 40px -28px rgba(0,61,61,.45)" : "none" }}>
                <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><b style={{ fontWeight: 600, fontSize: 15 }}>{PLAN_INFO[p.id].name}</b>{pro && <span className="pill" style={{ background: "var(--teal)", color: "#fff", fontSize: 11 }}>Recommended</span>}</span>
                <span><b style={{ fontWeight: 600, fontSize: 30, letterSpacing: "-0.02em" }}>{PLAN_INFO[p.id].price}</b><span className="muted" style={{ fontSize: 14 }}> / month</span></span>
                <span className="muted" style={{ fontSize: 14 }}>{p.for}</span>
                <span style={{ display: "flex", flexDirection: "column", gap: 8, margin: "4px 0 6px" }}>
                  {p.feat.map((f) => <span key={f} style={{ display: "flex", gap: 8, fontSize: 14, lineHeight: 1.35 }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--forest)" strokeWidth="2.4" aria-hidden style={{ flex: "none", marginTop: 1 }}><path d="M5 12l5 5 9-10" /></svg>{f}</span>)}
                </span>
                <Button size="sm" variant={pro ? "primary" : "outline"} style={{ marginTop: "auto" }} disabled={!!busy && busy !== p.id} disabledReason={busy && busy !== p.id ? "Opening the other plan's checkout…" : undefined} onClick={() => act(p.id, () => checkout(p.id))} loadingLabel="Opening checkout…" errorText={(e) => `${(e as Error).message} Try again in a moment.`}>{`Choose ${PLAN_INFO[p.id].name}`}</Button>
              </div>
            );
          })}
        </div>
      )}
      {msg && <p className="notice" role="status">{msg}</p>}
      <span className="muted" style={{ fontSize: 12 }}>Secure checkout by Dodo Payments, who also handle sales tax. Cancel anytime.</span>
    </div>
  );
}

/** Thin banner at the top of the app during the trial or after it ends. */
/** Only when the trial has ended: a plain line at the top. During the trial the plan chip says it quietly. */
export function BillingBanner({ billing }: { billing: ClientBilling | null }) {
  if (!billing?.enabled || billing.plan !== "expired") return null;
  return (
    <div className="trialbar ended" role="status">
      <span>Your free trial has ended. Your guests, designs and drafts are safe.</span>
      <a href="/billing">Choose a plan<span aria-hidden> →</span></a>
    </div>
  );
}

/** The account's plan, top right of every page: small, dark, one quiet accent. */
export function PlanChip({ billing }: { billing: ClientBilling | null }) {
  if (!billing?.enabled) return null;
  const left = billing.plan === "trial" ? timeLeft(billing.trialEndsAt) : "";
  const name = billing.plan === "pro" ? "Pro" : billing.plan === "essential" ? "Essential" : billing.plan === "trial" ? (billing.full ? "Free trial · all features" : "Free trial") : "Trial ended";
  return (
    <a href="/billing" className={`plan-chip ${billing.plan}`} title={billing.plan === "pro" ? "Manage plan" : "See plans"}>
      <i aria-hidden />
      <b>{name}</b>
      {left && <span>{left}</span>}
      {billing.plan !== "pro" && <em>{billing.plan === "expired" ? "Choose a plan" : "Upgrade"}</em>}
    </a>
  );
}

/** Small plan label for the account button and menu. */
export function PlanBadge({ billing, big }: { billing: ClientBilling | null; big?: boolean }) {
  if (!billing?.enabled) return null;
  const paid = billing.plan === "essential" || billing.plan === "pro";
  const label = paid ? PLAN_INFO[billing.plan as "essential" | "pro"].name : billing.plan === "trial" ? (big ? `Free trial · ${timeLeft(billing.trialEndsAt)}` : `Trial · ${timeLeft(billing.trialEndsAt).replace(/ hours?/, "h").replace(/ days?/, "d").replace(/ minutes?/, "m")}`) : "Trial ended";
  const [bg, fg] = billing.plan === "pro" || billing.plan === "trial" ? ["#0b1f1f", "#e6d3a8"] : billing.plan === "essential" ? ["#e8ece9", "#0b1f1f"] : ["#f6e9ea", "#5b1a2b"];
  return <span className="pill" style={{ background: bg, color: fg, fontSize: big ? 12 : 11, padding: big ? "3px 9px" : "2px 8px", fontWeight: 600, letterSpacing: ".02em" }}>{label}</span>;
}
