/**
 * Firebase web config. These values are public by design (they ship to every browser);
 * access is protected by Firebase Auth and security rules, not by hiding them.
 * Environment variables override them; NEXT_PUBLIC_DEMO_MODE=1 turns accounts off for local testing.
 */
/** On our own domains, Google sign-in runs through /__/auth on the same site (proxied to Firebase in
 *  next.config.mjs). Browsers block the cross-site storage a *.firebaseapp.com sign-in window needs.
 *  Each host here needs https://<host>/__/auth/handler as a redirect URI on the Google OAuth client. */
export const OWN_HOSTS = ["boutiquehotelscmo.com", "www.boutiquehotelscmo.com"];
export function firebaseAuthDomain(hostname = ""): string {
  // On production domains, keep Firebase's OAuth handler same-origin. A legacy
  // NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN value in hosting env must not send browsers
  // back to firebaseapp.com, where privacy protections can block redirect storage.
  if (OWN_HOSTS.includes(hostname)) return hostname;
  return process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "boutiquehotelscmo-54af2.firebaseapp.com";
}

export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyCqUmPuu4Sqq6Td5KhFbZmzBBcJN_3_tus",
  authDomain: firebaseAuthDomain(typeof window === "undefined" ? undefined : window.location.hostname),
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "boutiquehotelscmo-54af2",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "boutiquehotelscmo-54af2.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "951351802407",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:951351802407:web:2676d00d8c115cd477ac02",
};

export const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "1";
