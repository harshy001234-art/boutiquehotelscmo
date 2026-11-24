"use client";
import { BillingPanel } from "@/components/BillingPanel";

export default function BillingPage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 760 }}>
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <span className="label">Billing</span>
        <h1 style={{ fontSize: "clamp(40px,4.6vw,56px)", lineHeight: 1 }}>Plan &amp; billing</h1>
        <span className="muted">Your plan, its limits and your payments. Invoices, your card and cancelling are under Manage billing.</span>
      </section>
      <section className="card" style={{ padding: 24 }}>
        <BillingPanel />
      </section>
    </div>
  );
}
