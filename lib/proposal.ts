/** Proposals for weddings, groups and corporate stays. Shared types and maths. */
export type ProposalLine = { label: string; detail?: string; qty: number; nights?: number; price: number };
export type ProposalStatus = "draft" | "sent" | "viewed" | "accepted" | "declined";

export type Proposal = {
  id: string;
  uid: string;
  leadId?: string;
  guestName: string;
  guestEmail: string;
  title: string;
  intro: string;
  arrival: string | null;
  departure: string | null;
  rooms: ProposalLine[];
  extras: ProposalLine[];
  terms: string;
  validUntil: string | null;
  hotel: { name: string; town?: string; address?: string; color?: string; signer?: string; signerRole?: string; email?: string; website?: string };
  status: ProposalStatus;
  createdAt: number;
  updatedAt: number;
  sentAt?: number;
  viewedAt?: number;
  respondedAt?: number;
  responseName?: string;
  responseNote?: string;
};

export const lineTotal = (l: ProposalLine) => Math.max(0, l.qty || 0) * Math.max(0, l.price || 0) * (l.nights && l.nights > 0 ? l.nights : 1);
export const proposalTotal = (p: Pick<Proposal, "rooms" | "extras">) => [...p.rooms, ...p.extras].reduce((t, l) => t + lineTotal(l), 0);
export const usd2 = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const nightsBetween = (a: string | null, d: string | null) => (a && d ? Math.max(1, Math.round((new Date(d + "T12:00:00").getTime() - new Date(a + "T12:00:00").getTime()) / 864e5)) : 0);
export const longDay = (iso: string | null) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "long", day: "numeric", year: "numeric" }) : "");

/** Room types from the hotel's saved answers: "Garden King, sleeps 2, from $240" → name + price. */
export function roomOptions(text?: string) {
  return (text || "").split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const price = Number((l.match(/\$\s?([\d,]+(?:\.\d+)?)/) || [])[1]?.replace(/,/g, "") || 0);
    const label = l.split(/[,–—-]/)[0].trim();
    const detail = l.slice(label.length).replace(/^[\s,–—-]+/, "").replace(/(from\s+)?\$\s?[\d,.]+(\s*(\/|per)\s*night)?/i, "").replace(/[,\s]+$/, "").trim();
    return { label, detail, price };
  });
}
