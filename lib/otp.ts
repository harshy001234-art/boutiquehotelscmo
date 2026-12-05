/**
 * Email confirmation by 6-digit code (server only).
 * The code is emailed through Brevo from our own domain. Only a salted hash is stored,
 * in Firestore otp/{uid} (written by the Admin SDK; client rules give no access).
 * A correct code marks the Firebase user's email as verified.
 */
import { createHash, createHmac, randomInt, randomUUID, timingSafeEqual } from "crypto";
import { adminAuth, adminDb } from "./firebaseAdmin";
import { firebaseConfig } from "./firebaseConfig";
import { isDisposable } from "./emailHints";
import { serviceEmail } from "./serviceEmail";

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

const brevoSetting = (value?: string) => (value || "").trim().replace(/^["']|["']$/g, "");
export const otpEnabled = () => !!adminAuth() && !!brevoSetting(process.env.BREVO_API_KEY) && !!brevoSetting(process.env.BREVO_SENDER_EMAIL);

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

function verificationEmail(code: string) {
  return serviceEmail({
    title: "Verify your email", category: "Account security",
    intro: "Enter this code on the verification screen to continue setting up your hotel.",
    code,
    note: "This code expires in 10 minutes. Keep it private. If you didn’t request an email, you can ignore this message.",
  });
}

export async function sendOtp(user: { uid: string; email: string }, { reuse = false } = {}) {
  const db = adminDb();
  if (!db || !otpEnabled()) throw new OtpError("Email codes aren't switched on yet.", 503);
  if (!user.email) throw new OtpError("Your account has no email address.");
  if (isDisposable(user.email)) throw new OtpError("Please use your hotel or personal email. Temporary inboxes can't start a free trial.", 400);
  const ref = db.collection("otp").doc(user.uid);
  const snap = await ref.get();
  const prev = snap.exists ? (snap.data() as { sentAt?: number; sends?: number[]; expiresAt?: number; attempts?: number; deliveryFailed?: boolean }) : {};
  const now = Date.now();
  if (reuse && !prev.deliveryFailed && (prev.expiresAt ?? 0) > now && (prev.attempts ?? 0) < MAX_ATTEMPTS && now - (prev.sentAt ?? 0) < RESEND_AFTER) {
    return Math.ceil(((prev.sentAt ?? 0) + RESEND_AFTER - now) / 1000);
  }
  if (prev.sentAt && now - prev.sentAt < RESEND_AFTER) throw new OtpError(`Please wait ${Math.ceil((RESEND_AFTER - (now - prev.sentAt)) / 1000)} seconds before asking for a new code.`, 429);
  const sends = (prev.sends || []).filter((t) => now - t < 3_600_000);
  if (sends.length >= MAX_SENDS_PER_HOUR) throw new OtpError("Too many codes in the last hour. Please try again later.", 429);

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await ref.set({ hash: hash(user.uid, code).toString("hex"), expiresAt: now + CODE_TTL, attempts: 0, sentAt: now, sends: [...sends, now] });

  const delivered = await deliverOtp(user.email, code);
  if (!delivered) {
    await ref.update({ deliveryFailed: true }).catch(() => undefined);
    throw new OtpError("Couldn’t send the code. Try resending in a minute.", 502);
  }
  return Math.ceil(RESEND_AFTER / 1000);
}

async function deliverOtp(email: string, code: string) {
  const { html, text } = verificationEmail(code);
  const sender = brevoSetting(process.env.BREVO_SENDER_EMAIL).toLowerCase();
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    signal: AbortSignal.timeout(12_000),
    headers: { "api-key": brevoSetting(process.env.BREVO_API_KEY), accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      sender: { name: "boutiquehotelscmo", email: sender },
      to: [{ email }],
      subject: "Verify your email · boutiquehotelscmo",
      replyTo: { email: sender, name: "boutiquehotelscmo" },
      htmlContent: html,
      textContent: text,
      tags: ["otp"],
    }),
  }).catch(() => null);
  if (!r?.ok) console.error("otp email delivery", r?.status ?? "unreachable");
  return !!r?.ok;
}

type SignupOtp = {
  hash: string;
  expiresAt: number;
  attempts: number;
  sentAt: number;
  sends: number[];
  claim?: string;
  claimUntil?: number;
};

function signupDigest(purpose: string, value: string) {
  const secret = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!secret) throw new OtpError("Email verification is unavailable right now. Please try again later.", 503);
  return createHmac("sha256", secret).update(purpose).update(":").update(value).digest();
}
const hour = 3_600_000;
const recentSends = (sends: number[], now: number) => sends.filter((sent) => now - sent < hour);

