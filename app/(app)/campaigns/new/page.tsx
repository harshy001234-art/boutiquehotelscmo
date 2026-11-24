"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { LetterContent } from "@/components/EmailLetter";
import { PhotoEditor } from "@/components/email/PhotoEditor";
import { TemplateEmail } from "@/components/email/TemplateEmail";
import { TemplateStudio, TemplateThumb } from "@/components/email/TemplateStudio";
import { TextEditor } from "@/components/email/TextEditor";
import { BrevoSend } from "@/components/BrevoSend";
import { useAuth } from "@/lib/auth";
import { evergreen, upcoming } from "@/lib/calendar";
import { emailText } from "@/lib/emailHtml";
import { usePhotos } from "@/lib/photos";
import { useProfile } from "@/lib/profile";
import { writeEmail } from "@/lib/writer";
import { getDefaultDesign, useCampaigns, useGuests } from "@/lib/store";
import { exportTemplateHtml } from "@/lib/templateExport";
import { fonts, photoSlots, templateById, type Design } from "@/lib/templates";

const audiences = ["Past guests", "VIP and repeat guests", "Guests who booked via OTAs", "Lapsed guests (12+ months)", "Newsletter subscribers"];
const voices = ["Warm and intimate", "Refined and formal", "Relaxed and modern", "Adventurous and outdoorsy"];

