/**
 * Firebase web config. These values are public by design (they ship to every browser);
 * access is protected by Firebase Auth and security rules, not by hiding them.
 * Environment variables override them; NEXT_PUBLIC_DEMO_MODE=1 turns accounts off for local testing.
 */
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyCqUmPuu4Sqq6Td5KhFbZmzBBcJN_3_tus",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "boutiquehotelscmo-54af2.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "boutiquehotelscmo-54af2",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "boutiquehotelscmo-54af2.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "951351802407",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:951351802407:web:2676d00d8c115cd477ac02",
};

export const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "1";
