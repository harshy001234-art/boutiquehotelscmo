"use client";
import { PageHeader } from "@/components/PageHeader";
import { BillingPanel } from "@/components/BillingPanel";

export default function BillingPage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 760 }}>
      <PageHeader kicker="Account" title="Plan & billing" status="Your plan, what it includes and your invoices." />
      <section className="card" style={{ padding: 24 }}>
        <BillingPanel />
      </section>
    </div>
  );
}
