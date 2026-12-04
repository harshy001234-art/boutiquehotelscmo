"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { WillowArt } from "@/components/WillowArt";
import { Divider, GoogleButton, PasswordField } from "@/components/auth/PasswordField";
import { VerifyEmail } from "@/components/auth/VerifyEmail";
import { useAuth } from "@/lib/auth";
import { authMessage } from "@/lib/firebase";
import { emailTypo, isDisposable } from "@/lib/emailHints";
import { defaultProfile, useProfile } from "@/lib/profile";
import { setDefaultDesign } from "@/lib/store";
import { templateById } from "@/lib/templates";

const types = ["Boutique hotel", "Luxury inn", "Bed and breakfast", "Resort", "Spa resort", "Mountain lodge"];
const slugOf = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 40);

export default function SignupPage() {
  const router = useRouter();
  const { user, loading, demo, signUp, signInWithGoogle, getToken, needsVerification } = useAuth();
  const { profile, ready, save } = useProfile(user?.uid);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [exists, setExists] = useState(false);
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
    const e = q.get("email"); if (e) setEmail(e);
    const t = q.get("template");
    if (t) { setDefaultDesign({ templateId: t, fontId: q.get("font") || undefined }); setPicked(templateById(t).name); }
  }, []);
  // Returning hotels (they already have a profile) go straight on. Not while this page is saving a new one:
  // that hands over to the setup screen instead.
  const finishing = useRef(false);
  useEffect(() => { if (user && ready && profile && !finishing.current) router.replace(after); }, [user, ready, profile, router, after]);
  const [hErr, setHErr] = useState<{ name?: string; place?: string }>({});

  // 1 account · 2 confirm email (6-digit code; Google accounts are already confirmed) · 3 hotel
  const step = !user ? 1 : needsVerification ? 2 : 3;
  const typo = useMemo(() => emailTypo(email), [email]);
  const loginHref = `/login?${new URLSearchParams({ ...(email ? { email: email.trim() } : {}), ...(plan ? { next: `/billing?start=${plan}` } : nextPage ? { next: nextPage } : {}) })}`;

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(""); setExists(false);
    if (isDisposable(email)) { setErr("Please use your hotel or personal email. Temporary inboxes can't start a free trial."); return; }
    if ([...pw].length < 8) { setErr("Use at least 8 characters for your password."); return; }
    setBusy(true);
    try { await signUp(email.trim(), pw); }
    catch (x) { const code = (x as { code?: string }).code; if (code === "auth/email-already-in-use") setExists(true); setErr(authMessage(x)); }
    finally { setBusy(false); }
  };
  const google = async () => {
    setErr(""); setExists(false); setBusy(true);
    try { await signInWithGoogle(); } catch (x) { setErr(authMessage(x)); } finally { setBusy(false); }
  };
  const finish = (e: React.FormEvent) => {
    e.preventDefault();
    const site = hotel.website.trim();
    const okSite = /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(site);
    const errs = { name: hotel.name.trim() ? undefined : "Enter your hotel's name.", place: !site ? "Enter your hotel's website." : okSite ? undefined : "Enter a website like yourhotel.com" };
    setHErr(errs);
    if (errs.name || errs.place) { document.getElementById(errs.name ? "su-hotel" : "su-site")?.focus(); return; }
    finishing.current = true;
    save({ ...defaultProfile, name: hotel.name || defaultProfile.name, town: hotel.town || (site ? "" : defaultProfile.town), rooms: hotel.rooms || defaultProfile.rooms, type: hotel.type, address: hotel.town ? `Your street address, ${hotel.town}` : site ? "" : defaultProfile.address, signer: user?.name?.split(" ")[0] || "The team", ...(site ? { website: /^https?:\/\//i.test(site) ? site : `https://${site}` } : {}) });
    // Build the hotel's free /stays page from its own website, in the background.
    if (site) getToken().then((idToken) => fetch("/api/stays", { method: "POST", keepalive: true, headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "autobuild", idToken, website: site, hints: { name: hotel.name.trim(), town: hotel.town.trim(), rooms: hotel.rooms, type: hotel.type } }) })).catch(() => undefined);
    // Always through the setup screen, so the hotel sees its page and studio being prepared.
    router.push(plan ? `/billing?start=${plan}` : nextPage || (audit ? "/inbox" : "/welcome"));
  };

  const shownName = hotel.name.trim() || "Your hotel";
  const rawSite = hotel.website.trim().replace(/^https?:\/\/(www\.)?/i, "").replace(/\/.*$/, "");
  const shownSite = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(rawSite) ? rawSite : "";

  return (
    <div className="auth-shell">
      <AuthHeader prompt="Have an account?" href={loginHref} action="Log in" />
      <main className="su">
        <div className="su-form">
          <ol className="su-prog" aria-label={`Step ${step} of 3`}>
            {["Account", "Confirm", "Your hotel"].map((t, i) => (
              <li key={t} aria-current={step === i + 1 ? "step" : undefined} className={step === i + 1 ? "now" : step > i + 1 ? "done" : ""}><span>{step > i + 1 ? "✓" : i + 1}</span>{t}</li>
            ))}
          </ol>
          {nextPage === "/hotel-page" && !plan && <p className="su-note">After you sign up, you&apos;ll go straight to your free hotel page.</p>}
          {audit && !plan && <p className="su-note">After you sign up, connect your inbox to see the booking enquiries waiting in it.</p>}
          {plan && <p className="su-note lav">Next after setup: <b>{plan === "pro" ? "Pro" : "Essential"}</b> plan checkout.</p>}
          {picked && <p className="su-note">Your first email will use the <b>{picked}</b> design.</p>}
          {demo && <p className="notice">Demo mode: any email and password will sign you in on this device only.</p>}

          {step === 2 ? (
            <div key="s2" className="su-verify"><VerifyEmail compact /></div>
          ) : step === 1 ? (
            <form key="s1" className="su-stack" onSubmit={create} noValidate={false}>
              <div className="su-head">
                <h1>Start your free pilot</h1>
                <p>Try all features for 30 days. No credit card required.</p>
              </div>
              <label className="field" htmlFor="su-email">Work email
                <input id="su-email" className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required placeholder="you@yourhotel.com" value={email} onChange={(e) => { setEmail(e.target.value); setExists(false); }} />
              </label>
              {typo && <button type="button" className="su-typo" onClick={() => setEmail(typo)}>Did you mean <b>{typo}</b>?</button>}
              <PasswordField value={pw} onChange={setPw} meter autoComplete="new-password" placeholder="At least 8 characters" />
              {err && <p className="error" role="alert">{err}{exists && <> <Link href={loginHref} style={{ fontWeight: 600 }}>Log in →</Link></>}</p>}
              <button type="submit" className="btn" disabled={busy || loading}>{busy ? "Creating your account…" : "Create account"}</button>
              <Divider />
              <GoogleButton onClick={google} busy={busy || loading} label="Sign up with Google" />
              <span className="su-legal">By continuing you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</span>
            </form>
          ) : (
            <form key="s3" className="su-stack" onSubmit={finish} noValidate>
              <div className="su-head">
                <span className="su-badge lav">Email confirmed ✓ · last step</span>
                <h1>Tell us about your hotel</h1>
                <p>Your hotel&apos;s name and website. We fill in the rest.</p>
              </div>
              <div className="field">
                <label htmlFor="su-hotel">Hotel name</label>
                <input id="su-hotel" className="input" autoFocus autoComplete="organization" placeholder="The Willow House" aria-required="true" aria-invalid={!!hErr.name} aria-describedby={hErr.name ? "su-hotel-error" : undefined} value={hotel.name} onChange={(e) => { setHotel({ ...hotel, name: e.target.value }); setHErr((x) => ({ ...x, name: undefined })); }} />
                {hErr.name && <span id="su-hotel-error" className="su-ferr" role="alert">{hErr.name}</span>}
              </div>
              <div className="field">
                <label htmlFor="su-site">Hotel website</label>
                <input id="su-site" className="input" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} placeholder="willowhouse.com" aria-required="true" aria-invalid={!!hErr.place} aria-describedby="su-site-help" value={hotel.website} onChange={(e) => { setHotel({ ...hotel, website: e.target.value }); setHErr((x) => ({ ...x, place: undefined })); }} />
                {hErr.place ? <span id="su-site-help" className="su-ferr" role="alert">{hErr.place}</span> : <span id="su-site-help" className="su-field-help">We build your free hotel page and emails from it, with your photos and words.</span>}
              </div>
              <div className="field">
                <label htmlFor="su-town">Town, state or country <span className="su-opt">Optional</span></label>
                <input id="su-town" className="input" autoComplete="address-level2" placeholder="Healdsburg, CA · Lisbon, Portugal" aria-describedby="su-town-help" value={hotel.town} onChange={(e) => setHotel({ ...hotel, town: e.target.value })} />
                <span id="su-town-help" className="su-field-help">We read it from your website if you leave it blank.</span>
              </div>
              <div className="su-property">
                <button type="button" className="su-property-toggle" aria-expanded={more} aria-controls="su-property-fields" onClick={() => setMore((open) => !open)}>
                  <span>Rooms and property type <span className="su-opt">Optional</span></span>
                  <span aria-hidden="true">{more ? "−" : "+"}</span>
                </button>
                <div id="su-property-fields" className="su-property-fields" hidden={!more}>
                  <label className="field" htmlFor="su-rooms">Rooms<input id="su-rooms" className="input" type="number" min={1} inputMode="numeric" placeholder="24" value={hotel.rooms} onChange={(e) => setHotel({ ...hotel, rooms: e.target.value })} /></label>
                  <div className="field"><span>Type of property</span>
                    <div className="chips" role="group" aria-label="Type of property">{types.map((t) => <button key={t} type="button" className="chip-btn" aria-pressed={t === hotel.type} onClick={() => setHotel({ ...hotel, type: t })}>{t}</button>)}</div>
                  </div>
                </div>
              </div>
              <button type="submit" className="btn">Set up my studio</button>
              <span className="su-legal">Signed in as {user?.email}. You can change any of this later.</span>
            </form>
          )}
        </div>
        <aside className="su-aside" aria-labelledby="su-aside-title">
          <div className="su-panel">
            <span className="su-kick">Included in your pilot</span>
            <h2 id="su-aside-title">A booking page for your hotel</h2>
            <p>Send us your hotel’s name and website during setup. We’ll use them to build your page.</p>
            <div className="su-preview" aria-hidden>
              <div className="su-bar"><i /><i /><i /><span>boutiquehotelscmo.com/stays/hotel/{slugOf(shownName) || "your-hotel"}</span></div>
              <div className="su-art"><WillowArt color="#2a4e1c" height={110} /><span className="su-tag">Example hotel page</span></div>
              <div className="su-card">
                <span><b>{shownName}</b><em>{[hotel.town.trim(), shownSite].filter(Boolean).join(" · ") || "Your town · yourhotel.com"}</em></span>
                <span className="su-book">Book now →</span>
              </div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
