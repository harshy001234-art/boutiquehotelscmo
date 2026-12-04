"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  GoogleAuthProvider,
  isSignInWithEmailLink,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  sendEmailVerification,
  type User,
} from "firebase/auth";
import { firebaseEnabled, getFirebaseAuth } from "./firebase";
import { emailLinkCode } from "./authLinks";

export type AppUser = { uid: string; email: string | null; name: string | null; emailVerified?: boolean };

type AuthCtx = {
  user: AppUser | null;
  loading: boolean;
  demo: boolean;
  signIn: (email: string, password: string, remember?: boolean) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  sendLoginLink: (email: string, next?: string) => Promise<void>;
  completeLinkSignIn: (url: string, email?: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  /** Firebase ID token for server calls; null in demo mode. */
  getToken: () => Promise<string | null>;
  /** Email/password accounts must confirm their email with a 6-digit code before using the studio. */
  needsVerification: boolean;
  resendVerification: () => Promise<void>;
  /** Re-checks with Firebase whether the email has been confirmed. */
  checkVerified: () => Promise<boolean>;
};

const Ctx = createContext<AuthCtx | null>(null);
const DEMO_KEY = "bhcmo-demo-user";
const LINK_EMAIL_KEY = "bhcmo-link-email";

export function rememberedLinkEmail() {
  try { return localStorage.getItem(LINK_EMAIL_KEY) || ""; } catch { return ""; }
}

export function isLoginEmailLink(url: string) {
  const auth = getFirebaseAuth();
  return !!auth && (!!emailLinkCode(url) || isSignInWithEmailLink(auth, url));
}

async function requestEmailLink(kind: "reset" | "magic", email: string, next?: string) {
  if (!getFirebaseAuth()) return;
  const response = await fetch("/api/auth/email-link", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ kind, email, next }), signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw Object.assign(new Error(body?.error || "We couldn’t request an email link. Please try again."), { code: "studio/email-link-request" });
  }
}

function readDemo(): AppUser | null {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    return raw ? (JSON.parse(raw) as AppUser) : null;
  } catch {
    return null;
  }
}

const toApp = (u: User): AppUser => ({ uid: u.uid, email: u.email, name: u.displayName, emailVerified: u.emailVerified });
const verifyUrl = () => ({ url: `${window.location.origin}/dashboard` });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setUser(readDemo());
      setLoading(false);
      return;
    }
    // Never leave pages stuck on "loading" if the auth check is slow (e.g. blocked storage).
    const slow = setTimeout(() => {
      const u = auth.currentUser;
      setUser(u ? toApp(u) : null);
      setLoading(false);
    }, 4000);
    const off = onAuthStateChanged(auth, (u) => {
      clearTimeout(slow);
      setUser(u ? toApp(u) : null);
      setLoading(false);
    }, () => { clearTimeout(slow); setLoading(false); });
    return () => { clearTimeout(slow); off(); };
  }, []);

  const value = useMemo<AuthCtx>(() => {
    const demoLogin = (email: string, name?: string) => {
      const u = { uid: "demo", email, name: name ?? null };
      try { localStorage.setItem(DEMO_KEY, JSON.stringify(u)); } catch {}
      setUser(u);
    };
    return {
      user,
      loading,
      demo: !firebaseEnabled,
      async signIn(email, password, remember = true) {
        const auth = getFirebaseAuth();
        if (!auth) return demoLogin(email);
        await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
        const credential = await signInWithEmailAndPassword(auth, email, password);
        setUser(toApp(credential.user));
      },
      async signInWithGoogle() {
        const auth = getFirebaseAuth();
        if (!auth) return demoLogin("demo@google.com", "Demo user");
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        try { await signInWithPopup(auth, provider); }
        catch (e) {
          const code = (e as { code?: string }).code || "";
          // Popups blocked (some phones, in-app browsers, strict settings): use a full-page redirect instead.
          if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-environment" || code === "auth/web-storage-unsupported") { await signInWithRedirect(auth, provider); return; }
          throw e;
        }
      },
      async resetPassword(email) {
        await requestEmailLink("reset", email);
      },
      async sendLoginLink(email, next) {
        await requestEmailLink("magic", email, next);
        try { localStorage.setItem(LINK_EMAIL_KEY, email); } catch {}
      },
      async completeLinkSignIn(url, given) {
        const auth = getFirebaseAuth();
        if (!auth || !isLoginEmailLink(url)) return false;
        const email = given || rememberedLinkEmail();
        if (!email) throw Object.assign(new Error("needs-email"), { code: "needs-email" });
        const code = emailLinkCode(url);
        const action = code ? new URLSearchParams({ apiKey: auth.config.apiKey, mode: "signIn", oobCode: code }) : null;
        const credential = await signInWithEmailLink(auth, email, action ? `${new URL(url).origin}/login?${action}` : url);
        try { localStorage.removeItem(LINK_EMAIL_KEY); } catch {}
        setUser(toApp(credential.user));
        return true;
      },
      needsVerification: !!user && !!firebaseEnabled && user.emailVerified === false,
      async resendVerification() {
        const u = getFirebaseAuth()?.currentUser;
        if (u && !u.emailVerified) await sendEmailVerification(u, verifyUrl());
      },
      async checkVerified() {
        const u = getFirebaseAuth()?.currentUser;
        if (!u) return false;
        await u.reload();
        if (u.emailVerified) { await u.getIdToken(true); setUser(toApp(u)); }
        return u.emailVerified;
      },
      async getToken() {
        const auth = getFirebaseAuth();
        return auth?.currentUser ? auth.currentUser.getIdToken() : null;
      },
      async signOut() {
        const auth = getFirebaseAuth();
        if (!auth) {
          try { localStorage.removeItem(DEMO_KEY); } catch {}
          setUser(null);
          return;
        }
        await fbSignOut(auth);
      },
    };
  }, [user, loading]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
