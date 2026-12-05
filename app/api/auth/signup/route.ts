import { NextResponse } from "next/server";
import { OtpError, sendSignupOtp, verifySignupOtp } from "@/lib/otp";

export async function POST(req: Request) {
  let step = "validate";
  try {
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new OtpError("Enter a valid email address.");
    }

    if (body.action === "start" || body.action === "send") {
      step = "send-code";
      const ip = req.headers.get("x-real-ip")?.trim() || req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
      const retryAfter = await sendSignupOtp(email, ip, body.action === "start");
      return NextResponse.json({ retryAfter });
    }

    if (body.action === "verify") {
      step = "verify-code";
      if (typeof body.code !== "string" || !/^\d{6}$/.test(body.code)) {
        throw new OtpError("Enter the six-digit code from your email.");
      }
      if (typeof body.password !== "string" || body.password.length > 4096 || [...body.password].length < 8) {
        throw new OtpError("Use a password between 8 and 4,096 characters.");
      }
      await verifySignupOtp(email, body.code, body.password);
      return NextResponse.json({ verified: true });
    }
    throw new OtpError("Unknown signup action.");
  } catch (error) {
    if (error instanceof OtpError) return NextResponse.json({ error: error.message }, { status: error.status });
    const code = (error as { code?: string })?.code;
    console.error("signup failed", step, typeof code === "string" && /^[a-z0-9_/-]+$/i.test(code) ? code : "unexpected error");
    const message = step === "send-code" ? "We couldn’t request your code. Select Resend email to try again."
      : "We couldn’t check your code. Try again in a moment.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
