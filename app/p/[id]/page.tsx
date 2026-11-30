import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { publicProposal } from "@/lib/proposalServer";
import { lineTotal, longDay, nightsBetween, proposalTotal, usd2 } from "@/lib/proposal";
import { Respond, PrintButton } from "./Respond";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your proposal", robots: { index: false, follow: false } };

export default async function ProposalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await publicProposal(id);
  if (!p) notFound();
  const total = proposalTotal(p);
  const nights = nightsBetween(p.arrival, p.departure);
  const c = p.hotel.color || "#1f3b33";
  const expired = !!p.validUntil && new Date(p.validUntil + "T23:59:59").getTime() < Date.now();
  const row = (l: (typeof p.rooms)[number], i: number) => (
    <tr key={i} style={{ borderTop: "1px solid #ece8df" }}>
      <td style={{ padding: "14px 0" }}><b style={{ fontWeight: 600 }}>{l.label}</b>{l.detail && <div style={{ color: "#6b7a78", fontSize: 14 }}>{l.detail}</div>}</td>
      <td style={{ textAlign: "center", color: "#4a5b59" }}>{l.qty}{l.nights ? ` × ${l.nights} night${l.nights === 1 ? "" : "s"}` : ""}</td>
      <td style={{ textAlign: "right", color: "#4a5b59" }}>{usd2(l.price)}</td>
      <td style={{ textAlign: "right", fontWeight: 600 }}>{usd2(lineTotal(l))}</td>
    </tr>
  );
  return (
    <main style={{ background: "#f6f3ec", minHeight: "100vh", padding: "32px 16px 64px", fontFamily: "var(--sans)", color: "#1d2b2a" }}>
      <style>{`@media print { .no-print { display: none !important } main { padding: 0 !important; background: #fff !important } .sheet { box-shadow: none !important } }`}</style>
      <div className="sheet" style={{ maxWidth: 820, margin: "0 auto", background: "#fff", borderRadius: 24, overflow: "hidden", boxShadow: "0 20px 60px rgba(0,31,31,.08)" }}>
        <header style={{ background: c, color: "#fff", padding: "40px 44px" }}>
          <div style={{ fontSize: 13, letterSpacing: ".14em", textTransform: "uppercase", opacity: 0.85 }}>{p.hotel.name}{p.hotel.town && !/\d/.test(p.hotel.town) ? ` · ${p.hotel.town}` : ""}</div>
          <h1 style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 400, fontSize: "clamp(32px,5vw,48px)", lineHeight: 1.05, margin: "14px 0 10px" }}>{p.title}</h1>
          <div style={{ opacity: 0.9 }}>Prepared for {p.guestName}{p.arrival ? ` · ${longDay(p.arrival)}${p.departure ? ` to ${longDay(p.departure)}` : ""}${nights ? ` (${nights} night${nights === 1 ? "" : "s"})` : ""}` : ""}</div>
        </header>
        <div style={{ padding: "36px 44px", display: "flex", flexDirection: "column", gap: 28 }}>
          {p.intro && <p style={{ whiteSpace: "pre-wrap", fontSize: 17, lineHeight: 1.6 }}>{p.intro}</p>}
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 15, minWidth: 520 }}>
              <thead><tr style={{ color: "#6b7a78", fontSize: 13, textAlign: "left" }}><th style={{ fontWeight: 500, padding: "0 0 8px" }}>Item</th><th style={{ fontWeight: 500, textAlign: "center" }}>Quantity</th><th style={{ fontWeight: 500, textAlign: "right" }}>Price</th><th style={{ fontWeight: 500, textAlign: "right" }}>Total</th></tr></thead>
              <tbody>
                {p.rooms.length > 0 && <tr><td colSpan={4} style={{ paddingTop: 10, fontSize: 12, letterSpacing: ".12em", textTransform: "uppercase", color: c }}>Rooms</td></tr>}
                {p.rooms.map(row)}
                {p.extras.length > 0 && <tr><td colSpan={4} style={{ paddingTop: 18, fontSize: 12, letterSpacing: ".12em", textTransform: "uppercase", color: c }}>Events and extras</td></tr>}
                {p.extras.map(row)}
                <tr style={{ borderTop: `2px solid ${c}` }}><td colSpan={3} style={{ padding: "16px 0", fontWeight: 600, fontSize: 17 }}>Total</td><td style={{ textAlign: "right", fontWeight: 700, fontSize: 22 }}>{usd2(total)}</td></tr>
              </tbody>
            </table>
            <p style={{ color: "#6b7a78", fontSize: 13, marginTop: 6 }}>Prices in US dollars. Taxes and fees are as shown in the terms below.</p>
          </div>
          {p.terms && <section><h2 style={{ fontSize: 18, marginBottom: 8 }}>Terms</h2><p style={{ whiteSpace: "pre-wrap", color: "#4a5b59", lineHeight: 1.6 }}>{p.terms}</p></section>}
          {p.validUntil && <p style={{ color: expired ? "#9b1c1c" : "#4a5b59" }}>{expired ? `This proposal expired on ${longDay(p.validUntil)}.` : `This proposal is held for you until ${longDay(p.validUntil)}.`}</p>}
          <Respond id={p.id} status={p.status} expired={expired} color={c} hotel={p.hotel.name} respondedName={p.responseName} bookable={!!p.hotel.bookingUrl} booked={!!p.bookedAt} total={usd2(total)} />
          <footer style={{ borderTop: "1px solid #ece8df", paddingTop: 20, color: "#6b7a78", fontSize: 14, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <span>{[p.hotel.signer, p.hotel.signerRole].filter(Boolean).join(", ")}{p.hotel.signer ? " · " : ""}{p.hotel.name}{p.hotel.address ? ` · ${p.hotel.address}` : ""}</span>
            <PrintButton />
          </footer>
        </div>
      </div>
    </main>
  );
}
