import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** True when Firebase keys are present. Without them the app runs in demo mode. */
export const firebaseEnabled = Boolean(config.apiKey && config.authDomain && config.projectId);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

export function getFirebaseAuth(): Auth | null {
  if (!firebaseEnabled || typeof window === "undefined") return null;
  if (!auth) {
    app = getApps()[0] ?? initializeApp(config);
    auth = getAuth(app);
  }
  return auth;
}

const messages: Record<string, string> = {
  "auth/invalid-credential": "That email and password don't match. Try again or reset your password.",
  "auth/wrong-password": "That email and password don't match. Try again or reset your password.",
  "auth/user-not-found": "There's no account with that email yet.",
  "auth/email-already-in-use": "An account with this email already exists. Try logging in.",
  "auth/invalid-email": "That doesn't look like a valid email address.",
  "auth/weak-password": "Please use a stronger password (at least 8 characters).",
  "auth/too-many-requests": "Too many attempts. Please wait a minute and try again.",
  "auth/popup-closed-by-user": "The Google window was closed before signing in.",
  "auth/network-request-failed": "We couldn't reach the server. Check your connection.",
  "auth/invalid-action-code": "This link has expired or was already used. Request a new one.",
};

export function authMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? "";
  return messages[code] ?? "Something went wrong. Please try again.";
}
