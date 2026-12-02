import { NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebaseAdmin";
import { InboxError, connectInbox, disconnectInbox, markReplied, msStart, saveAutomation, saveJourney, scanInbox, sendReply } from "@/lib/inbox/server";
import { msEnabled } from "@/lib/inbox/graph";
import { gEnabled } from "@/lib/inbox/gmail";
import { PlanError, planOf, takeQuota, upgradeMsg } from "@/lib/planServer";
import { siteUrl } from "@/lib/blogCms";
import { aiEnabled, aiProposalIntro, aiReply } from "@/lib/inbox/aiServer";

export const runtime = "nodejs";
export const maxDuration = 120;

async function uidFrom(idToken?: string, action?: string) {
  const auth = adminAuth();
  if (!auth) throw new InboxError("Inbox connection isn't switched on yet.", 503);
  if (!idToken) throw new InboxError("Please log in again.", 401);
  try {
    const t = await auth.verifyIdToken(idToken);
    // Unconfirmed password accounts can connect and read their inbox; sending waits for a confirmed email.
    if (t.email_verified === false && t.firebase?.sign_in_provider === "password" && action === "send") throw new InboxError("Confirm your email to send replies. We sent you a 6-digit code.", 403);
    return t.uid;
  } catch (e) { if (e instanceof InboxError) throw e; throw new InboxError("Your session has expired. Please log in again.", 401); }
}

/** POST { action: "connect" | "disconnect" | "scan" | "send", idToken, ... } */
export async function POST(req: Request) {
  try {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown> & { action?: string; idToken?: string };
    if (b.action === "providers") return NextResponse.json({ outlook: msEnabled(), google: gEnabled(), ai: aiEnabled() });
    const uid = await uidFrom(b.idToken, b.action);
    switch (b.action) {
      case "connect": return NextResponse.json(await connectInbox(uid, b as never));
      case "markReplied": await markReplied(uid, String(b.leadId || "")); return NextResponse.json({ ok: true });
      case "disconnect": await disconnectInbox(uid); return NextResponse.json({ ok: true });
      case "scan": return NextResponse.json(await scanInbox(uid, Number(b.days) || 30, Number(b.rate) || 0));
      case "automation": return NextResponse.json(await saveAutomation(uid, (b.automation || {}) as Record<string, unknown>));
      case "msStart": return NextResponse.json(await msStart(uid, siteUrl));
      case "journey": return NextResponse.json(await saveJourney(uid, (b.journey || {}) as never));
      case "send": {
        const plan = await planOf(uid);
        if (!(await takeQuota(uid, plan, "inboxSends"))) throw new PlanError(upgradeMsg(plan, "replies from Inbox"));
        return NextResponse.json(await sendReply(uid, String(b.leadId || ""), String(b.subject || ""), String(b.body || "")));
      }
      case "aiDraft": {
        if (!aiEnabled()) return NextResponse.json({ error: "AI replies aren't switched on yet." }, { status: 501 });
        const text = await aiReply(b.lead as never, String(b.guestText || "").slice(0, 4000), b.hotel as never, String(b.template || "").slice(0, 4000), "draft", undefined, { attempt: Math.max(0, Math.min(20, Number(b.attempt) || 0)), current: String(b.current || "").slice(0, 4000) });
        return NextResponse.json(text ? { text } : { error: "Couldn't write a new version this time, so we kept your draft. Try again." });
      }
      case "aiIntro": {
        if (!aiEnabled()) return NextResponse.json({ error: "AI isn't switched on yet." }, { status: 501 });
        const text = await aiProposalIntro(String(b.guestName || ""), String(b.guestText || ""), (b.hotel || {}) as never, String(b.kind || "stay"), String(b.fallback || ""), String(b.offered || "").slice(0, 300));
        return NextResponse.json(text ? { text } : { error: "Couldn't write it this time. Try again." });
      }
      default: return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e) {
    if (e instanceof PlanError) return NextResponse.json({ error: e.message, upgrade: true }, { status: e.status });
    const err = e instanceof InboxError ? e : new InboxError("Something went wrong. Please try again.", 500);
    if (!(e instanceof InboxError)) console.error("inbox", e);
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
