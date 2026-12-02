/**
 * Email confirmation by 6-digit code (server only).
 * The code is emailed through Brevo from our own domain. Only a salted hash is stored,
 * in Firestore otp/{uid} (written by the Admin SDK; client rules give no access).
 * A correct code marks the Firebase user's email as verified.
 */
import { createHash, randomInt, timingSafeEqual } from "crypto";
import { adminAuth, adminDb } from "./firebaseAdmin";
import { firebaseConfig } from "./firebaseConfig";
import { isDisposable } from "./emailHints";

export class OtpError extends Error { constructor(msg: string, public status = 400) { super(msg); } }

const CODE_TTL = 10 * 60_000;
const RESEND_AFTER = 45_000;
const MAX_ATTEMPTS = 5;
const MAX_SENDS_PER_HOUR = 6;

/** Safe self-check: says whether the Admin key works, without revealing it. */
export async function adminCheck() {
  const auth = adminAuth(), db = adminDb();
  if (!auth || !db) return { admin: false, reason: "FIREBASE_SERVICE_ACCOUNT missing or not valid JSON" };
  const out: Record<string, unknown> = { admin: true, project: auth.app.options.projectId || "(from key)" };
  try { await auth.listUsers(1); out.auth = "ok"; } catch (e) { out.auth = (e as { code?: string }).code || (e as Error).message.slice(0, 160); }
  try { await db.collection("otp").limit(1).get(); out.firestore = "ok"; } catch (e) { out.firestore = String((e as { code?: string }).code ?? "") + " " + (e as Error).message.slice(0, 160); }
  return out;
}

export const otpEnabled = () => !!adminAuth() && !!process.env.BREVO_API_KEY && !!process.env.BREVO_SENDER_EMAIL;

const hash = (uid: string, code: string) => createHash("sha256").update(`${uid}:${code}:${process.env.FIREBASE_SERVICE_ACCOUNT?.slice(-24) || "salt"}`).digest();

/** The Firebase user behind an ID token. */
export async function userFromToken(idToken?: string) {
  if (!idToken) throw new OtpError("Please log in again.", 401);
  const auth = adminAuth();
  if (auth) {
    try {
      const t = await auth.verifyIdToken(idToken);
      return { uid: t.uid, email: t.email || "", name: (t.name as string) || "", verified: !!t.email_verified };
    } catch (e) { console.error("otp verifyIdToken", (e as { code?: string }).code, (e as Error).message); }
  }
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken }) });
  const u = ((await r.json().catch(() => ({}))) as { users?: { localId: string; email?: string; displayName?: string; emailVerified?: boolean }[] }).users?.[0];
  if (!r.ok || !u) throw new OtpError("Your session has expired. Please log in again.", 401);
  return { uid: u.localId, email: u.email || "", name: u.displayName || "", verified: !!u.emailVerified };
}

const name0 = (n: string) => (n ? `Hi ${n.split(" ")[0]},` : "Hi,");