export async function sendSignupOtp(email: string, ip: string, reuse: boolean) {
  const db = adminDb();
  if (!db || !otpEnabled()) throw new OtpError("Email verification is unavailable right now. Please try again later.", 503);
  if (isDisposable(email)) throw new OtpError("Please use your hotel or personal email. Temporary inboxes can't start a free trial.");
  const id = signupDigest("signup-email", email).toString("hex");
  const ref = db.collection("signupOtp").doc(id);
  const limitRef = db.collection("signupOtpRate").doc(signupDigest("signup-ip", ip).toString("hex"));
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const now = Date.now();
  const result = await db.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data() as SignupOtp | undefined;
    if ((current?.claimUntil ?? 0) > now) throw new OtpError("Verification is already in progress. Try again in a moment.", 429);
    const wait = current ? Math.ceil((current.sentAt + RESEND_AFTER - now) / 1000) : 0;
    if (wait > 0) {
      if (reuse && current && current.expiresAt > now && current.attempts < MAX_ATTEMPTS) return { wait, send: false };
      throw new OtpError(`Please wait ${wait} seconds before asking for a new code.`, 429);
    }
    const sends = recentSends(current?.sends ?? [], now);
    if (sends.length >= MAX_SENDS_PER_HOUR) throw new OtpError("Too many codes in the last hour. Please try again later.", 429);
    const rate = (await tx.get(limitRef)).data() as { sends: number[] } | undefined;
    const ipSends = recentSends(rate?.sends ?? [], now);
    if (ipSends.length >= 20) throw new OtpError("Too many codes in the last hour. Please try again later.", 429);
    tx.set(limitRef, { sends: [...ipSends, now] });
    tx.set(ref, { hash: signupDigest(id, code).toString("hex"), expiresAt: now + CODE_TTL, attempts: 0, sentAt: now, sends: [...sends, now] });
    return { wait: Math.ceil(RESEND_AFTER / 1000), send: true };
  });
  if (result.send && !(await deliverOtp(email, code))) {
    await db.runTransaction(async (tx) => {
      const current = (await tx.get(ref)).data() as SignupOtp | undefined;
      if (current?.sentAt === now && !current.claim) tx.update(ref, { hash: "", expiresAt: 0, sentAt: 0 });
    }).catch(() => console.error("signup OTP failed-delivery cleanup"));
    throw new OtpError("Couldn’t send the code. Please try resending.", 502);
  }
  return result.wait;
}

export async function verifySignupOtp(email: string, code: string, password: string) {
  const db = adminDb(), auth = adminAuth();
  if (!db || !auth) throw new OtpError("Email verification is unavailable right now. Please try again later.", 503);
  const id = signupDigest("signup-email", email).toString("hex");
  const ref = db.collection("signupOtp").doc(id);
  const claim = randomUUID();
  const failure = await db.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data() as SignupOtp | undefined;
    const now = Date.now();
    if (!current?.hash || current.expiresAt <= now) return { message: "That code has expired. Ask for a new one.", status: 400 };
    if ((current.claimUntil ?? 0) > now) return { message: "Verification is already in progress. Try again in a moment.", status: 429 };
    if (current.attempts >= MAX_ATTEMPTS) return { message: "Too many wrong tries. Ask for a new code.", status: 429 };
    if (!timingSafeEqual(Buffer.from(current.hash, "hex"), signupDigest(id, code))) {
      tx.update(ref, { attempts: current.attempts + 1 });
      return { message: "That code isn’t right. Check your email and try again.", status: 400 };
    }
    tx.update(ref, { claim, claimUntil: now + 60_000 });
    return null;
  });
  if (failure) throw new OtpError(failure.message, failure.status);

  let consumed = false;
  try {
    await auth.createUser({ email, password, emailVerified: true });
    consumed = true;
  } catch (error) {
    if ((error as { code?: string }).code === "auth/email-already-exists") {
      consumed = true;
      throw new OtpError("This email already has an account.", 409);
    }
    throw error;
  } finally {
    await db.runTransaction(async (tx) => {
      const current = (await tx.get(ref)).data() as SignupOtp | undefined;
      if (current?.claim === claim) {
        tx.update(ref, { claim: "", claimUntil: 0, ...(consumed ? { hash: "", expiresAt: 0 } : {}) });
      }
    }).catch(() => console.error("signup OTP claim cleanup failed"));
  }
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
