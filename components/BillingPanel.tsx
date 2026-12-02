"use client";
import { Button } from "@/components/ui/Button";
import { useEffect, useRef, useState } from "react";
import { PLAN_INFO, timeLeft, useBilling, type ClientBilling } from "@/lib/useBilling";

const plans = [
  { id: "essential" as const, for: "For boutique hotels, inns and B&Bs getting organized direct.", guests: "Up to 1,000 guests", feat: ["Enquiry inbox, replies in your voice", "Instant online offers", "Free hotel page", "Event Radar: a page for every event near you", "Repeat-guest emails and holiday campaigns"] },
  { id: "pro" as const, for: "One direct booking a month pays for it.", guests: "Up to 10,000 guests", feat: ["Everything in Essential", "Instant replies and automatic follow-ups", "Offers with a direct checkout flow", "Peak demand alerts in a morning briefing", "Top spot on the event pages near you", "Monthly direct vs. OTA report"] },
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

  const total = billing.trialDays || 30;
  const left = billing.trialEndsAt ? Math.max(0, Math.ceil((new Date(billing.trialEndsAt).getTime() - Date.now()) / 864e5)) : 0;
  const usedPct = Math.min(100, Math.max(3, ((total - left) / total) * 100));
  const name = paid ? PLAN_INFO[billing.plan as "essential" | "pro"].name : billing.plan === "trial" ? "Free pilot" : "Pilot ended";
  const check = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5 9-10" /></svg>;

  return (
    <div className="bl">
      <section className="bl-hero">
        <span className="bl-glow" aria-hidden />
        <div className="bl-hero-main">
          <span className="bl-kick">Current plan</span>
          <span className="bl-name">{name}<em style={{ background: pill[1], color: pill[2] }}>{pill[0]}</em></span>
          <span className="bl-status">{status}</span>
        </div>
        {billing.plan === "trial" && billing.trialEndsAt && (
          <div className="bl-days">
            <span className="bl-big">{left}<small> day{left === 1 ? "" : "s"} left</small></span>
            <span className="bl-bar" aria-hidden><i style={{ width: `${usedPct}%` }} /></span>
            <span className="bl-sub">Every feature until {fmt(billing.trialEndsAt)}. No card on file.</span>
          </div>
        )}
        {paid && (
          <div className="bl-acts">
            <Button size="sm" disabled={!!busy && busy !== "portal"} onClick={() => act("portal", portal)} loadingLabel="Opening…" errorText={(e) => `${(e as Error).message} Try again, or email us.`}>Manage billing</Button>
            <a href="/contact?topic=account" className="bl-ghost">Change plan</a>
          </div>
        )}
      </section>

      {!paid && (
        <>
          <div className="bl-h"><h2>{billing.plan === "trial" ? "Keep going after your pilot" : "Choose a plan"}</h2><span>Pick by the size of your guest list. Change or cancel anytime.</span></div>
          <div className="bl-plans">
            {plans.map((p) => {
              const pro = p.id === "pro";
              return (
                <div key={p.id} className={pro ? "bl-plan pro" : "bl-plan"}>
                  <span className="bl-ptop"><b>{PLAN_INFO[p.id].name}</b>{pro && <span className="bl-tag">Most chosen</span>}</span>
                  <span className="bl-price"><b>{PLAN_INFO[p.id].price}</b><span> / month</span></span>
                  <span className="bl-for">{p.for}</span>
                  <span className="bl-guests">{p.guests}</span>
                  <ul>{p.feat.map((f) => <li key={f}>{check}{f}</li>)}</ul>
                  <Button block variant={pro ? "primary" : "outline"} className="bl-btn" disabled={!!busy && busy !== p.id} disabledReason={busy && busy !== p.id ? "Opening the other plan's checkout…" : undefined} onClick={() => act(p.id, () => checkout(p.id))} loadingLabel="Opening checkout…" errorText={(e) => `${(e as Error).message} Try again.`}>Choose {PLAN_INFO[p.id].name}</Button>
                </div>
              );
            })}
          </div>
        </>
      )}
      {msg && <p className="notice" role="status">{msg}</p>}
      <ul className="bl-trust">
        {["Secure checkout by Dodo Payments", "Sales tax handled for you", "Cancel anytime, no fees", "Your guests and drafts stay saved"].map((t) => <li key={t}>{check}{t}</li>)}
      </ul>
    </div>
  );
}

/** Thin banner at the top of the app during the trial or after it ends. */
/** Only when the trial has ended: a plain line at the top. During the trial the plan chip says it quietly. */
export function BillingBanner({ billing }: { billing: ClientBilling | null }) {
  if (!billing?.enabled || billing.plan !== "expired") return null;
  return (
    <div className="trialbar ended" role="status">
      <span>Your free pilot has ended. Your guests, designs and drafts are safe.</span>
      <a href="/billing">Choose a plan<span aria-hidden> →</span></a>
    </div>
  );
}

/** The account's plan, top right of every page: small, dark, one quiet accent. */
export function PlanChip({ billing }: { billing: ClientBilling | null }) {
  if (!billing?.enabled) return null;
  const left = billing.plan === "trial" ? timeLeft(billing.trialEndsAt) : "";
  const name = billing.plan === "pro" ? "Pro" : billing.plan === "essential" ? "Essential" : billing.plan === "trial" ? "Free pilot · every feature" : "Pilot ended";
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
  const label = paid ? PLAN_INFO[billing.plan as "essential" | "pro"].name : billing.plan === "trial" ? (big ? `Free pilot · ${timeLeft(billing.trialEndsAt)}` : `Pilot · ${timeLeft(billing.trialEndsAt).replace(/ hours?/, "h").replace(/ days?/, "d").replace(/ minutes?/, "m")}`) : "Pilot ended";
  const [bg, fg] = billing.plan === "pro" || billing.plan === "trial" ? ["#0b1f1f", "#e6d3a8"] : billing.plan === "essential" ? ["#e8ece9", "#0b1f1f"] : ["#f6e9ea", "#5b1a2b"];
  return <span className="pill" style={{ background: bg, color: fg, fontSize: big ? 12 : 11, padding: big ? "3px 9px" : "2px 8px", fontWeight: 600, letterSpacing: ".02em" }}>{label}</span>;
}
