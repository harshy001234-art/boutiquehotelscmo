"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { TemplateThumb } from "@/components/email/TemplateStudio";
import { sampleFor } from "@/lib/templateSamples";
import { Divider, GoogleButton, PasswordField, strength } from "@/components/auth/PasswordField";
import { useAuth } from "@/lib/auth";
import { VerifyEmail } from "@/components/auth/VerifyEmail";
import { authMessage } from "@/lib/firebase";
import { defaultProfile, useProfile } from "@/lib/profile";
import { setDefaultDesign } from "@/lib/store";
import { templateById } from "@/lib/templates";

const types = ["Boutique hotel", "Luxury inn", "Bed and breakfast", "Resort", "Spa resort", "Mountain lodge"];

const fan = ["harbor-letter", "willow-letter", "alpine-card"];

export default function SignupPage() {
  const [fromStays, setFromStays] = useState(false);
  useEffect(() => { try { setFromStays(new URLSearchParams(location.search).get("from") === "stays" || !!JSON.parse(localStorage.getItem("bhcmo-offer") || "null")); } catch {} }, []);
  const router = useRouter();
  const { user, loading, demo, signUp, signInWithGoogle, needsVerification, getToken } = useAuth();
  const { profile, ready, save } = useProfile(user?.uid);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [hotel, setHotel] = useState({ name: "", town: "", rooms: "", type: "Boutique hotel", website: "" });

  const [picked, setPicked] = useState<string | null>(null);
  const [plan, setPlan] = useState<"essential" | "pro" | null>(null);
  const [audit, setAudit] = useState(false);
  const [nextPage, setNextPage] = useState<string | null>(null);
  const [goWelcome, setGoWelcome] = useState(false);
  const [more, setMore] = useState(false);
  const after = plan ? `/billing?start=${plan}` : nextPage || (audit ? "/inbox" : goWelcome ? "/welcome" : "/dashboard");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const pl = q.get("plan");
    if (pl === "essential" || pl === "pro") setPlan(pl);
    if (q.get("audit")) setAudit(true);
    const n = q.get("next");
    if (n && ["/hotel-page", "/inbox", "/campaigns/journey", "/settings"].includes(n)) setNextPage(n);
    const t = q.get("template");
    if (t) { setDefaultDesign({ templateId: t, fontId: q.get("font") || undefined }); setPicked(templateById(t).name); }
  }, []);
  useEffect(() => {
    if (user && ready && profile) router.replace(after);
  }, [user, ready, profile, router, after]);

  const step = user ? 2 : 1;

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (strength(pw).score < 2 || pw.length < 8) { setErr("Please choose a password with at least 8 characters and a mix of letters and numbers."); return; }
    setBusy(true);
    try { await signUp(email.trim(), pw); } catch (x) { setErr(authMessage(x)); } finally { setBusy(false); }
  };
  const google = async () => {
    setErr(""); setBusy(true);
    try { await signInWithGoogle(); } catch (x) { setErr(authMessage(x)); } finally { setBusy(false); }
  };
  const finish = (e: React.FormEvent) => {
    e.preventDefault();
    const site = hotel.website.trim();
    if (site) setGoWelcome(true);
    save({ ...defaultProfile, name: hotel.name || defaultProfile.name, town: hotel.town || (site ? "" : defaultProfile.town), rooms: hotel.rooms || defaultProfile.rooms, type: hotel.type, address: hotel.town ? `Your street address, ${hotel.town}` : site ? "" : defaultProfile.address, signer: user?.name?.split(" ")[0] || "The team", ...(site ? { website: /^https?:\/\//i.test(site) ? site : `https://${site}` } : {}) });
    // Build and publish the hotel's free /stays page from its own website, in the background.
    if (site) getToken().then((idToken) => fetch("/api/stays", { method: "POST", keepalive: true, headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "autobuild", idToken, website: site, hints: { name: hotel.name.trim(), town: hotel.town.trim(), rooms: hotel.rooms, type: hotel.type } }) })).catch(() => undefined);
    router.push(plan ? `/billing?start=${plan}` : nextPage || (audit ? "/inbox" : site ? "/welcome" : "/dashboard"));
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexWrap: "wrap" }}>
      <section style={{ flex: "1 1 520px", padding: "32px clamp(20px,5vw,72px) 40px", display: "flex", flexDirection: "column", gap: 40 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <Logo />
          <span className="muted" style={{ fontSize: 14 }}>Have an account? <Link href={plan ? `/login?next=${encodeURIComponent(`/billing?start=${plan}`)}` : nextPage ? `/login?next=${encodeURIComponent(nextPage)}` : "/login"} style={{ fontWeight: 500, color: "var(--ink)" }}>Log in</Link></span>
        </div>
        <div style={{ width: "100%", maxWidth: 460, margin: "0 auto", display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", gap: 6 }} aria-label={`Step ${step} of 2`}>
            <span style={{ flex: 1, height: 4, borderRadius: 2, background: "var(--ink)" }} />
            <span style={{ flex: 1, height: 4, borderRadius: 2, background: step === 2 ? "var(--ink)" : "var(--line)", transition: "background-color .4s" }} />
          </div>
          {nextPage === "/hotel-page" && !plan && <p className="notice" style={{ background: "var(--mint)", color: "var(--forest)" }}>After you sign up, you&apos;ll go straight to your free hotel page on boutiquehotelscmo.com/stays.</p>}
          {audit && !plan && <p className="notice" style={{ background: "var(--mint)", color: "var(--forest)" }}>After you sign up, connect your inbox and we&apos;ll show the booking enquiries waiting in it.</p>}
          {plan && <p className="notice" style={{ background: "var(--lav)", color: "var(--iris)" }}>✦ After you sign up, you&apos;ll go straight to checkout for the <b style={{ fontWeight: 600 }}>{plan === "pro" ? "Pro" : "Essential"}</b> plan.</p>}
          {picked && <p className="notice" style={{ background: "var(--meadow)", color: "var(--forest)" }}>Your first email will use the <b style={{ fontWeight: 600 }}>{picked}</b> design.</p>}
          {demo && <p className="notice">Demo mode: Firebase keys aren&apos;t set yet, so any email and password will sign you in on this device only.</p>}
          {loading ? <span className="skel" style={{ height: 300 }} /> : needsVerification ? <VerifyEmail compact /> : step === 1 ? (
            <form key="s1" className="fade-up" onSubmit={create} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <span className="pill" style={{ background: "var(--meadow)", border: "1px solid var(--ink)", fontSize: 13, padding: "5px 12px", alignSelf: "flex-start" }}>{fromStays ? "30-day free trial · every feature" : "30-day free trial"}</span>
                <h1 style={{ fontSize: 47, lineHeight: 1 }}>Start your hotel&apos;s studio</h1>
                <p className="muted" style={{ fontSize: 17 }}>{fromStays ? "Your hotel page, Inbox, proposals and guest emails, all switched on free for 30 days. No card needed." : "Try it free for 30 days, no card needed. Your first holiday email is about five minutes away."}</p>
              </div>
              <GoogleButton onClick={google} busy={busy} />
              <Divider text="or with email" />
              <label className="field">Email<input className="input" type="email" autoComplete="email" required placeholder="maya@yourhotel.com" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              <PasswordField value={pw} onChange={setPw} meter autoComplete="new-password" />
              {err && <p className="error" role="alert">{err}</p>}
              <button type="submit" className="btn" disabled={busy} style={{ minHeight: 52 }}>{busy ? "Creating your account…" : "Create account"}</button>
              <span style={{ fontSize: 12, color: "var(--mist)", textAlign: "center", lineHeight: 1.5 }}>By continuing you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</span>
            </form>
          ) : (
            <form key="s2" className="fade-up" onSubmit={finish} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <span className="pill" style={{ background: "var(--lav)", color: "var(--iris)", fontSize: 13, padding: "5px 12px", alignSelf: "flex-start" }}>Step 2 · About your hotel</span>
                <h1 style={{ fontSize: 47, lineHeight: 1 }}>Tell us about your hotel</h1>
                <p className="muted" style={{ fontSize: 17 }}>Two details. We fill in the rest from your website.</p>
              </div>
              <label className="field">Hotel name<input className="input" required placeholder="The Willow House" value={hotel.name} onChange={(e) => setHotel({ ...hotel, name: e.target.value })} /></label>
              <label className="field">Hotel website<input className="input" inputMode="url" autoComplete="url" placeholder="willowhouse.com" value={hotel.website} onChange={(e) => setHotel({ ...hotel, website: e.target.value })} />
                <span className="muted" style={{ fontSize: 12.5, fontWeight: 400 }}>We build your free hotel page from it, with your photos and words, so travellers can find you. You can edit it any time.</span></label>
              <label className="field">Town, state or country<input className="input" required={!hotel.website.trim()} placeholder="Healdsburg, CA · Lisbon, Portugal" value={hotel.town} onChange={(e) => setHotel({ ...hotel, town: e.target.value })} />
                <span className="muted" style={{ fontSize: 12.5, fontWeight: 400 }}>{hotel.website.trim() ? "Optional: we read it from your website. Add it if you have more than one hotel." : "Needed when you have no website."}</span></label>
              {!more ? <button type="button" className="auth-link" style={{ alignSelf: "flex-start", fontSize: 13.5 }} onClick={() => setMore(true)}>+ Rooms and type of property (optional)</button> : <>
                <label className="field">Rooms<input className="input" type="number" min={1} placeholder="24" value={hotel.rooms} onChange={(e) => setHotel({ ...hotel, rooms: e.target.value })} /></label>
                <div className="field"><span>Type of property</span>
                  <div className="chips" role="group" aria-label="Type of property">{types.map((t) => <button key={t} type="button" className="chip-btn" aria-pressed={t === hotel.type} onClick={() => setHotel({ ...hotel, type: t })}>{t}</button>)}</div>
                </div>
              </>}
              <button type="submit" className="btn" style={{ minHeight: 52 }}>{hotel.website.trim() ? "Build my hotel page →" : "Open my studio →"}</button>
            </form>
          )}
        </div>
      </section>
      <aside aria-label="What you get" className="hide-sm" style={{ flex: "1 1 520px", padding: 20, position: "sticky", top: 0, height: "100vh", minHeight: 760 }}>
        <div style={{ position: "relative", height: "100%", borderRadius: 29, overflow: "hidden", background: "linear-gradient(140deg,#fbd5ef 0%,#fde9f6 30%,#e4f7f9 64%,#9fe9e4 100%)", padding: "52px 48px 44px", display: "flex", flexDirection: "column", gap: 26 }}>
          <div aria-hidden style={{ position: "absolute", width: 460, height: 460, left: -120, top: -140, borderRadius: "50%", background: "radial-gradient(circle,rgba(250,180,230,.7),rgba(250,180,230,0) 65%)", animation: "blobA 14s ease-in-out infinite" }} />
          <h2 style={{ position: "relative", fontSize: 36, lineHeight: 1.05, maxWidth: 420 }}>In five minutes you&apos;ll have</h2>
          <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 12, maxWidth: 440 }}>
            {[["A studio that sounds like you", "Your voice, colours and lettering on every email.", "var(--mint)"], ["A year of campaigns planned", "Every US holiday, plus your own dates, each with a send-by date.", "var(--lime)"], ["Your first email, ready to send", "Sent in your hotel\u2019s name, with guest replies going to you.", "var(--lav)"]].map(([t, d, bg], i) => (
              <div key={t} style={{ display: "flex", gap: 14, alignItems: "center", background: "rgba(255,255,255,.75)", borderRadius: 16, padding: "14px 16px", opacity: 0, animation: `fadeUp .5s ease forwards ${0.2 + i * 0.2}s` }}>
                <span style={{ flex: "none", width: 36, height: 36, borderRadius: "50%", background: bg, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 500 }}>{i + 1}</span>
                <span style={{ display: "flex", flexDirection: "column", gap: 2 }}><b style={{ fontWeight: 500 }}>{t}</b><span style={{ fontSize: 14, color: "var(--slate)" }}>{d}</span></span>
              </div>
            ))}
          </div>
          <div aria-hidden className="su-fan" style={{ position: "relative", flex: 1, minHeight: 330, display: "flex", justifyContent: "center", alignItems: "flex-end", pointerEvents: "none" }}>
            {fan.map((id, i) => {
              const t = templateById(id)!;
              const base = sampleFor(t).brand;
              const brand = hotel.name.trim() ? { ...base, name: hotel.name.trim(), town: hotel.town.trim() || base.town } : undefined;
              const pose = [{ r: -9, x: -150, y: 26, z: 1 }, { r: 0, x: 0, y: 0, z: 3 }, { r: 8, x: 150, y: 30, z: 2 }][i];
              return (
                <div key={id} style={{ position: "absolute", bottom: pose.y, left: "50%", zIndex: pose.z, transform: `translateX(calc(-50% + ${pose.x}px)) rotate(${pose.r}deg)`, filter: "drop-shadow(0 24px 30px rgba(43,32,35,.22))" }}>
                  <div style={{ animation: `float ${7 + i}s ease-in-out infinite ${i * 0.6}s` }}><TemplateThumb t={t} brand={brand} width={i === 1 ? 230 : 196} hideName /></div>
                </div>
              );
            })}
          </div>
          {step === 2 && <span style={{ position: "relative", textAlign: "center", fontSize: 14, color: "var(--slate)" }}>{hotel.name.trim() ? `Previewing your emails as ${hotel.name.trim()}.` : "Type your hotel's name to see it on your emails."}</span>}
        </div>
      </aside>
    </div>
  );
}
