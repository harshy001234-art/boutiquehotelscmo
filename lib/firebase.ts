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
  "auth/invalid-credential": "That email and password don't match. If you signed up with Google, use Continue with Google. You can also get a sign-in link by email.",
  "auth/wrong-password": "That email and password don't match. If you signed up with Google, use Continue with Google. You can also get a sign-in link by email.",
  "auth/user-not-found": "There's no account with that email yet. Start your free pilot instead.",
  "auth/email-already-in-use": "You already have an account with this email. Log in instead.",
  "auth/invalid-email": "That doesn't look like a valid email address.",
  "auth/weak-password": "Please use a stronger password (at least 8 characters).",
  "auth/too-many-requests": "Too many attempts. Please wait a minute and try again.",
  "auth/popup-closed-by-user": "",
  "auth/cancelled-popup-request": "",
  "auth/user-cancelled": "",
  "auth/popup-blocked": "This browser blocked the Google sign-in window. Continue with email, or open this page in Chrome or Safari to use Google.",
  "auth/operation-not-supported-in-environment": "Google sign-in is unavailable in this browser. Continue with email, or open this page in Chrome or Safari.",
  "auth/web-storage-unsupported": "This browser is blocking storage needed for sign-in. Open the page in Chrome or Safari and try again.",
  "auth/operation-not-allowed": "Google sign-in is temporarily unavailable. Continue with email.",
  "auth/internal-error": "Your browser stopped the Google sign-in window from finishing. Try again, or continue with email.",
  "auth/missing-initial-state": "Your browser stopped the Google sign-in window from finishing. Try again, or continue with email.",
  "auth/web-storage-unsupported-in-iframe": "Your browser stopped the Google sign-in window from finishing. Try again, or continue with email.",
  "auth/unauthorized-domain": "Google sign-in isn't set up for this web address yet. Use your email and password instead.",
  "auth/account-exists-with-different-credential": "This email already has an account. Log in with your password or a sign-in link.",
  "auth/missing-email": "Enter your email first.",
  "auth/network-request-failed": "We couldn't reach the server. Check your connection.",
  "auth/invalid-action-code": "This link has expired or was already used. Request a new one.",
  "auth/expired-action-code": "This link has expired. Request a new one.",
};

export function authMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? "";
  if (code === "studio/email-link-request" && err instanceof Error) return err.message;
  return code in messages ? messages[code] : "Something went wrong. Please try again.";
}

export function googleAuthMessage(err: unknown): string {
  const code = (err as { code?: string })?.code;
  if (code === "auth/network-request-failed") return "We couldn’t connect to Google. You can continue with your work email and password.";
  const message = authMessage(err);
  if (message !== "Something went wrong. Please try again.") return message;
  console.warn("Google sign-in failed", typeof code === "string" && /^auth\/[a-z-]+$/.test(code) ? code : "unknown");
  // Show the code, so a screenshot of this message tells us what went wrong.
  const shown = typeof code === "string" && /^auth\/[a-z-]+$/.test(code) ? ` (${code.replace("auth/", "")})` : "";
  return `Google couldn’t complete sign-in. Try again or continue with email.${shown}`;
}
