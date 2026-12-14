"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { WillowArt } from "@/components/WillowArt";
import { Divider, GoogleButton, PasswordField } from "@/components/auth/PasswordField";
import { VerifyEmail } from "@/components/auth/VerifyEmail";
import { useAuth } from "@/lib/auth";
import { googleAuthMessage } from "@/lib/firebase";
import { emailTypo, isDisposable } from "@/lib/emailHints";
import { defaultProfile, useProfile } from "@/lib/profile";
import { useUiFlags } from "@/lib/ui";
import { setDefaultDesign } from "@/lib/store";
import { templateById } from "@/lib/templates";

const types = ["Boutique hotel", "Luxury inn", "Bed and breakfast", "Resort", "Spa resort", "Mountain lodge"];
const slugOf = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 40);

const stepNames = ["Account", "Verify email", "Hotel details"];
const GOOGLE_SIGNUP_EMAIL_KEY = "bhcmo-google-signup-email";
const iconPaths = { check: "m5 12 4 4L19 6", chevron: "m6 9 6 6 6-6", arrow: "M4 12h15m-6-6 6 6-6 6" };

function SignupIcon({ name, size = 16 }: { name: keyof typeof iconPaths; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={iconPaths[name]} />
    </svg>
  );
}

export default function SignupPage() {
  const router = useRouter();
  const { user, loading, demo, signIn, signInWithGoogle, needsVerification, googleRedirectError, googleRedirectPending } = useAuth();
  const { profile, ready, save } = useProfile(user?.uid);
  const ui = useUiFlags(user?.uid);
  const [setupError, setSetupError] = useState("");
  const [savingSetup, setSavingSetup] = useState(false);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [googleError, setGoogleError] = useState("");
  const [googleFallback, setGoogleFallback] = useState(false);
  const [emailSelected, setEmailSelected] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [hotel, setHotel] = useState({ name: "", town: "", rooms: "", type: "Boutique hotel", website: "" });

  const [picked, setPicked] = useState<string | null>(null);
  const [plan, setPlan] = useState<"essential" | "pro" | null>(null);
  const [audit, setAudit] = useState(false);
  const [nextPage, setNextPage] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const after = plan ? `/billing?start=${plan}` : nextPage || (audit ? "/inbox" : "/dashboard");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const pl = q.get("plan");
    if (pl === "essential" || pl === "pro") setPlan(pl);
    if (q.get("audit")) setAudit(true);
    const n = q.get("next");
    if (n && ["/hotel-page", "/inbox", "/campaigns/journey", "/settings"].includes(n)) setNextPage(n);
    const e = q.get("email");
    let redirectEmail = "";
    try {
      redirectEmail = sessionStorage.getItem(GOOGLE_SIGNUP_EMAIL_KEY) || "";
      sessionStorage.removeItem(GOOGLE_SIGNUP_EMAIL_KEY);
    } catch { /* Browser storage can be unavailable; email can still be entered manually. */ }
    if (e) setEmail(e); else if (redirectEmail) setEmail(redirectEmail);
    const t = q.get("template");
    if (t) { setDefaultDesign({ templateId: t, fontId: q.get("font") || undefined }); setPicked(templateById(t).name); }
  }, []);
  const finishing = useRef(false);
  useEffect(() => {
    if (!user || needsVerification || !ready || !profile || finishing.current || setupError) return;
    if (profile.onboarding && !ui.ready) return;
    router.replace(profile.onboarding && !ui.flags.welcomeDone ? "/welcome" : after);
  }, [user, needsVerification, ready, profile, ui.ready, ui.flags.welcomeDone, setupError, router, after]);
  const [hErr, setHErr] = useState<{ name?: string; place?: string; rooms?: string }>({});
  const setupTitle = useRef<HTMLHeadingElement>(null);

  // 1 account · 2 confirm email (6-digit code; Google accounts are already confirmed) · 3 hotel
  const step = user ? (needsVerification ? 2 : 3) : pendingEmail ? 2 : 1;
  useEffect(() => {
    if (!googleRedirectError || step !== 1) return;
    setGoogleFallback(true);
    requestAnimationFrame(() => {
      const emailField = document.getElementById("su-email");
      emailField?.scrollIntoView({ behavior: "smooth", block: "center" });
      emailField?.focus({ preventScroll: true });
    });
  }, [googleRedirectError, step]);
  useLayoutEffect(() => {
    if (step !== 3) return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    setupTitle.current?.focus({ preventScroll: true });
  }, [step]);
  useEffect(() => { if (step === 3) router.prefetch("/welcome"); }, [router, step]);
  const typo = useMemo(() => emailTypo(email), [email]);
  const loginHref = `/login?${new URLSearchParams({ ...(email ? { email: email.trim() } : {}), ...(plan ? { next: `/billing?start=${plan}` } : nextPage ? { next: nextPage } : {}) })}`;

  const create = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setEmailSelected(true);
    setErr("");
    const fields = new FormData(e.currentTarget);
    const address = String(fields.get("email") ?? "").trim().toLowerCase();
    const password = String(fields.get("password") ?? "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) { setErr("Enter a valid work email address."); return; }
    if (isDisposable(address)) { setErr("Please use your hotel or personal email. Temporary inboxes can't start a free trial."); return; }
    if ([...password].length < 8) { setErr("Use at least 8 characters for your password."); return; }
    if (password.length > 128) { setErr("Use no more than 128 characters for your password."); return; }
    if (demo) { await signIn(address, password); setPw(""); return; }
    setEmail(address);
    setPw(password);
    setGoogleFallback(false);
    setPendingEmail(address);
  };
  const google = async () => {
    setEmailSelected(false);
    setGoogleError("");
    setGoogleFallback(false);
    try {
      if (email.trim()) sessionStorage.setItem(GOOGLE_SIGNUP_EMAIL_KEY, email.trim().toLowerCase());
      else sessionStorage.removeItem(GOOGLE_SIGNUP_EMAIL_KEY);
    } catch { /* Email can still be entered manually after a failed Google attempt. */ }
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (x) {
      const message = googleAuthMessage(x);
      if (message) {
        const details = x as { email?: unknown; customData?: { email?: unknown } };
        const fallbackEmail = details.customData?.email ?? details.email;
        if (typeof fallbackEmail === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fallbackEmail.trim())) {
          setEmail(fallbackEmail.trim().toLowerCase());
        }
        setGoogleError(message);
        setGoogleFallback(true);
        requestAnimationFrame(() => {
          const emailField = document.getElementById("su-email");
          emailField?.scrollIntoView({ behavior: "smooth", block: "center" });
          emailField?.focus({ preventScroll: true });
        });
      }
    } finally {
      try {
        // Keep the email only when Firebase is about to return through a full-page redirect.
        if (!sessionStorage.getItem("bhcmo-google-redirect")) sessionStorage.removeItem(GOOGLE_SIGNUP_EMAIL_KEY);
      } catch { /* Browser storage can become unavailable. */ }
      setBusy(false);
    }
  };
  const finish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || needsVerification || !ready || finishing.current) return;
    const site = hotel.website.trim();
    const okSite = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(site);
    const roomCount = Number(hotel.rooms);
    const errs = {
      name: hotel.name.trim() ? undefined : "Enter your hotel’s name.",
      place: !site ? "Enter your hotel’s website." : okSite ? undefined : "Use a website address like yourhotel.com.",
      rooms: hotel.rooms && (!Number.isSafeInteger(roomCount) || roomCount < 1) ? "Enter a whole number of rooms." : undefined,
    };
    setHErr(errs);
    if (errs.name || errs.place) {
      document.getElementById(errs.name ? "su-hotel" : "su-site")?.focus();
      return;
    }
    if (errs.rooms) {
      setMore(true);
      requestAnimationFrame(() => document.getElementById("su-rooms")?.focus());
      return;
    }
    finishing.current = true;
    setSavingSetup(true);
    setSetupError("");
    try {
      await save({
        ...defaultProfile, name: hotel.name.trim(), town: hotel.town.trim(),
        rooms: hotel.rooms || defaultProfile.rooms, type: hotel.type,
        address: "",
        signer: user.name?.split(" ")[0] || "The team",
        website: /^https?:\/\//i.test(site) ? site : `https://${site}`,
        onboarding: { next: after },
      });
      router.replace("/welcome", { scroll: true });
    } catch {
      setSetupError("We couldn’t save your hotel details. Please try again.");
      setSavingSetup(false);
      finishing.current = false;
    }
  };

  const shownName = hotel.name.trim() || "Your hotel";
  const rawSite = hotel.website.trim().replace(/^https?:\/\/(www\.)?/i, "").replace(/\/.*$/, "");
  const shownSite = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(rawSite) ? rawSite : "";

  return (
    <div className="auth-shell">
      <AuthHeader prompt="Have an account?" href={loginHref} action="Log in" hideAction={!!user} />
      <main className={step === 3 ? "su su-setup" : step === 2 ? "su su-verification" : "su"}>
        <div className="su-form">
          <ol className="su-prog" aria-label={`Step ${step} of 3`}>
            {stepNames.map((name, index) => {
              const active = step === index + 1;
              const done = step > index + 1;
              return (
                <li key={name} aria-current={active ? "step" : undefined} className={active ? "now" : done ? "done" : undefined}>
                  <span className="su-step-mark" aria-hidden="true">{done ? <SignupIcon name="check" size={13} /> : index + 1}</span>
                  {name}{done && <span className="sr-only"> completed</span>}
                </li>
              );
            })}
          </ol>
          {nextPage === "/hotel-page" && !plan && <p className="su-note">After you sign up, you&apos;ll go straight to your free hotel page.</p>}
          {audit && !plan && <p className="su-note">After you sign up, connect your inbox to see the booking enquiries waiting in it.</p>}
          {plan && <p className="su-note lav">Next after setup: <b>{plan === "pro" ? "Pro" : "Essential"}</b> plan checkout.</p>}
          {picked && <p className="su-note">Your first email will use the <b>{picked}</b> design.</p>}
          {demo && <p className="notice">Demo mode: any email and password will sign you in on this device only.</p>}

          {step === 2 ? (
            <VerifyEmail key={user?.uid ?? pendingEmail} compact signup={!user ? {
              email: pendingEmail,
              password: pw,
              continue: async () => { await signIn(pendingEmail, pw); setPw(""); setPendingEmail(""); },
              changeEmail: () => { setPendingEmail(""); setEmail(""); setPw(""); },
              loginHref,
            } : undefined} />
          ) : step === 1 ? (
            <form key="s1" className="su-stack" method="post" onSubmit={create}
              onInput={() => { setEmailSelected(true); setErr(""); }}
              onInvalid={(event) => {
                const firstInvalid = event.currentTarget.querySelector<HTMLInputElement>("input:invalid");
                if (event.target !== firstInvalid) return;
                setEmailSelected(true);
                setErr(firstInvalid?.name === "password" ? "Enter a password with at least 8 characters." : "Enter a valid work email address.");
              }}>
              <div className="su-head">
                <h1>Start your free pilot</h1>
                <p>Try all features for 30 days. No credit card required.</p>
              </div>
              {googleFallback && <p className="error" role="alert">{googleError || googleRedirectError}</p>}
              <label className="field" htmlFor="su-email">Work email
                <input id="su-email" name="email" className="input" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={254} placeholder="you@yourhotel.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              {typo && <button type="button" className="su-typo" onClick={() => setEmail(typo)}>Did you mean <b>{typo}</b>?</button>}
              <PasswordField name="password" value={pw} onChange={setPw} meter autoComplete="new-password" placeholder="At least 8 characters" />
              {emailSelected && err && <p className="error" role="alert">{err}</p>}
              <button type="submit" className="btn" disabled={busy || loading || googleRedirectPending}>{demo ? "Create account" : "Continue with email"}</button>
              <Divider />
              <GoogleButton onClick={google} busy={busy || loading || googleRedirectPending} label={googleRedirectPending ? "Finishing Google sign-in…" : "Sign up with Google"} />
              {!googleFallback && !emailSelected && (googleError || googleRedirectError) && <p className="error" role="alert">{googleError || googleRedirectError}</p>}
              <span className="su-legal">By continuing you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</span>
            </form>
          ) : (
            <form key="s3" className="su-stack" onSubmit={finish} noValidate>
              <div className="su-head">
                <h1 ref={setupTitle} tabIndex={-1}>Set up your hotel</h1>
                <p>We’ll use your website to draft your booking page.</p>
              </div>
              <div className="field">
                <label htmlFor="su-hotel">Hotel name</label>
                <input id="su-hotel" className="input" autoComplete="organization" placeholder="The Willow House" aria-required="true" aria-invalid={!!hErr.name} aria-describedby={hErr.name ? "su-hotel-error" : undefined} value={hotel.name} onChange={(e) => { setHotel({ ...hotel, name: e.target.value }); setHErr((x) => ({ ...x, name: undefined })); }} />
                {hErr.name && <span id="su-hotel-error" className="su-ferr" role="alert">{hErr.name}</span>}
              </div>
              <div className="field">
                <label htmlFor="su-site">Hotel website</label>
                <input id="su-site" className="input" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} placeholder="willowhouse.com" aria-required="true" aria-invalid={!!hErr.place} aria-describedby={hErr.place ? "su-site-error" : undefined} value={hotel.website} onChange={(e) => { setHotel({ ...hotel, website: e.target.value }); setHErr((x) => ({ ...x, place: undefined })); }} />
                {hErr.place && <span id="su-site-error" className="su-ferr" role="alert">{hErr.place}</span>}
              </div>
              <div className="su-property">
                <button type="button" className="su-property-toggle" aria-expanded={more} aria-controls="su-property-fields" onClick={() => setMore((open) => !open)}>
                  <span>Property details <span className="su-opt">Optional</span></span>
                  <SignupIcon name="chevron" />
                </button>
                <div id="su-property-fields" className="su-property-fields" hidden={!more}>
                  <label className="field su-location" htmlFor="su-town">Location
                    <input id="su-town" className="input" autoComplete="address-level2" placeholder="City, state or country" value={hotel.town} onChange={(e) => setHotel({ ...hotel, town: e.target.value })} />
                  </label>
                  <div className="field">
                    <label htmlFor="su-rooms">Rooms</label>
                    <input id="su-rooms" className="input" type="number" min={1} inputMode="numeric" placeholder="e.g. 24" value={hotel.rooms} aria-invalid={!!hErr.rooms} aria-describedby={hErr.rooms ? "su-rooms-error" : undefined} onChange={(e) => { setHotel({ ...hotel, rooms: e.target.value }); setHErr((prev) => ({ ...prev, rooms: undefined })); }} />
                  </div>
                  <label className="field" htmlFor="su-type">Property type
                    <span className="su-select">
                      <select id="su-type" className="input" value={hotel.type} onChange={(e) => setHotel({ ...hotel, type: e.target.value })}>
                        {types.map((type) => <option key={type}>{type}</option>)}
                      </select>
                      <SignupIcon name="chevron" />
                    </span>
                  </label>
                  {hErr.rooms && <span id="su-rooms-error" className="su-ferr su-location" role="alert">{hErr.rooms}</span>}
                </div>
              </div>
              {setupError && <p className="su-ferr" role="alert">{setupError}</p>}
              <button type="submit" className="btn su-setup-submit" disabled={!ready || savingSetup}>{savingSetup ? "Saving details…" : "Set up studio"} <SignupIcon name="arrow" /></button>
            </form>
          )}
        </div>
        <aside className="su-aside" aria-labelledby="su-aside-title">
          <div className="su-panel">
            <span className="su-kick">Booking page preview</span>
            <h2 id="su-aside-title">A direct path to your rooms</h2>
            <p>Guests can see what makes your property special and follow your own booking link.</p>
            <div className="su-preview" aria-hidden>
              <div className="su-bar"><i /><i /><i /><span>boutiquehotelscmo.com/stays/hotel/{slugOf(shownName) || "your-hotel"}</span></div>
              <div className="su-art"><WillowArt color="#2a4e1c" height={110} /></div>
              <div className="su-card">
                <span><b>{shownName}</b><em>{[hotel.town.trim(), shownSite].filter(Boolean).join(" · ") || "Your town · yourhotel.com"}</em></span>
                <span className="su-book">Book now <SignupIcon name="arrow" size={12} /></span>
              </div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
