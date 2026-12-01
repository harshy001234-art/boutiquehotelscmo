"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { realLoves } from "@/lib/loves";
import { addressProblem } from "@/lib/address";
import { useAuth } from "@/lib/auth";
import { defaultProfile, useProfile, type HotelProfile } from "@/lib/profile";
import { BrevoConnect, useBrevo } from "@/components/BrevoSend";
import { PageHeader } from "@/components/PageHeader";
import { SaveBar, useUnsaved } from "@/lib/useUnsaved";
import { TemplateEmail } from "@/components/email/TemplateEmail";
import { templateById } from "@/lib/templates";
import { sampleFor } from "@/lib/templateSamples";
import { usePhotos } from "@/lib/photos";
import { getDefaultDesign } from "@/lib/store";

const swatches: [string, string][] = [["#5b1a2b", "Burgundy"], ["#1f3b33", "Forest"], ["#23324f", "Navy"], ["#3b2f2a", "Espresso"], ["#6b4a2b", "Tan"], ["#2f4f6f", "Slate blue"]];
const emailOk = (s?: string) => !s || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
const urlOk = (s?: string) => !s || /^https?:\/\/[^\s.]+\.[^\s]{2,}/i.test(s.trim());
/** Light colours make white button text unreadable. */
const tooLight = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return false;
  const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.4;
};

