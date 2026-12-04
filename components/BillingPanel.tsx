"use client";
import { Button } from "@/components/ui/Button";
import { useEffect, useRef, useState } from "react";
import { PLAN_INFO, timeLeft, useBilling, type ClientBilling } from "@/lib/useBilling";

const plans = [
  { id: "essential" as const, description: "Manage enquiries, send offers and bring past guests back.", features: ["Enquiry inbox with replies in your voice", "Instant online offers", "Free hotel page", "Event Radar and nearby event pages", "Repeat-guest emails and holiday campaigns"] },
  { id: "pro" as const, description: "Automate follow-ups and see which channels bring in bookings.", features: ["Everything in Essential", "Instant replies and automatic follow-ups", "Offers with a direct checkout flow", "Peak demand alerts in a morning briefing", "Top spot on the event pages near you", "Monthly direct vs. OTA report"] },
];

const arrow = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14m-6-6 6 6-6 6" /></svg>;
const check = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 5 5 9-10" /></svg>;
const dateLabel = (date?: string) => date && Number.isFinite(Date.parse(date))
  ? new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" }).format(new Date(date))
  : "";

/** Hotel profile → Billing: current plan, choose a plan, manage the subscription. */
export function BillingPanel() {
  const { billing, loadFailed, refresh, checkout, portal } = useBilling();
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  // Back from checkout: the plan arrives from Dodo a few seconds later, so check a few times.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(location.search);
    if (!q.has("billing")) return;
    const clean = () => history.replaceState(null, "", location.pathname);
    if (["failed", "cancelled", "expired"].includes(q.get("status") || "")) {
      setMsg("Checkout was interrupted. Check your plan before trying again.");
      clean();
      return;
    }
    setMsg("Thank you! Confirming your payment…");
    let n = 0;
    const t = setInterval(async () => {
      const d = await refresh();
      if ((d && (d.plan === "essential" || d.plan === "pro")) || ++n > 10) {
        clearInterval(t);
        setMsg(d && (d.plan === "essential" || d.plan === "pro") ? `Your ${PLAN_INFO[d.plan].name} plan is active.` : "We couldn’t confirm the plan update yet. Refresh your billing page in a moment.");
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
    checkout(want).then((e) => {
      if (e) { setMsg(e); setBusy(""); }
    }).catch(() => { setMsg("Checkout didn’t open. Try again below."); setBusy(""); });
  }, [billing, checkout]);

  if (!billing) return <div className="bl-empty" role="status">
    <p>{loadFailed ? "We couldn’t load your plan." : "Loading your plan…"}</p>
    {loadFailed && <Button size="sm" variant="outline" onClick={async () => { await refresh(); }} loadingLabel="Checking…">Try again</Button>}
  </div>;
  if (!billing.enabled) return <div className="bl-empty"><p>Billing is currently unavailable. You can still use your studio.</p></div>;

  const paid = billing.plan === "essential" || billing.plan === "pro";
  // On success the page leaves for checkout, so the spinner stays; on failure the button says why.
  const act = async (key: string, fn: () => Promise<string>) => {
    setBusy(key);
    setMsg("");
    try {
      const error = await fn();
      if (error) throw new Error(error);
    } catch (error) {
      setBusy("");
      throw error;
    }
    await new Promise(() => undefined);
  };

  const sub = billing.subscription;
  const renews = dateLabel(sub?.renewsAt);
  const end = dateLabel(billing.trialEndsAt);
  const trial = billing.plan === "trial";
  const status = paid
    ? sub?.status === "past_due" ? "Update your payment method in the billing portal."
      : sub?.cancelAtPeriodEnd ? renews ? `Your access continues through ${renews}.` : "Your subscription is set to end."
      : renews ? `Next renewal on ${renews}.` : "Your subscription is active."
    : trial ? (billing.full ? "All features are available during your pilot." : "You’re on the free pilot.") : "Your guests, designs and drafts are saved.";
  const pill = paid ? sub?.status === "past_due" ? "Action needed" : sub?.cancelAtPeriodEnd ? "Ends this period" : "Active" : trial ? "Trial" : "Ended";

  const total = Math.max(1, billing.trialDays || 30);
  const remaining = end ? Math.min(total, Math.max(0, (Date.parse(billing.trialEndsAt!) - Date.now()) / 864e5)) : 0;
  const left = timeLeft(billing.trialEndsAt);
  const name = paid ? PLAN_INFO[billing.plan as "essential" | "pro"].name : trial ? "Free pilot" : "Pilot ended";

  return (
    <div className="bl">
      <section className="bl-hero" aria-labelledby="billing-current">
        <div className="bl-hero-main">
          <span className="bl-kick">Current plan</span>
          <div className="bl-name"><h2 id="billing-current">{name}</h2><span className="bl-state">{pill}</span></div>
          <p className="bl-status">{status}</p>
        </div>
        {trial && end && (
          <div className="bl-days">
            <div className="bl-clock"><strong>{left === "ended" ? "Pilot ending" : left}</strong><span>Ends {end}</span></div>
            <progress className="bl-bar" value={remaining} max={total} aria-label="Time remaining in your pilot" aria-valuetext={left} />
          </div>
        )}
        {paid && (
          <div className="bl-acts">
            <Button variant="meadow" disabled={!!busy && busy !== "portal"} onClick={() => act("portal", portal)} loadingLabel="Opening…" errorText={(e) => (e as Error).message}>Manage billing</Button>
            <a href="/contact?topic=account" className="bl-ghost">Change plan</a>
          </div>
        )}
      </section>

      {msg && <p className="notice" role="status">{msg}</p>}
      {!paid && (
        <section className="bl-options" aria-labelledby="billing-options">
          <div className="bl-h"><h2 id="billing-options">{trial ? "Plans after your pilot" : "Choose a plan"}</h2><p>Compare guest limits and the tools you’ll use day to day.</p></div>
          <div className="bl-plans">
            {plans.map((p) => {
              const pro = p.id === "pro";
              return (
                <article key={p.id} className={pro ? "bl-plan pro" : "bl-plan"}>
                  <h3>{PLAN_INFO[p.id].name}</h3>
                  <div className="bl-price"><strong>{PLAN_INFO[p.id].price}</strong><span> / month</span></div>
                  <p className="bl-for">{p.description}</p>
                  <span className="bl-guests">Up to {PLAN_INFO[p.id].guests.toLocaleString()} guests</span>
                  <ul>{p.features.map((f) => <li key={f}>{check}<span>{f}</span></li>)}</ul>
                  <div className="bl-btn"><Button block variant={pro ? "primary" : "outline"} icon={arrow} disabled={!!busy} onClick={() => act(p.id, () => checkout(p.id))} loadingLabel="Opening checkout…" errorText={(e) => (e as Error).message}>Choose {PLAN_INFO[p.id].name}</Button></div>
                </article>
              );
            })}
          </div>
        </section>
      )}
      <div className="bl-trust">
        <span>Payments and invoices are handled by Dodo Payments.</span>
        <a href="/contact?topic=account">Get billing help {arrow}</a>
      </div>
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
  const name = billing.plan === "expired" ? "Pilot ended" : PLAN_INFO[billing.plan].name;
  return (
    <a href="/billing" className={`plan-chip ${billing.plan}`}>
      <i aria-hidden />
      <b>{name}</b>
      {left && <span>{left}</span>}
      <em>{billing.plan === "expired" ? "See plans" : billing.plan === "pro" ? "Manage" : "Upgrade"} {arrow}</em>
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
