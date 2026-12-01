import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { publicProposal } from "@/lib/proposalServer";
import { money, proposalTotal } from "@/lib/proposal";
import { ProposalDoc, tidyName } from "@/components/proposal/ProposalDoc";
import { Respond, PrintButton } from "./Respond";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your proposal", robots: { index: false, follow: false } };

export default async function ProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await publicProposal(id);
  if (!p) notFound();
  const expired = !!p.validUntil && new Date(p.validUntil + "T23:59:59").getTime() < Date.now();
  return (
    <main style={{ background: "#e8e3da", minHeight: "100vh", padding: "clamp(0px, 4vw, 48px) 0 clamp(0px, 4vw, 64px)" }}>
      <ProposalDoc p={p} expired={expired} footer={<PrintButton />}
        respond={<Respond id={p.id} status={p.status} expired={expired} hotel={tidyName(p.hotel.name)} respondedName={p.responseName} bookable={!!p.hotel.bookingUrl} booked={!!p.bookedAt} total={money(proposalTotal(p), p.currency)} />} />
    </main>
  );
}
