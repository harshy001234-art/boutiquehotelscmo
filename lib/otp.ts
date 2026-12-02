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

function emailHtml(code: string, name: string) {
  const digits = code.split("").map((d) => `<td style="width:44px;height:56px;border:1px solid #d9d5ca;border-radius:10px;background:#ffffff;font:600 28px Georgia,serif;color:#001f1f;text-align:center">${d}</td>`).join('<td style="width:8px"></td>');
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f7f6f2">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Your code is ${code}. It expires in 10 minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f6f2;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:20px;padding:36px 32px;font-family:Helvetica,Arial,sans-serif;color:#22383a">
<tr><td style="font:500 20px Helvetica,Arial,sans-serif;color:#001f1f;letter-spacing:-0.3px">boutiquehotels<span style="font-family:Georgia,serif;font-style:italic;color:#2a8a7f">cmo</span></td></tr>
<tr><td style="padding-top:24px;font:500 24px Helvetica,Arial,sans-serif;color:#001f1f">Confirm your email</td></tr>
<tr><td style="padding-top:10px;font-size:15px;line-height:1.55;color:#5c7070">${name ? `Hi ${name.replace(/[<>&]/g, "")}, enter` : "Enter"} this code to finish setting up your hotel&#8217;s studio:</td></tr>
<tr><td style="padding:24px 0" align="left"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${digits}</tr></table></td></tr>
<tr><td style="font-size:13px;line-height:1.55;color:#5c7070">The code expires in 10 minutes. If you didn&#8217;t create an account, you can ignore this email.</td></tr>
<tr><td style="padding-top:28px;border-top:1px solid #f0eee8;font-size:12px;color:#8a9a99">boutiquehotelscmo.com &middot; Marketing studio for boutique hotels</td></tr>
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
      htmlContent: emailHtml(code, first),
      textContent: `Your boutiquehotelscmo code is ${code}. It expires in 10 minutes. If you didn't create an account, ignore this email.`,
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
