"use client";
import { BillingPanel } from "@/components/BillingPanel";

export default function BillingPage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 760 }}>
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h1 style={{ fontSize: "clamp(36px,4.2vw,48px)", lineHeight: 1 }}>Plan &amp; billing</h1>
      </section>
      <section className="card" style={{ padding: 24 }}>
        <BillingPanel />
      </section>
    </div>
  );
}
