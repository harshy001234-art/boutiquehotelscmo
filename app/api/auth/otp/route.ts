import { NextResponse } from "next/server";
import { OtpError, adminCheck, checkOtp, otpEnabled, sendOtp, userFromToken } from "@/lib/otp";

/** POST { action: "status" | "send" | "verify", idToken, code? } */
export async function POST(req: Request) {
  try {
    const b = (await req.json().catch(() => ({}))) as { action?: string; idToken?: string; code?: string };
    if (b.action === "status") return NextResponse.json({ enabled: otpEnabled() });
    if (b.action === "check") return NextResponse.json(await adminCheck());
    const user = await userFromToken(b.idToken);
    if (user.verified) return NextResponse.json({ ok: true, verified: true });
    if (b.action === "send") { await sendOtp(user); return NextResponse.json({ ok: true, sent: true }); }
    if (b.action === "verify") { await checkOtp(user.uid, String(b.code || "").trim()); return NextResponse.json({ ok: true, verified: true }); }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    const err = e instanceof OtpError ? e : new OtpError("Something went wrong. Please try again.", 500);
    if (!(e instanceof OtpError)) console.error("otp", e);
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