/** The parts every email shares: who it's from, the footer, the hotel's own words and its colour. Previewed live in the design in use. */
export default function EmailTemplatePage() {
  const { user } = useAuth();
  const { profile, save } = useProfile(user?.uid);
  const [p, setP] = useState<HotelProfile>(profile ?? defaultProfile);
  const [saved, setSaved] = useState(false);
  const [brevo, setBrevo] = useBrevo(user?.uid);
  const [photos] = usePhotos(user?.uid);
  const [view, setView] = useState<"desktop" | "mobile">("desktop");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const synced = useRef(false);
  const def = profile?.design?.templateId ? profile.design : getDefaultDesign();
  const design = templateById(def.templateId) || templateById("willow-letter")!;
  const sample = sampleFor(design, p);
  const dirty = !!profile && JSON.stringify(p) !== JSON.stringify(profile);
  // Take the saved profile on first load and after each save, never over unsaved typing.
  useEffect(() => { if (profile && (!synced.current || !dirtyRef.current)) { setP(profile); synced.current = true; } }, [profile]);
  const dirtyRef = useRef(false); dirtyRef.current = dirty;
  useEffect(() => { if (dirty) setSaved(false); }, [dirty]);

  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const errs = { replyEmail: emailOk(p.replyEmail) ? "" : "Check the email address.", website: urlOk(p.website) ? "" : "Start with https:// and use your full homepage address.", address: addressProblem(p.address), name: p.name.trim() ? "" : "Add your hotel's name." };
  const doSave = async () => {
    const bad = Object.entries(errs).filter(([k, v]) => v && k !== "address");
    if (bad.length) { setTouched((t) => ({ ...t, ...Object.fromEntries(bad.map(([k]) => [k, true])) })); setSaveErr("Fix the highlighted fields first."); return false; }
    setSaving(true); setSaveErr("");
    try { await save({ ...p, name: p.name.trim(), website: p.website?.trim(), replyEmail: p.replyEmail?.trim() }); setSaved(true); return true; }
    catch (e) { setSaveErr((e as Error).message || "Couldn't save. Try again."); return false; } finally { setSaving(false); }
  };
  const guard = useUnsaved(dirty, doSave);
  const set = (k: keyof HotelProfile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setP({ ...p, [k]: e.target.value });
  const blur = (k: string) => () => setTouched((t) => ({ ...t, [k]: true }));
  const show = (k: keyof typeof errs) => (touched[k] || (k === "address" && !!profile)) && errs[k];
  const loves = realLoves(p.loves).split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  const custom = !swatches.some(([c]) => c.toLowerCase() === (p.color || "").toLowerCase());

  if (!profile) return (
    <div className="hs" aria-busy="true">
      <div className="hp-skh"><span className="ov-sk" style={{ width: 60, height: 12 }} /><span className="ov-sk" style={{ width: 260, height: 36 }} /></div>
      <div className="et-grid"><div className="et-form">{[280, 180, 140].map((h, i) => <span key={i} className="ov-sk" style={{ height: h, borderRadius: 16 }} />)}</div><span className="ov-sk" style={{ height: 560, borderRadius: 16 }} /></div>
    </div>
  );

  return (
    <div className="hs">
      <PageHeader kicker="Emails" title="Email template" status="Who your emails come from, the footer and your colour. Every email uses these." />
      <div className="et-grid">
        <form className="et-form" noValidate onSubmit={(e) => { e.preventDefault(); doSave(); }}>
          <section className="card et-card" aria-labelledby="et-from">
            <div className="hp-h"><h2 id="et-from">Who it&apos;s from</h2><p>Guests see this name and sign-off in every email.</p></div>
            <div className="et-two">
              <label className="field">Hotel name<input className={show("name") ? "input bad" : "input"} value={p.name} onChange={set("name")} onBlur={blur("name")} aria-invalid={!!show("name")} autoComplete="organization" />{show("name") && <span className="hp-help bad">{errs.name}</span>}</label>
              <label className="field">Town or city<input className="input" value={p.town} onChange={set("town")} placeholder="New York, NY" autoComplete="address-level2" /></label>
              <label className="field">Signed by<input className="input" value={p.signer} onChange={set("signer")} placeholder="First name" autoComplete="given-name" /></label>
              <label className="field">Their role<input className="input" value={p.signerRole} onChange={set("signerRole")} placeholder="General Manager" /></label>
            </div>
            <label className="field">Reply-to email<span className="hp-help">Guest replies and a copy of every send come here.</span>
              <input className={show("replyEmail") ? "input bad" : "input"} type="email" inputMode="email" autoComplete="email" value={p.replyEmail ?? ""} onChange={set("replyEmail")} onBlur={blur("replyEmail")} aria-invalid={!!show("replyEmail")} placeholder={user?.email ?? "you@yourhotel.com"} />
              {show("replyEmail") ? <span className="hp-help bad">{errs.replyEmail}</span> : !p.replyEmail && <span className="hp-help">Empty uses {user?.email}.</span>}
            </label>
          </section>

          <section className="card et-card" aria-labelledby="et-foot">
            <div className="hp-h"><h2 id="et-foot">Footer and links</h2><p>Shown at the bottom of every email.</p></div>
            <label className="field">Mailing address<span className="hp-help">Required by law in marketing emails (US CAN-SPAM, and similar rules elsewhere).</span>
              <input className={show("address") ? "input bad" : "input"} value={p.address} onChange={set("address")} onBlur={blur("address")} aria-invalid={!!show("address")} placeholder="221 W 23rd St, New York, NY 10011" autoComplete="street-address" />
              {show("address") && <span className="hp-help bad" role="alert">{errs.address} You can&apos;t send until it&apos;s fixed.</span>}
            </label>
            <label className="field">Website<span className="hp-help">For &quot;Visit our website&quot; in every email.</span>
              <span className="hp-urlrow">
                <input className={show("website") ? "input bad" : "input"} type="url" inputMode="url" autoComplete="url" value={p.website ?? ""} onChange={set("website")} onBlur={blur("website")} aria-invalid={!!show("website")} placeholder="https://yourhotel.com" />
                {p.website && urlOk(p.website) && <a className="ov-ghost hp-test" href={p.website.trim()} target="_blank" rel="noopener noreferrer" aria-label="Open your website in a new tab">Test ↗</a>}
              </span>
              {show("website") && <span className="hp-help bad">{errs.website}</span>}
            </label>
          </section>

          <section className="card et-card" aria-labelledby="et-words">
            <div className="hp-h hp-row"><div><h2 id="et-words">What guests love</h2><p>We use your words when we write emails. Without them we keep it general.</p></div>{loves.length > 0 && <span className="hp-count">{loves.length} detail{loves.length === 1 ? "" : "s"}</span>}</div>
            <label className="field"><span className="sr-only">What guests love</span>
              <textarea className="input" rows={3} value={realLoves(p.loves)} onChange={set("loves")} placeholder="The rooftop bar, rooms facing the river, five minutes to the station" />
              <span className="hp-help">Separate with commas. Only things that are true today.</span>
            </label>
            {loves.length > 0 && <div className="et-tags" aria-label="Details we'll use">{loves.slice(0, 8).map((l) => <span key={l} title={l}>{l}</span>)}</div>}
          </section>

          <section className="card et-card" aria-labelledby="et-col">
            <div className="hp-h"><h2 id="et-col">Brand colour</h2><p>Buttons and accents, when you switch on &quot;Use my brand colour&quot; in an email.</p></div>
            <div className="et-sw" role="radiogroup" aria-labelledby="et-col">
              {swatches.map(([c, n]) => (
                <button key={c} type="button" role="radio" aria-checked={p.color?.toLowerCase() === c} aria-label={n} title={n} className="et-dot" style={{ background: c }} onClick={() => setP({ ...p, color: c })}>
                  {p.color?.toLowerCase() === c && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5 9-10" /></svg>}
                </button>
              ))}
              <label className={custom ? "et-custom on" : "et-custom"} title="Pick any colour">
                <span className="et-dot" style={{ background: custom ? p.color : "conic-gradient(#c0392b,#f1c40f,#27ae60,#2980b9,#8e44ad,#c0392b)" }} aria-hidden>{custom && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>}</span>
                <span>Custom{custom ? <em>{p.color}</em> : null}</span>
                <input type="color" className="sr-only" value={/^#[0-9a-f]{6}$/i.test(p.color || "") ? p.color : "#1f3b33"} onChange={set("color")} aria-label="Pick a custom colour" />
              </label>
            </div>
            {tooLight(p.color) && <p className="hp-help bad" role="status">This colour is light, so white button text will be hard to read. Pick a deeper shade.</p>}
          </section>

          <section className="card et-card" aria-labelledby="et-send">
            <div className="hp-h"><h2 id="et-send">Sending</h2><p>Press Send in any email and we deliver it as {p.name || "your hotel"}. Nothing to set up.</p></div>
            <details className="more et-more">
              <summary>Send through my own Brevo account</summary>
              <div style={{ paddingTop: 10 }}><BrevoConnect value={brevo} onSave={setBrevo} defaultName={p.name} /></div>
            </details>
          </section>

          <p className="et-moved">Your own dates and when each holiday email goes out are on <Link href="/calendar" className="ov-link">Holidays &amp; dates →</Link></p>
        </form>

        <aside className="et-side" aria-label="Preview">
          <div className="et-design">
            <span><b>{design.name}</b><em>Your design · sample text, updates as you type</em></span>
            <Link href="/templates" className="btn btn-o btn-sm">Change design</Link>
          </div>
          <div className="ev-filters et-view" role="group" aria-label="Preview size">
            {(["desktop", "mobile"] as const).map((v) => <button key={v} type="button" className="ev-filter" aria-pressed={view === v} onClick={() => setView(v)}>{v === "desktop" ? "Desktop" : "Phone"}</button>)}
          </div>
          <div className="et-prev" data-lenis-prevent style={{ background: design.p.page }}>
            <div style={{ maxWidth: view === "mobile" ? 380 : 640, margin: "0 auto", transition: "max-width .35s cubic-bezier(.2,.8,.2,1)" }}>
              <TemplateEmail t={design} c={sample.content} brand={p} photos={photos} fontId={def.fontId} uid="et" />
            </div>
          </div>
        </aside>
      </div>
      <SaveBar dirty={dirty} saving={saving} saved={saved} error={saveErr} onSave={doSave} onDiscard={() => { if (profile) setP(profile); setTouched({}); setSaveErr(""); }} />
      {guard}
    </div>
  );
}
