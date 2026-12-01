/** An instant reply answers the guest's latest message, so that enquiry no longer counts as waiting for a reply. */
type L = { state: string; ackSentAt?: number | null; lastInAt: number };
export const acked = (l: L) => l.state === "needs-reply" && !!l.ackSentAt && l.ackSentAt >= l.lastInAt;
export const needsReply = (l: L) => l.state === "needs-reply" && !acked(l);
export const isWaiting = (l: L) => needsReply(l) || l.state === "follow-up";
