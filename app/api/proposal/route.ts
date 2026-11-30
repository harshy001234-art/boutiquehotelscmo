import { NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebaseAdmin";
import { InboxError } from "@/lib/inbox/server";
import { listProposals, markBooked, respond, saveProposal, sendProposal } from "@/lib/proposalServer";
import { PlanError } from "@/lib/planServer";
import { siteUrl } from "@/lib/blogCms";

export const runtime = "nodejs";

async function uidFrom(idToken?: string) {
  const auth = adminAuth();
  if (!auth) throw new InboxError("Proposals aren't switched on yet.", 503);
  try { return (await auth.verifyIdToken(idToken || "")).uid; } catch { throw new InboxError("Please log in again.", 401); }
}

/** Hotel actions need a login; "accept"/"decline" come from the guest's public page. */
export async function POST(req: Request) {
  try {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown> & { action?: string; idToken?: string; id?: string };
    switch (b.action) {
      case "save": return NextResponse.json(await saveProposal(await uidFrom(b.idToken), (b.proposal || {}) as never));
      case "list": return NextResponse.json(await listProposals(await uidFrom(b.idToken)));
      case "send": return NextResponse.json(await sendProposal(await uidFrom(b.idToken), String(b.id || ""), siteUrl));
      case "booked": return NextResponse.json(await markBooked(await uidFrom(b.idToken), String(b.id || "")));
      case "accept": case "decline": return NextResponse.json(await respond(String(b.id || ""), b.action === "accept", String(b.name || ""), String(b.note || ""), siteUrl));
      default: return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e) {
    if (e instanceof PlanError) return NextResponse.json({ error: e.message, upgrade: true }, { status: e.status });
    const err = e instanceof InboxError ? e : new InboxError("Something went wrong. Please try again.", 500);
    if (!(e instanceof InboxError)) console.error("proposal", e);
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
