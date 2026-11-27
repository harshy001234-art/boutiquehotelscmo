import { NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebaseAdmin";
import { InboxError, connectForward, connectInbox, disconnectInbox, dropSend, gStart, markReplied, msStart, saveAutomation, saveJourney, scanInbox, sendReply } from "@/lib/inbox/server";
import { msEnabled } from "@/lib/inbox/graph";
import { gEnabled } from "@/lib/inbox/gmail";
import { PlanError, planOf, takeQuota, upgradeMsg } from "@/lib/planServer";
import { siteUrl } from "@/lib/blogCms";

export const runtime = "nodejs";
export const maxDuration = 120;

async function uidFrom(idToken?: string) {
  const auth = adminAuth();
  if (!auth) throw new InboxError("Inbox connection isn't switched on yet.", 503);
  if (!idToken) throw new InboxError("Please log in again.", 401);
  try {
    const t = await auth.verifyIdToken(idToken);
    if (t.email_verified === false && t.firebase?.sign_in_provider === "password") throw new InboxError("Confirm your email first.", 403);
    return t.uid;
  } catch (e) { if (e instanceof InboxError) throw e; throw new InboxError("Your session has expired. Please log in again.", 401); }
}

/** POST { action: "connect" | "disconnect" | "scan" | "send", idToken, ... } */
export async function POST(req: Request) {
  try {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown> & { action?: string; idToken?: string };
    if (b.action === "providers") return NextResponse.json({ outlook: msEnabled(), google: gEnabled() });
    const uid = await uidFrom(b.idToken);
    switch (b.action) {
      case "connect": return NextResponse.json(await connectInbox(uid, b as never));
      case "forward": return NextResponse.json(await connectForward(uid, String(b.email || "")));
      case "dropSend": await dropSend(uid); return NextResponse.json({ ok: true });
      case "markReplied": await markReplied(uid, String(b.leadId || "")); return NextResponse.json({ ok: true });
      case "disconnect": await disconnectInbox(uid); return NextResponse.json({ ok: true });
      case "scan": return NextResponse.json(await scanInbox(uid, Number(b.days) || 30, Number(b.rate) || 0));
      case "automation": return NextResponse.json(await saveAutomation(uid, (b.automation || {}) as Record<string, unknown>));
      case "msStart": return NextResponse.json(await msStart(uid, siteUrl));
      case "gStart": return NextResponse.json(await gStart(uid, siteUrl, typeof b.email === "string" ? b.email : undefined));
      case "journey": return NextResponse.json(await saveJourney(uid, (b.journey || {}) as never));
      case "send": {
        const plan = await planOf(uid);
        if (!(await takeQuota(uid, plan, "inboxSends"))) throw new PlanError(upgradeMsg(plan, "replies from Inbox"));
        return NextResponse.json(await sendReply(uid, String(b.leadId || ""), String(b.subject || ""), String(b.body || "")));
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
