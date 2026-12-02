"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { WillowArt } from "@/components/WillowArt";
import { Divider, GoogleButton, PasswordField } from "@/components/auth/PasswordField";
import { VerifyEmail } from "@/components/auth/VerifyEmail";
import { useAuth } from "@/lib/auth";
import { authMessage } from "@/lib/firebase";
import { emailTypo, isDisposable, siteFromEmail } from "@/lib/emailHints";
import { defaultProfile, useProfile } from "@/lib/profile";
import { setDefaultDesign } from "@/lib/store";
import { templateById } from "@/lib/templates";

const types = ["Boutique hotel", "Luxury inn", "Bed and breakfast", "Resort", "Spa resort", "Mountain lodge"];
const slugOf = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 40);

export default function SignupPage() {
  const [fromStays, setFromStays] = useState(false);
  useEffect(() => { try { setFromStays(new URLSearchParams(location.search).get("from") === "stays" || !!JSON.parse(localStorage.getItem("bhcmo-offer") || "null")); } catch {} }, []);
  const router = useRouter();
  const { user, loading, demo, signUp, signInWithGoogle, getToken, needsVerification } = useAuth();
  const { profile, ready, save } = useProfile(user?.uid);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [exists, setExists] = useState(false);
  const [hotel, setHotel] = useState({ name: "", town: "", rooms: "", type: "Boutique hotel", website: "" });
  const [siteGuess, setSiteGuess] = useState(false);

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
  // A work email on the hotel's own domain fills in the website, once. If they clear it, it stays clear.
  const guessed = useRef(false);
  useEffect(() => {
    if (!user?.email || guessed.current) return;
    guessed.current = true;
    const s = siteFromEmail(user.email);
    if (s) { setHotel((h) => (h.website ? h : { ...h, website: s })); setSiteGuess(true); }
  }, [user?.email]);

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
    const errs = { name: hotel.name.trim() ? undefined : "Add your hotel's name.", place: site ? (okSite ? undefined : "Enter a website like yourhotel.com") : hotel.town.trim() ? undefined : "Add your website, or your town if you don't have one." };
    setHErr(errs);
    if (errs.name || errs.place) { document.getElementById(errs.name ? "su-hotel" : site ? "su-site" : "su-town")?.focus(); return; }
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
    <div className="su">
      <section className="su-main">
        <div className="su-top">
          <Logo />
          <span className="muted" style={{ fontSize: 14 }}>Have an account? <Link href={loginHref} style={{ fontWeight: 500, color: "var(--ink)" }}>Log in</Link></span>
        </div>
        <div className="su-form">
          <ol className="su-prog" aria-label={`Step ${step} of 3`}>
            {["Account", "Confirm", "Your hotel"].map((t, i) => (
              <li key={t} className={step === i + 1 ? "now" : step > i + 1 ? "done" : ""}><span>{step > i + 1 ? "✓" : i + 1}</span>{t}</li>
            ))}
          </ol>
          {nextPage === "/hotel-page" && !plan && <p className="su-note">After you sign up, you&apos;ll go straight to your free hotel page.</p>}
          {audit && !plan && <p className="su-note">After you sign up, connect your inbox to see the booking enquiries waiting in it.</p>}
          {plan && <p className="su-note lav">After you sign up, you&apos;ll go straight to checkout for the <b>{plan === "pro" ? "Pro" : "Essential"}</b> plan.</p>}
          {picked && <p className="su-note">Your first email will use the <b>{picked}</b> design.</p>}
          {demo && <p className="notice">Demo mode: any email and password will sign you in on this device only.</p>}

          {loading ? <span className="skel" style={{ height: 360 }} /> : step === 2 ? (
            <div key="s2" className="fade-up su-verify"><VerifyEmail compact /></div>
          ) : step === 1 ? (
            <form key="s1" className="fade-up su-stack" onSubmit={create} noValidate={false}>
              <div className="su-head">
                <span className="su-badge">{fromStays ? "Free 30-day pilot · every feature" : "Free 30-day pilot"}</span>
                <h1>Start your free pilot</h1>
                <p>Every feature for 30 days on your real enquiries. No credit card.</p>
              </div>
              <GoogleButton onClick={google} busy={busy} />
              <Divider text="or use your work email" />
              <label className="field" htmlFor="su-email">Work email
                <input id="su-email" className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required placeholder="maya@yourhotel.com" value={email} onChange={(e) => { setEmail(e.target.value); setExists(false); }} />
              </label>
              {typo && <button type="button" className="su-typo" onClick={() => setEmail(typo)}>Did you mean <b>{typo}</b>?</button>}
              <PasswordField value={pw} onChange={setPw} meter autoComplete="new-password" placeholder="At least 8 characters" />
              {err && <p className="error" role="alert">{err}{exists && <> <Link href={loginHref} style={{ fontWeight: 600 }}>Log in →</Link></>}</p>}
              <button type="submit" className="btn" disabled={busy} style={{ minHeight: 52 }}>{busy ? "Creating your account…" : "Create my account"}</button>
              <span className="su-legal">By continuing you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</span>
            </form>
          ) : (
            <form key="s3" className="fade-up su-stack" onSubmit={finish} noValidate>
              <div className="su-head">
                <span className="su-badge lav">Email confirmed ✓ · last step</span>
                <h1>Tell us about your hotel</h1>
                <p>Two details. We fill in the rest from your website.</p>
              </div>
              <label className="field" htmlFor="su-hotel">Hotel name<input id="su-hotel" className="input" autoFocus autoComplete="organization" placeholder="The Willow House" aria-invalid={!!hErr.name} value={hotel.name} onChange={(e) => { setHotel({ ...hotel, name: e.target.value }); setHErr((x) => ({ ...x, name: undefined })); }} />{hErr.name && <span className="su-ferr" role="alert">{hErr.name}</span>}</label>
              <label className="field" htmlFor="su-site">Hotel website<input id="su-site" className="input" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} placeholder="willowhouse.com" aria-invalid={!!hErr.place && !!hotel.website.trim()} value={hotel.website} onChange={(e) => { setHotel({ ...hotel, website: e.target.value }); setSiteGuess(false); setHErr((x) => ({ ...x, place: undefined })); }} />{hErr.place && hotel.website.trim() && <span className="su-ferr" role="alert">{hErr.place}</span>}
                <span className="muted" style={{ fontSize: 12.5, fontWeight: 400 }}>{siteGuess ? "Filled in from your email. Change it if your website is different." : "We build your free hotel page and emails from it, with your photos and words."}</span></label>
              <label className="field" htmlFor="su-town">Town, state or country<input id="su-town" className="input" autoComplete="address-level2" placeholder="Healdsburg, CA · Lisbon, Portugal" aria-invalid={!!hErr.place && !hotel.website.trim()} value={hotel.town} onChange={(e) => { setHotel({ ...hotel, town: e.target.value }); setHErr((x) => ({ ...x, place: undefined })); }} />{hErr.place && !hotel.website.trim() && <span className="su-ferr" role="alert">{hErr.place}</span>}
                <span className="muted" style={{ fontSize: 12.5, fontWeight: 400 }}>{hotel.website.trim() ? "Optional: we read it from your website." : "Only needed if you don't have a website."}</span></label>
              {!more ? <button type="button" className="auth-link" style={{ alignSelf: "flex-start", fontSize: 13.5 }} onClick={() => setMore(true)}>+ Rooms and type of property (optional)</button> : <>
                <label className="field" htmlFor="su-rooms">Rooms<input id="su-rooms" className="input" type="number" min={1} inputMode="numeric" placeholder="24" value={hotel.rooms} onChange={(e) => setHotel({ ...hotel, rooms: e.target.value })} /></label>
                <div className="field"><span>Type of property</span>
                  <div className="chips" role="group" aria-label="Type of property">{types.map((t) => <button key={t} type="button" className="chip-btn" aria-pressed={t === hotel.type} onClick={() => setHotel({ ...hotel, type: t })}>{t}</button>)}</div>
                </div>
              </>}
              <button type="submit" className="btn" style={{ minHeight: 52 }}>Set up my studio →</button>
              <span className="su-legal">Signed in as {user?.email}. You can change any of this later.</span>
            </form>
          )}
        </div>
      </section>

      <aside className="su-aside hide-sm" aria-label="What you get">
        <div className="su-panel">
          <span className="su-glow" aria-hidden />
          <span className="su-kick">Your free pilot</span>
          <h2>Your direct-booking studio, ready in five minutes</h2>
          <ol className="su-steps">
            {[["Create your account", "30 seconds"], ["Confirm your email", "A 6-digit code keeps your trial and your guests' data yours"], ["Add your hotel", "We build your page and emails from your website"]].map(([t, d], i) => (
              <li key={t} className={i < step - 1 ? "done" : i === step - 1 ? "now" : ""}>
                <span className="su-dot">{i < step - 1 ? "✓" : i + 1}</span>
                <span><b>{t}</b><em>{d}</em></span>
              </li>
            ))}
          </ol>
          <div className="su-preview" aria-hidden>
            <div className="su-bar"><i /><i /><i /><span>boutiquehotelscmo.com/stays/hotel/{slugOf(shownName) || "your-hotel"}</span></div>
            <div className="su-art"><WillowArt color="#2a4e1c" height={150} /><span className="su-tag">Your free hotel page</span></div>
            <div className="su-card">
              <span><b>{shownName}</b><em>{[hotel.town.trim(), shownSite].filter(Boolean).join(" · ") || "Your town · yourhotel.com"}</em></span>
              <span className="su-book">Book now →</span>
            </div>
            <span className="su-toast"><i />New enquiry · 2 rooms, Dec 19–21 · <b>$1,374</b></span>
          </div>
          <ul className="su-trust">{["30 days free", "No credit card", "Cancel anytime"].map((t) => <li key={t}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>{t}</li>)}</ul>
        </div>
      </aside>
    </div>
  );
}