function Composer() {
  const params = useSearchParams();
  const { user } = useAuth();
  const { profile } = useProfile(user?.uid);
  const [guests] = useGuests(user?.uid);
  const [campaigns, saveCampaigns] = useCampaigns(user?.uid);
  const [photos, setPhotos] = usePhotos(user?.uid);
  const occasions = useMemo(() => [...new Set([...upcoming().map((o) => o.name), ...evergreen])], []);

  const [occasion, setOccasion] = useState(params.get("occasion") || occasions[0]);
  const [audience, setAudience] = useState(audiences[0]);
  const [offer, setOffer] = useState("Stay 3 nights, first dinner on us");
  const [voice, setVoice] = useState(profile?.voice ?? voices[0]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [pick, setPick] = useState(0);
  const [content, setContent] = useState<LetterContent | null>(null);
  const [variant, setVariant] = useState(0);
  const [edited, setEdited] = useState(false);
  const [design, setDesign] = useState<Design>({ templateId: "willow-letter" });
  const [picker, setPicker] = useState(false);
  const [sending, setSending] = useState(false);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [baked, setBaked] = useState<Record<string, string> | null>(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [view, setView] = useState<"desktop" | "mobile">("desktop");
  const [draftId, setDraftId] = useState<string | null>(params.get("draft"));

  useEffect(() => {
    const t = params.get("template");
    setDesign(t ? { templateId: t, fontId: params.get("font") || undefined } : getDefaultDesign());
  }, [params]);
  useEffect(() => {
    const id = params.get("draft");
    const d = id && campaigns.find((c) => c.id === id);
    if (d) { setOccasion(d.occasion); setAudience(d.audience); setSubjects(d.subjects); setContent(d.content); setPick(Math.max(0, d.subjects.indexOf(d.subject))); setEdited(true); if (d.design) setDesign(d.design); }
  }, [params, campaigns]);
  useEffect(() => {
    if (!profile || edited || params.get("draft")) return;
    const r = writeEmail({ hotel: profile, occasion, audience, offer, voice }, variant);
    setSubjects(r.subjects); setContent(r.content); setPick(0); setBaked(null);
  }, [profile, occasion, audience, offer, voice, variant, edited, params]);
  useEffect(() => {
    document.body.style.overflow = picker ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [picker]);

  if (!profile || !content) return null;
  const t = templateById(design.templateId);
  const shownSubjects = subjects;
  const letter = { ...content, subject: subjects[pick] ?? content.subject };
  const accent = design.accent;
  const flash = (m: string) => { setNote(m); if (noteTimer.current) clearTimeout(noteTimer.current); noteTimer.current = setTimeout(() => setNote(""), m.length > 60 ? 8000 : 2600); };
  const editPhotos = (p: typeof photos) => { if (!setPhotos(p)) flash("This browser is out of space for more photos. Remove one and try again."); setBaked(null); };

  const editText = (c: LetterContent) => {
    setSubjects(subjects.map((x, i) => (i === pick ? c.subject : x)));
    setContent(c); setEdited(true); setBaked(null);
  };
  const write = () => {
    setBusy(true); setErr("");
    setTimeout(() => { setEdited(false); setVariant((v) => v + 1); setBusy(false); flash("New version written. Your edits were replaced."); }, 350);
  };
  const copy = async (text: string, label: string) => {
    try { await navigator.clipboard.writeText(text); flash(`${label} copied`); } catch { flash("Copy failed. Select and copy manually."); }
  };
  const prepareHtml = async () => {
    const r = await exportTemplateHtml({ t, c: letter, brand: profile, fontId: design.fontId, accent, photos, bookingUrl: profile.bookingUrl });
    setBaked(r.baked);
    return r.html;
  };
  const copyHtml = async () => {
    setExporting(true);
    try {
      const { html, baked } = await exportTemplateHtml({ t, c: letter, brand: profile, fontId: design.fontId, accent, photos, bookingUrl: profile.bookingUrl });
      setBaked(baked);
      await copy(html, "Email HTML");
    } catch (e) { flash(`Could not prepare the email: ${(e as Error).message}`); } finally { setExporting(false); }
  };
  const downloadImages = () => {
    Object.values(baked ?? {}).forEach((src, i) => { const a = document.createElement("a"); a.href = src; a.download = `${profile.name.replace(/\W+/g, "-").toLowerCase()}-photo-${i + 1}.jpg`; a.click(); });
  };
  const save = () => {
    const id = draftId ?? crypto.randomUUID();
    const rest = campaigns.filter((c) => c.id !== id);
    saveCampaigns([...rest, { id, occasion, audience, subject: letter.subject, subjects, content: letter, design, savedAt: new Date().toISOString() }]);
    setDraftId(id); flash("Draft saved");
  };
  const checks = [
    ["Unsubscribe link included", true],
    ["Mailing address in footer", !!profile.address && !profile.address.startsWith("Your street")],
    ["Subject under 50 characters", letter.subject.length <= 50],
    ["Booking link set", /^https:\/\//.test(profile.bookingUrl)],
    ["Your own photo added", photos.length > 0],
  ] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      <section style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span className="label">New email{draftId ? " · Draft" : ""}</span>
          <h1 style={{ fontSize: "clamp(34px,4vw,48px)", lineHeight: 1 }}>{occasion}</h1>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-o" onClick={save}>Save draft</button>
          <button type="button" className="btn" onClick={copyHtml} disabled={exporting}>{exporting ? "Preparing…" : "Copy HTML"}</button>
        </div>
      </section>
      {note && <p className="notice fade-up" role="status">{note}</p>}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
        <div style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: 16 }}>
          <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
            <h2 style={{ fontSize: 20 }}>Brief</h2>
            <label className="field">Occasion<select className="input" value={occasion} onChange={(e) => setOccasion(e.target.value)}>{occasions.map((o) => <option key={o}>{o}</option>)}</select></label>
            <label className="field">Send to<select className="input" value={audience} onChange={(e) => setAudience(e.target.value)}>{audiences.map((a) => <option key={a}>{a}</option>)}</select></label>
            <label className="field">Offer or news<textarea className="input" rows={3} value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="Leave empty to lead with an experience" /></label>
            <label className="field">Voice<select className="input" value={voice} onChange={(e) => setVoice(e.target.value)}>{voices.map((v) => <option key={v}>{v}</option>)}</select></label>
            {err && <p className="error" role="alert">{err}</p>}
            <button type="button" className="btn" onClick={write} disabled={busy} style={{ minHeight: 52 }}>{busy ? "Writing…" : "✦ Write a new version"}</button>
          </section>

          <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
            <h2 style={{ fontSize: 20 }}>Design</h2>
            <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
              <TemplateThumb t={t} photos={photos} brand={profile} fontId={design.fontId} width={86} onClick={() => setPicker(true)} />
              <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
                <span className="muted" style={{ fontSize: 13 }}>{t.mood}</span>
                <button type="button" className="btn btn-o btn-sm" onClick={() => setPicker(true)} style={{ minHeight: 38 }}>Change design</button>
              </div>
            </div>
            <label className="field">Font
              <select className="input" value={design.fontId ?? t.font} onChange={(e) => { setDesign({ ...design, fontId: e.target.value === t.font ? undefined : e.target.value }); setBaked(null); }}>
                {fonts.map((f) => <option key={f.id} value={f.id}>{f.name}{f.id === t.font ? " (design default)" : ""}</option>)}
              </select>
            </label>
            <label style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 14, cursor: "pointer" }}>
              <input type="checkbox" checked={!!accent} onChange={(e) => { setDesign({ ...design, accent: e.target.checked ? profile.color : undefined }); setBaked(null); }} style={{ width: 18, height: 18, accentColor: "#001f1f" }} />
              Use my brand colour <span style={{ width: 18, height: 18, borderRadius: "50%", background: profile.color }} />
            </label>
            <div className="field"><span>Photos <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>Up to 4. This design shows {photoSlots(t)}.</span></span>
              <PhotoEditor photos={photos} onChange={editPhotos} />
            </div>
          </section>

          <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
            <h2 style={{ fontSize: 20 }}>Edit the text</h2>
            <TextEditor c={letter} onChange={editText} />
          </section>
        </div>

        <section style={{ flex: "999 1 460px", display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span className="label">Preview · {t.name}</span>
            <div role="group" aria-label="Preview size" className="chips">
              {(["desktop", "mobile"] as const).map((v) => <button key={v} type="button" className="chip-btn chip-dark" aria-pressed={view === v} onClick={() => setView(v)} style={{ minHeight: 36, textTransform: "capitalize" }}>{v}</button>)}
            </div>
          </div>
          <div style={{ borderRadius: 22, overflow: "hidden", background: t.p.page, position: "relative" }}>
            <div style={{ maxWidth: view === "mobile" ? 380 : 640, margin: "0 auto", transition: "max-width .4s ease", opacity: busy ? 0.45 : 1 }}>
              <TemplateEmail t={t} c={letter} brand={profile} photos={photos} fontId={design.fontId} accent={accent} uid="composer" />
            </div>
            
          </div>
        </section>

        <aside style={{ flex: "1 1 280px", display: "flex", flexDirection: "column", gap: 16 }}>
          <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 style={{ fontSize: 20, marginBottom: 4 }}>Subject line</h2>
            {shownSubjects.map((s, i) => (
              <button key={i} type="button" onClick={() => setPick(i)} aria-pressed={i === pick} style={{ textAlign: "left", border: `1.5px solid ${i === pick ? "var(--ink)" : "#ece9e1"}`, background: i === pick ? "var(--meadow)" : "#fff", borderRadius: 12, padding: "12px 14px", font: "15px var(--sans)", color: "var(--ink)", cursor: "pointer", display: "flex", justifyContent: "space-between", gap: 10 }}>
                <span>{s}</span><span className="muted" style={{ fontSize: 12, flexShrink: 0 }}>{s.length}</span>
              </button>
            ))}
          </section>
          <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column" }}>
            <h2 style={{ fontSize: 20, marginBottom: 8 }}>Ready to send</h2>
            {checks.map(([label, ok]) => (
              <span key={label} style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 0", borderTop: "1px solid #f0eee8", fontSize: 14, color: ok ? "var(--forest)" : "#9b1c1c" }}>
                <span style={{ width: 20, height: 20, borderRadius: "50%", background: ok ? "var(--meadow)" : "#fdecec", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>{ok ? "✓" : "!"}</span>{label}
              </span>
            ))}
            {!checks.slice(0, 4).every(([, ok]) => ok) && <a href="/settings" style={{ fontSize: 13, fontWeight: 500, marginTop: 8 }}>Fix in hotel profile →</a>}
          </section>
          <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 style={{ fontSize: 20 }}>Send</h2>
            <button type="button" className="btn" style={{ minHeight: 52 }} onClick={() => setSending(true)}>Send with Brevo</button>
            <span className="muted" style={{ fontSize: 13, textAlign: "center" }}>or copy it into another email platform:</span>
            <span className="muted" style={{ fontSize: 14 }}>{guests.length ? `${guests.length.toLocaleString("en-US")} guest${guests.length === 1 ? "" : "s"} on your list.` : "No guests imported yet."} Paste the HTML into Mailchimp, Klaviyo or Brevo; they fill in {"{{first_name}}"} and the unsubscribe link.</span>
            <span className="muted" style={{ fontSize: 13, background: "#f6f4ee", borderRadius: 10, padding: "10px 12px" }}>Photos are embedded in the HTML. If your email platform asks for hosted images, use <b style={{ fontWeight: 600 }}>Download photos</b> and upload them there.</span>
            <button type="button" className="btn btn-o btn-sm" onClick={() => copy(emailText(letter, profile, profile.bookingUrl), "Plain text")}>Copy plain text</button>
            <button type="button" className="btn btn-o btn-sm" onClick={() => copy(letter.subject, "Subject")}>Copy subject</button>
            {baked && <button type="button" className="btn btn-o btn-sm" onClick={downloadImages}>Download photos</button>}
            {guests.length > 0 && <button type="button" className="btn btn-o btn-sm" onClick={() => copy(guests.map((g) => g.email).join("\n"), "Guest emails")}>Copy guest emails</button>}
          </section>
        </aside>
      </div>

      {sending && user && (
        <BrevoSend uid={user.uid} userEmail={user.email ?? ""} hotelName={profile.name} guests={guests} subject={letter.subject} preheader={letter.preheader} campaignName={`${profile.name} · ${occasion}`}
          prepareHtml={prepareHtml} blocker={!profile.address || /your street|example/i.test(profile.address) ? "Add your hotel's real mailing address first. US law requires it in every marketing email." : undefined} onClose={() => setSending(false)} onSent={(m) => { save(); flash(m); }} />
      )}
      {picker && (
        <div className="gallery-overlay" role="dialog" aria-modal="true" aria-label="Choose a design">
          <div className="container" style={{ padding: "20px 24px 60px" }}>
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}><button type="button" className="btn btn-o btn-sm" onClick={() => setPicker(false)} style={{ border: "1.5px solid var(--ink)" }}>Close ✕</button></div>
            <TemplateStudio variant="app" brand={profile} photos={photos} onPhotos={editPhotos} initialId={t.id} onClose={() => setPicker(false)}
              onUse={(nt, f) => { setDesign({ ...design, templateId: nt.id, fontId: f }); setBaked(null); setPicker(false); }} />
          </div>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return <Suspense><Composer /></Suspense>;
}
