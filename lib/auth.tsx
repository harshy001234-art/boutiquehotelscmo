"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  updateProfile,
  sendEmailVerification,
  type User,
} from "firebase/auth";
import { firebaseEnabled, getFirebaseAuth } from "./firebase";

export type AppUser = { uid: string; email: string | null; name: string | null; emailVerified?: boolean };

type AuthCtx = {
  user: AppUser | null;
  loading: boolean;
  demo: boolean;
  signUp: (email: string, password: string, name?: string) => Promise<void>;
  signIn: (email: string, password: string, remember?: boolean) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  sendLoginLink: (email: string) => Promise<void>;
  /** Finishes a sign-in link. Throws { code: "needs-email" } when opened on another device: ask for the email, then call again with it. */
  completeLinkSignIn: (url: string, email?: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  /** Firebase ID token for server calls; null in demo mode. */
  getToken: () => Promise<string | null>;
  /** Email/password accounts confirm their email before sending to guests, publishing or paying. The studio opens right away. */
  needsVerification: boolean;
  resendVerification: () => Promise<void>;
  /** Re-checks with Firebase whether the email has been confirmed. */
  checkVerified: () => Promise<boolean>;
};

const Ctx = createContext<AuthCtx | null>(null);
const DEMO_KEY = "bhcmo-demo-user";
const LINK_EMAIL_KEY = "bhcmo-link-email";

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
      async signUp(email, password, name) {
        const auth = getFirebaseAuth();
        if (!auth) return demoLogin(email, name);
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (name) await updateProfile(cred.user, { displayName: name });
        // The confirm step (6-digit code by email, or Firebase's link as a fallback) starts on the next screen.
        setUser(toApp(cred.user));
      },
      async signIn(email, password, remember = true) {
        const auth = getFirebaseAuth();
        if (!auth) return demoLogin(email);
        await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
        await signInWithEmailAndPassword(auth, email, password);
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
        const auth = getFirebaseAuth();
        if (!auth) return;
        await sendPasswordResetEmail(auth, email);
      },
      async sendLoginLink(email) {
        const auth = getFirebaseAuth();
        if (!auth) return;
        await sendSignInLinkToEmail(auth, email, { url: `${window.location.origin}/login?link=1`, handleCodeInApp: true });
        try { localStorage.setItem(LINK_EMAIL_KEY, email); } catch {}
      },
      async completeLinkSignIn(url, given) {
        const auth = getFirebaseAuth();
        if (!auth || !isSignInWithEmailLink(auth, url)) return false;
        let email: string | null = given || null;
        if (!email) try { email = localStorage.getItem(LINK_EMAIL_KEY); } catch {}
        if (!email) throw Object.assign(new Error("needs-email"), { code: "needs-email" });
        await signInWithEmailLink(auth, email, url);
        try { localStorage.removeItem(LINK_EMAIL_KEY); } catch {}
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
