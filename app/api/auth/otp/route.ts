import { after, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { OtpError, adminCheck, checkOtp, otpEnabled, sendOtp, userFromToken } from "@/lib/otp";
import { STAYS_TAG, getOwn, setPublished } from "@/lib/staysServer";
import { publishProblems } from "@/lib/stays";

/** Once the email is confirmed, a hotel page built at sign-up goes live (it waited for this). */
async function publishIfReady(uid: string) {
  try {
    const own = await getOwn(uid);
    const l = own.listing as { slug?: string; published?: boolean };
    if (!l.slug || l.published || publishProblems(own.listing as never).length) return;
    await setPublished(uid, true);
    revalidateTag(STAYS_TAG, "max"); revalidatePath("/stays", "layout"); revalidatePath(`/stays/hotel/${l.slug}`);
  } catch (e) { console.error("publish after verify", e); }
}

/** POST { action: "start" | "status" | "send" | "verify", idToken, code? } */
export async function POST(req: Request) {
  try {
    const b = (await req.json().catch(() => ({}))) as { action?: string; idToken?: string; code?: string };
    if (b.action === "status") return NextResponse.json({ enabled: otpEnabled() });
    if (b.action === "check") return NextResponse.json(await adminCheck());
    if (b.action === "start" && !otpEnabled()) return NextResponse.json({ mode: "link" });
    const user = await userFromToken(b.idToken);
    if (user.verified) {
      if (b.action === "publish" || b.action === "verify") after(() => publishIfReady(user.uid));
      return NextResponse.json({ ok: true, verified: true });
    }
    if (b.action === "start" || b.action === "send") {
      const retryAfter = await sendOtp(user, { reuse: b.action === "start" });
      return NextResponse.json({ ok: true, mode: "code", retryAfter });
    }
    if (b.action === "verify") {
      await checkOtp(user.uid, String(b.code || "").trim());
      after(() => publishIfReady(user.uid));
      return NextResponse.json({ ok: true, verified: true });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    const err = e instanceof OtpError ? e : new OtpError("Something went wrong. Please try again.", 500);
    if (!(e instanceof OtpError)) console.error("otp", e);
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
