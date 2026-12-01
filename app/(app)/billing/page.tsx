"use client";
import { PageHeader } from "@/components/PageHeader";
import { BillingPanel } from "@/components/BillingPanel";

export default function BillingPage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <PageHeader kicker="Account" title="Plan & billing" status="Your plan and invoices." />
      <section className="card" style={{ padding: 24 }}>
        <BillingPanel />
      </section>
    </div>
  );
}
