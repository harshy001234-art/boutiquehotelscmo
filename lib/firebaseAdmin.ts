/**
 * Firebase Admin (server only), used to mark an email as verified after the OTP check.
 * Needs FIREBASE_SERVICE_ACCOUNT: the service-account JSON from Firebase console →
 * Project settings → Service accounts → Generate new private key (raw JSON or base64 of it).
 */
import { sqlConfigured, sqlDb } from "./sqlDb";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

let app: App | null | undefined;

function readServiceAccount() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || "").trim();
  if (!raw) return null;
  try {
    const json = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const sa = JSON.parse(json) as { project_id: string; client_email: string; private_key: string };
    return { projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key.replace(/\\n/g, "\n") };
  } catch {
    console.error("FIREBASE_SERVICE_ACCOUNT is not valid JSON");
    return null;
  }
}

export function adminApp(): App | null {
  if (app !== undefined) return app;
  const sa = readServiceAccount();
  app = sa ? (getApps()[0] ?? initializeApp({ credential: cert(sa), projectId: sa.projectId })) : null;
  return app;
}
export const adminAuth = () => { const a = adminApp(); return a ? getAuth(a) : null; };
/** Firestore itself (only the blog and one-time copies still use it). */
export const firestoreDb = () => { const a = adminApp(); return a ? getFirestore(a) : null; };
/**
 * The app's database: our own MySQL when DB_* is set (see lib/sqlDb), Firestore otherwise.
 * Same API either way, so callers don't change.
 */
export const adminDb = (): ReturnType<typeof firestoreDb> => (sqlConfigured() ? (sqlDb as unknown as ReturnType<typeof firestoreDb>) : firestoreDb());