function emailHtml(code: string, name: string) {
  const spaced = `${code.slice(0, 3)}&nbsp;${code.slice(3)}`;
  const hi = name ? `Hi ${name.replace(/[<>&"]/g, "")},` : "Hi,";
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Your code</title></head>
<body style="margin:0;padding:0;background:#f4f3ef;-webkit-font-smoothing:antialiased">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${code} is your code. It expires in 10 minutes.&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f3ef;padding:40px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px">
<tr><td style="padding:0 4px 18px;font:500 17px -apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#001f1f;letter-spacing:-0.2px">boutiquehotels<span style="color:#2a8a7f">cmo</span></td></tr>
<tr><td style="background:#ffffff;border-radius:18px;padding:36px 32px 30px;border:1px solid #e8e5dd;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#22383a">
<div style="font-size:15px;line-height:1.55;color:#40575a">${hi}</div>
<div style="padding-top:6px;font-size:15px;line-height:1.55;color:#40575a">Use this code to confirm your email and open your hotel&#8217;s studio.</div>
<div style="margin:26px 0 22px;background:#f4f8f1;border:1px solid #dcebd5;border-radius:14px;padding:22px 12px;text-align:center;font:600 38px/1 'SF Mono',ui-monospace,Menlo,Consolas,'Courier New',monospace;letter-spacing:8px;color:#001f1f">${spaced}</div>
<div style="font-size:13.5px;line-height:1.55;color:#5c7070">It expires in 10 minutes and works once. If you didn&#8217;t try to sign up, you can ignore this email; nothing happens without the code.</div>
</td></tr>
<tr><td style="padding:18px 4px 0;font:12px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#8a9a99">Sent by boutiquehotelscmo.com because this email was used to start a free pilot. We never ask for this code by phone or email.</td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendOtp(user: { uid: string; email: string; name: string }) {
  const db = adminDb();
  if (!db || !otpEnabled()) throw new OtpError("Email codes aren't switched on yet.", 503);
  if (!user.email) throw new OtpError("Your account has no email address.");
  if (isDisposable(user.email)) throw new OtpError("Please use your hotel or personal email. Temporary inboxes can't start a free trial.", 400);
  const ref = db.collection("otp").doc(user.uid);
  const snap = await ref.get();
  const prev = snap.exists ? (snap.data() as { sentAt?: number; sends?: number[] }) : {};
  const now = Date.now();
  if (prev.sentAt && now - prev.sentAt < RESEND_AFTER) throw new OtpError(`Please wait ${Math.ceil((RESEND_AFTER - (now - prev.sentAt)) / 1000)} seconds before asking for a new code.`, 429);
  const sends = (prev.sends || []).filter((t) => now - t < 3_600_000);
  if (sends.length >= MAX_SENDS_PER_HOUR) throw new OtpError("Too many codes in the last hour. Please try again later.", 429);

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await ref.set({ hash: hash(user.uid, code).toString("hex"), expiresAt: now + CODE_TTL, attempts: 0, sentAt: now, sends: [...sends, now] });

  const first = (user.name || "").split(" ")[0];
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": (process.env.BREVO_API_KEY || "").trim(), accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      sender: { name: "boutiquehotelscmo", email: (process.env.BREVO_SENDER_EMAIL || "").trim() },
      to: [{ email: user.email }],
      subject: `${code} is your boutiquehotelscmo code`,
      replyTo: { email: (process.env.BREVO_SENDER_EMAIL || "").trim(), name: "boutiquehotelscmo" },
      htmlContent: emailHtml(code, first),
      textContent: `${name0(user.name)}\n\nYour boutiquehotelscmo code is ${code}.\n\nIt expires in 10 minutes and works once. If you didn't try to sign up, ignore this email.`,
      tags: ["otp"],
    }),
  });
  if (!r.ok) { console.error("otp email", r.status, await r.text().catch(() => "")); throw new OtpError("Couldn't send the code right now. Please try again in a minute.", 502); }
}

export async function checkOtp(uid: string, code: string) {
  const db = adminDb(), auth = adminAuth();
  if (!db || !auth) throw new OtpError("Email codes aren't switched on yet.", 503);
  if (!/^\d{6}$/.test(code)) throw new OtpError("Enter the 6-digit code from the email.");
  const ref = db.collection("otp").doc(uid);
  const snap = await ref.get();
  if (!snap.exists) throw new OtpError("Ask for a new code first.");
  const d = snap.data() as { hash: string; expiresAt: number; attempts: number };
  if (Date.now() > d.expiresAt) throw new OtpError("That code has expired. Ask for a new one.");
  if (d.attempts >= MAX_ATTEMPTS) throw new OtpError("Too many wrong tries. Ask for a new code.", 429);
  const ok = timingSafeEqual(Buffer.from(d.hash, "hex"), hash(uid, code));
  if (!ok) {
    await ref.update({ attempts: d.attempts + 1 });
    const left = MAX_ATTEMPTS - d.attempts - 1;
    throw new OtpError(left > 0 ? `That code isn't right. ${left} tr${left === 1 ? "y" : "ies"} left.` : "Too many wrong tries. Ask for a new code.");
  }
  await auth.updateUser(uid, { emailVerified: true });
  await ref.delete();
}
