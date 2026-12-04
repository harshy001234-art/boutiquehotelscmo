import { createHmac } from "node:crypto";
import { ActionCodeURL } from "firebase/auth";
import { after, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { loginDestination } from "@/lib/authLinks";
import { SITE } from "@/lib/seo";

const hour = 3_600_000;
const esc = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const emailCopy = {
  magic: {
    title: "Sign in to your studio",
    intro: "Use this one-time link to access your boutiquehotelscmo studio.",
    button: "Sign in to your studio",
  },
  reset: {
    title: "Reset your studio password",
    intro: "Use the link below to choose a new password for your boutiquehotelscmo account.",
    button: "Choose a new password",
  },
} as const;

function emailContent(kind: keyof typeof emailCopy, link: string) {
  const { title, intro, button } = emailCopy[kind];
  const note = "If you didn’t request this email, you can ignore it.";
  return {
    subject: title,
    textContent: `${intro}\n\n${button}: ${link}\n\n${note}\n\nboutiquehotelscmo`,
    htmlContent: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title></head>
<body style="margin:0;background:#f5f4ee;font-family:Arial,Helvetica,sans-serif;color:#082a27">
<div style="display:none;overflow:hidden;max-height:0;opacity:0;mso-hide:all">${intro}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f5f4ee"><tr><td align="center" style="padding:30px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:500px;border:1px solid #dbe4d9;border-radius:16px">
<tr><td bgcolor="#082a27" style="border-radius:15px 15px 0 0;padding:17px 23px;color:#fff;font-size:17px;font-weight:600">boutiquehotels<span style="font-family:Georgia,serif;color:#cdf7d0;font-style:italic">cmo</span></td></tr>
<tr><td style="padding:26px 23px">
<h1 style="margin:0 0 11px;font-size:25px;line-height:1.2;color:#082a27">${title}</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.55;color:#3c5a51">${intro}</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#082a27" style="border-radius:10px"><a href="${esc(link)}" style="display:inline-block;padding:13px 17px;color:#fff;text-decoration:none;font-size:15px;font-weight:600">${button}</a></td></tr></table>
</td></tr><tr><td style="padding:15px 23px;border-top:1px solid #e1e8df;color:#526663;font-size:13px;line-height:1.5">${note}</td></tr>
</table></td></tr></table></body></html>`,
  };
}

export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "Use the studio form to request an email link." }, { status: 415 });
  }
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const kind = body?.kind;
  if ((kind !== "magic" && kind !== "reset") || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  const auth = adminAuth(), db = adminDb();
  const key = process.env.BREVO_API_KEY?.trim(), sender = process.env.BREVO_SENDER_EMAIL?.trim();
  const secret = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!auth || !db || !key || !sender || !secret) {
    return NextResponse.json({ error: "Email links are unavailable right now. Please try again later." }, { status: 503 });
  }

  try {
    const ip = req.headers.get("x-real-ip")?.trim() || req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
    const ref = (scope: string, value: string) => db.collection("authEmailRate").doc(createHmac("sha256", secret).update(scope + ":" + value).digest("hex"));
    const emailRef = ref("email", email), ipRef = ref("ip", ip);
    const now = Date.now();
    const allowed = await db.runTransaction(async (tx) => {
      const [byEmail, byIp] = await Promise.all([tx.get(emailRef), tx.get(ipRef)]);
      const recent = (data?: { sends?: number[] }) => (data?.sends ?? []).filter((at) => now - at < hour);
      const emailSends = recent(byEmail.data()), ipSends = recent(byIp.data());
      if (emailSends.length >= 6 || ipSends.length >= 25 || now - (emailSends.at(-1) || 0) < 45_000) return false;
      tx.set(emailRef, { sends: [...emailSends, now] });
      tx.set(ipRef, { sends: [...ipSends, now] });
      return true;
    });
    if (!allowed) return NextResponse.json({ error: "Please wait before requesting another email link." }, { status: 429 });

    const next = loginDestination(body.next);
    // The browser gets the same response for existing and unknown addresses.
    after(async () => {
      try {
        const account = await auth.getUserByEmail(email);
        if (account.disabled) return;
        const target = new URL(kind === "reset" ? "/login/reset" : "/login?view=link", SITE);
        if (kind === "magic" && next !== "/dashboard") target.searchParams.set("next", next);
        const generated = kind === "magic"
          ? await auth.generateSignInWithEmailLink(email, { url: target.href, handleCodeInApp: true })
          : await auth.generatePasswordResetLink(email);
        const action = ActionCodeURL.parseLink(generated);
        if (!action || action.operation !== (kind === "magic" ? "EMAIL_SIGNIN" : "PASSWORD_RESET")) throw new Error("Invalid Firebase email action");
        target.hash = new URLSearchParams({ code: action.code }).toString();
        const delivery = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          signal: AbortSignal.timeout(12_000),
          headers: { "api-key": key, accept: "application/json", "content-type": "application/json" },
          body: JSON.stringify({
            sender: { email: sender, name: "boutiquehotelscmo" },
            to: [{ email, contactPixelTrackingConsent: false }],
            ...emailContent(kind, target.href),
            tags: [kind === "magic" ? "studio-sign-in" : "studio-password-reset"],
          }),
        });
        if (!delivery.ok) console.error("Auth email delivery failed", delivery.status);
      } catch (error) {
        const code = (error as { code?: string })?.code;
        if (code !== "auth/user-not-found") console.error("Auth email delivery failed", code || "unexpected error");
      }
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Auth email request failed", (error as { code?: string })?.code || "unexpected error");
    return NextResponse.json({ error: "We couldn’t request an email link. Please try again." }, { status: 503 });
  }
}
