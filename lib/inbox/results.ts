/** Results for a period: what came in, what was booked, how fast the hotel answered, why it lost. Pure, shared by the page and the monthly email. */
import { TYPE_LABEL, type Lead } from "./analyze";

export type Period = { from: number; to: number; label: string };

export function periods(now = new Date()): Record<"month" | "last" | "90", Period> {
  const y = now.getFullYear(), m = now.getMonth();
  const start = new Date(y, m, 1).getTime();
  const lastStart = new Date(y, m - 1, 1).getTime();
  const fmt = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return {
    month: { from: start, to: now.getTime(), label: fmt(start) },
    last: { from: lastStart, to: start, label: fmt(lastStart) },
    "90": { from: now.getTime() - 90 * 864e5, to: now.getTime(), label: "Last 90 days" },
  };
}

export function results(all: Lead[], p: Period) {
  const leads = all.filter((l) => !l.ignored && l.type !== "cancellation" && l.firstAt >= p.from && l.firstAt < p.to);
  const confirmed = leads.filter((l) => l.stage === "confirmed");
  const lost = leads.filter((l) => l.stage === "lost");
  const open = leads.filter((l) => l.stage !== "confirmed" && l.stage !== "lost");
  const sum = (ls: Lead[]) => ls.reduce((t, l) => t + (l.value || 0), 0);
  const recovered = confirmed.filter((l) => l.atRiskAt || l.followUpSentAt);
  const replied = leads.filter((l) => l.firstReplyAt && l.firstReplyAt > l.firstAt);
  const replyHours = replied.map((l) => (l.firstReplyAt! - l.firstAt) / 36e5).sort((a, b) => a - b);
  const median = replyHours.length ? replyHours[Math.floor(replyHours.length / 2)] : null;
  const instant = leads.filter((l) => l.ackSentAt).length;
  const reasons = new Map<string, number>();
  for (const l of lost) reasons.set(l.lostReason || "Reason not given", (reasons.get(l.lostReason || "Reason not given") || 0) + 1);
  const byType = new Map<string, { n: number; booked: number; value: number }>();
  for (const l of leads) {
    const k = TYPE_LABEL[l.type];
    const r = byType.get(k) || { n: 0, booked: 0, value: 0 };
    r.n++; if (l.stage === "confirmed") { r.booked++; r.value += l.value || 0; }
    byType.set(k, r);
  }
  const decided = confirmed.length + lost.length;
  return {
    enquiries: leads.length,
    confirmed: confirmed.length,
    lost: lost.length,
    open: open.length,
    conversion: leads.length ? confirmed.length / leads.length : null,
    winRate: decided ? confirmed.length / decided : null,
    bookedValue: sum(confirmed),
    recoveredValue: sum(recovered),
    recoveredCount: recovered.length,
    openValue: sum(open),
    medianReplyHours: median,
    repliedWithinDay: replyHours.length ? replyHours.filter((h) => h <= 24).length / replyHours.length : null,
    instantReplies: instant,
    funnel: [
      { label: "Enquiries", n: leads.length },
      { label: "Answered", n: leads.filter((l) => l.firstReplyAt || l.stage !== "new").length },
      { label: "Quote sent", n: leads.filter((l) => l.quoted || l.stage === "quoted" || l.stage === "confirmed").length },
      { label: "Confirmed", n: confirmed.length },
    ],
    reasons: [...reasons.entries()].sort((a, b) => b[1] - a[1]),
    byType: [...byType.entries()].sort((a, b) => b[1].n - a[1].n),
  };
}

export const fmtHours = (h: number | null) => (h === null ? "–" : h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${h < 10 ? h.toFixed(1).replace(/\.0$/, "") : Math.round(h)} h` : `${Math.round(h / 24)} days`);
export const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
export const pct = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)}%`);
