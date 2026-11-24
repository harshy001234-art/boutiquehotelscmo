import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

import { demoMode, firebaseConfig as config } from "./firebaseConfig";

/** Real accounts are on unless NEXT_PUBLIC_DEMO_MODE=1 (local testing). */
export const firebaseEnabled = !demoMode && Boolean(config.apiKey && config.authDomain && config.projectId);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (!firebaseEnabled || typeof window === "undefined") return null;
  if (!app) app = getApps()[0] ?? initializeApp(config);
  return app;
}

export function getFirebaseAuth(): Auth | null {
  if (!firebaseEnabled || typeof window === "undefined") return null;
  if (!auth) {
    auth = getAuth(getFirebaseApp()!);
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
