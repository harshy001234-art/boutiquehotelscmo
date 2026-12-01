"use client";
import { useEffect, useState } from "react";
import { EmailLetter } from "@/components/EmailLetter";
import { useAuth } from "@/lib/auth";
import { defaultProfile, isRealUrl, useProfile, type HotelProfile } from "@/lib/profile";
import { sampleLetters } from "@/lib/samples";
import { defaultLeads } from "@/lib/calendar";
import { CustomOccasions } from "@/components/CustomOccasions";
import { BrevoConnect, useBrevo } from "@/components/BrevoSend";
import { PageHeader } from "@/components/PageHeader";
import { TemplateEmail } from "@/components/email/TemplateEmail";
import { templateById } from "@/lib/templates";
import { sampleFor } from "@/lib/templateSamples";
import { usePhotos } from "@/lib/photos";
import { getDefaultDesign } from "@/lib/store";

const swatches = ["#5b1a2b", "#1f3b33", "#23324f", "#3b2f2a", "#6b4a2b", "#2f4f6f"];

export default function EmailTemplatePage() {
  const { user } = useAuth();
  const { profile, save } = useProfile(user?.uid);
  const [p, setP] = useState<HotelProfile>(profile ?? defaultProfile);
  const [saved, setSaved] = useState(false);
  const [brevo, setBrevo] = useBrevo(user?.uid);
  const [photos] = usePhotos(user?.uid);
  const [def, setDef] = useState<{ templateId: string; fontId?: string }>({ templateId: "willow-letter" });
  useEffect(() => { setDef(profile?.design?.templateId ? profile.design : getDefaultDesign()); }, [profile?.design]);
  const design = templateById(def.templateId) || templateById("willow-letter")!;
  const fontId = def.fontId;
  const sample = sampleFor(design, p);
  useEffect(() => { if (profile) setP(profile); }, [profile]);
  const setKb = (patch: Partial<NonNullable<HotelProfile["kb"]>>) => setP((cur) => ({ ...cur, kb: { ...(cur.kb || {}), ...patch } }));
  const set = (k: keyof HotelProfile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setP({ ...p, [k]: e.target.value });

  return (
    <div className="hs">
      <PageHeader kicker="Emails" title="Email template" status="Your design, colours and sender. Every email you send uses these." />
    <div className="grid-2 st-grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", alignItems: "start", gap: 20 }}>
      <form onSubmit={(e) => { e.preventDefault(); save(p); setSaved(true); setTimeout(() => setSaved(false), 2000); }} className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="hp-h"><h2>Sender and voice</h2><p>Who signs your emails and how they sound.</p></div>
        <label className="field">Hotel name<input className="input" value={p.name} onChange={set("name")} required /></label>
        <div className="grid-2" style={{ gap: 12 }}>
          <label className="field">Town, state<input className="input" value={p.town} onChange={set("town")} /></label>
          <label className="field">Rooms<input className="input" type="number" value={p.rooms} onChange={set("rooms")} /></label>
        </div>
        <label className="field">What guests love<textarea className="input" rows={3} value={p.loves} onChange={set("loves")} /></label>
        <div className="grid-2" style={{ gap: 12 }}>
          <label className="field">Voice<select className="input" value={p.voice} onChange={set("voice")}>{["Warm and intimate", "Refined and formal", "Relaxed and modern", "Adventurous and outdoorsy"].map((v) => <option key={v}>{v}</option>)}</select></label>
          <label className="field">Property type<input className="input" value={p.type} onChange={set("type")} /></label>
        </div>
        <div className="grid-2" style={{ gap: 12 }}>
          <label className="field">Signed by<input className="input" value={p.signer} onChange={set("signer")} /></label>
          <label className="field">Their role<input className="input" value={p.signerRole} onChange={set("signerRole")} /></label>
        </div>
        <label className="field">Mailing address <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>Required by US law in every marketing email</span><input className="input" value={p.address} onChange={set("address")} /></label>
        <label className="field">Reply-to email <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>Guest replies and a copy of every send come here</span><input className="input" type="email" value={p.replyEmail ?? ""} onChange={set("replyEmail")} placeholder={user?.email ?? "you@yourhotel.com"} /></label>
        <label className="field">Website <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>Your homepage, for &quot;Visit our website&quot; in every email</span><input className="input" type="url" value={p.website ?? ""} onChange={set("website")} placeholder="https://yourhotel.com" /></label>
        <div className="field"><span>Brand colour</span>
          <div className="chips">{swatches.map((c) => <button key={c} type="button" aria-label={c} aria-pressed={p.color === c} onClick={() => setP({ ...p, color: c })} style={{ width: 40, height: 40, borderRadius: "50%", background: c, border: 0, cursor: "pointer", boxShadow: p.color === c ? "0 0 0 3px #fff, 0 0 0 5px var(--ink)" : "none" }} />)}
            <input type="color" aria-label="Custom colour" value={p.color} onChange={set("color")} style={{ width: 40, height: 40, border: 0, background: "none", padding: 0, cursor: "pointer" }} /></div>
        </div>
        <div style={{ borderTop: "1px solid #f0eee8", paddingTop: 16, display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={{ fontSize: 15, fontWeight: 500 }}>Your own dates</span>
          <p className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>Anniversaries, local festivals, harvest weekends: add them and they show up on your calendar and dashboard with a send date.</p>
          <CustomOccasions value={p.customOccasions || []} onChange={(list) => { const next = { ...p, customOccasions: list }; setP(next); save(next); }} />
        </div>
        <details className="more" style={{ borderTop: "1px solid #f0eee8", paddingTop: 16 }}>
          <summary>When to send each email</summary>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 12 }}>
            <p className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>How many days before each occasion your email should go out. Your dashboard and calendar show &quot;Send by&quot; with this date. If your guests book late, use fewer days; if they plan far ahead, use more.</p>
            {defaultLeads().map(({ name, lead }) => {
              const v = p.leadDays?.[name];
              const changed = typeof v === "number" && v !== lead;
              const setLead = (n: number | null) => { const next = { ...(p.leadDays || {}) }; if (n === null || n === lead) delete next[name]; else next[name] = n; setP({ ...p, leadDays: next }); };
              return (
                <div key={name} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14 }}>
                  <span style={{ flex: 1, minWidth: 0 }}>{name}</span>
                  <input className="input" type="number" min={0} max={120} aria-label={`Days before ${name}`} value={v ?? lead} onChange={(e) => { const n = Math.round(Number(e.target.value)); if (e.target.value !== "" && n >= 0 && n <= 120) setLead(n); }} style={{ width: 76, minHeight: 40, padding: "0 10px" }} />
                  <span className="muted" style={{ width: 82, fontSize: 13 }}>days before</span>
                  <button type="button" onClick={() => setLead(null)} disabled={!changed} style={{ width: 44, border: 0, background: "none", padding: 0, fontSize: 12, textDecoration: changed ? "underline" : "none", color: changed ? "var(--lichen)" : "transparent", cursor: changed ? "pointer" : "default" }}>Reset</button>
                </div>
              );
            })}
          </div>
        </details>
        <div style={{ borderTop: "1px solid #f0eee8", paddingTop: 20, marginTop: 4, display: "flex", flexDirection: "column", gap: 12 }}>
          <span className="label">Sending</span>
          <h2 style={{ fontSize: 24 }}>Emails are sent for you</h2>
          <p className="muted" style={{ fontSize: 14 }}>Press Send in any email and we deliver it as {p.name || "your hotel"}. Guest replies and a copy of every send go to your reply-to email above. Nothing to set up.</p>
          <details className="more">
            <summary>Advanced: send through my own Brevo account</summary>
            <div style={{ paddingTop: 10 }}><BrevoConnect value={brevo} onSave={setBrevo} defaultName={p.name} /></div>
          </details>
        </div>
      </form>
      <div style={{ position: "sticky", top: 20, display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="et-design">
          <span><b>{design.name}</b><em>Your design · updates as you type</em></span>
          <a href="/templates" className="btn btn-o btn-sm">Change design</a>
        </div>
        <div className="et-prev" style={{ background: design.p.page }}><TemplateEmail t={design} c={sample.content} brand={p} photos={photos} fontId={fontId} uid="et" /></div>
      </div>
    </div>
      <div className="jr-bar"><span className="jr-note">{saved ? <span className="jr-ok">Saved</span> : "Changes apply to new replies and emails."}</span><button type="button" className="btn btn-sm" onClick={() => { save(p); setSaved(true); setTimeout(() => setSaved(false), 2000); }}>Save</button></div>
    </div>
  );
}
