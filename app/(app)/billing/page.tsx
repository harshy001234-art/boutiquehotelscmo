"use client";
import { PageHeader } from "@/components/PageHeader";
import { BillingPanel } from "@/components/BillingPanel";

export default function BillingPage() {
  return (
    <div className="bl-page">
      <PageHeader kicker="Account" title="Plan & billing" status="See your current plan, compare options, or manage your subscription." />
      <BillingPanel />
    </div>
  );
}
