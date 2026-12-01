"use client";
import { useUnsaved } from "@/lib/useUnsaved";
import { Button } from "@/components/ui/Button";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { LetterContent } from "@/components/EmailLetter";
import { PhotoEditor } from "@/components/email/PhotoEditor";
import { TemplateEmail } from "@/components/email/TemplateEmail";
import { TemplateStudio, TemplateThumb } from "@/components/email/TemplateStudio";
import { TextEditor } from "@/components/email/TextEditor";
import { BrevoSend, type SendResult } from "@/components/BrevoSend";
import { useAuth } from "@/lib/auth";
import { evergreen, upcoming } from "@/lib/calendar";
import { emailText } from "@/lib/emailHtml";
import { usePhotos } from "@/lib/photos";
import { isRealUrl, useProfile } from "@/lib/profile";
import { writeEmail } from "@/lib/writer";
import { getDefaultDesign, useCampaigns, useGuests } from "@/lib/store";
import { exportTemplateHtml } from "@/lib/templateExport";
import { fonts, photoSlots, templateById, type Design } from "@/lib/templates";

const audiences = ["Past guests", "VIP and repeat guests", "Guests who booked via OTAs", "Lapsed guests (12+ months)", "Newsletter subscribers"];
const voices = ["Warm and intimate", "Refined and formal", "Relaxed and modern", "Adventurous and outdoorsy"];

function Composer() {
  const params = useSearchParams();
  const { user, getToken } = useAuth();
  const { profile } = useProfile(user?.uid);
  const [guests] = useGuests(user?.uid);
  const [campaigns, saveCampaigns] = useCampaigns(user?.uid);
  const [photos, setPhotos] = usePhotos(user?.uid);
  const evName = params.get("event") || "";
  const evWhen = params.get("when") || "";
  const evInfo = useMemo(() => (evName ? { when: evWhen ? new Date(`${evWhen}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" }) : "", venue: params.get("venue") || "" } : undefined), [evName, evWhen, params]);
  const occasions = useMemo(() => [...new Set([...(evName ? [evName] : []), ...upcoming(new Date(), undefined, profile?.customOccasions).map((o) => o.name), ...evergreen])], [profile?.customOccasions, evName]);

  const [occasion, setOccasion] = useState(params.get("occasion") || evName || occasions[0]);
  const [audience, setAudience] = useState(audiences[0]);
  const [offer, setOffer] = useState(evName ? "Stay the night, late checkout" : "Stay 3 nights, first dinner on us");
  const [voice, setVoice] = useState(profile?.voice ?? voices[0]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [pick, setPick] = useState(0);
  const [content, setContent] = useState<LetterContent | null>(null);
  const [variant, setVariant] = useState(0);
  const [edited, setEdited] = useState(false);
  const [savedSig, setSavedSig] = useState("new");
  const saveRef = useRef<() => Promise<unknown>>(async () => undefined);
  const [design, setDesign] = useState<Design>({ templateId: "willow-letter" });
  const [picker, setPicker] = useState(false);
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<Tab>("write");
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
    if (params.get("draft") && !t) return;
    setDesign(t ? { templateId: t, fontId: params.get("font") || undefined } : profile?.design?.templateId ? profile.design : getDefaultDesign());
  }, [params, profile?.design]);
  useEffect(() => {
    const id = params.get("draft");
    const d = id && campaigns.find((c) => c.id === id);
    if (d) { setOccasion(d.occasion); setAudience(d.audience); setSubjects(d.subjects); setContent(d.content); setPick(Math.max(0, d.subjects.indexOf(d.subject))); setEdited(true); if (d.design) setDesign(d.design); setSavedSig(""); }
  }, [params, campaigns]);
  useEffect(() => {
    if (!profile || edited || params.get("draft")) return;
    const r = writeEmail({ hotel: profile, occasion, audience, offer, voice, event: evInfo && occasion === evName ? evInfo : undefined }, variant);
    setSubjects(r.subjects); setContent(r.content); setPick(0); setBaked(null);
  }, [profile, occasion, audience, offer, voice, variant, edited, params, evInfo, evName]);
  useEffect(() => {
    document.body.style.overflow = picker ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [picker]);

  const sig = JSON.stringify({ occasion, audience, content, design, pick, subjects });
  const dirty = edited && !!savedSig && savedSig !== sig;
  useEffect(() => { if (savedSig === "" && content) setSavedSig(sig); }, [savedSig, sig, content]);
  const guard = useUnsaved(dirty, async () => { try { await saveRef.current(); return true; } catch { return false; } });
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
    const r = await exportTemplateHtml({ t, c: letter, brand: profile, fontId: design.fontId, accent, photos, bookingUrl: profile.bookingUrl, websiteUrl: profile.website });
    setBaked(r.baked);
    return r.html;
  };
  const copyHtml = async () => {
    setExporting(true);
    try {
      const { html, baked } = await exportTemplateHtml({ t, c: letter, brand: profile, fontId: design.fontId, accent, photos, bookingUrl: profile.bookingUrl, websiteUrl: profile.website });
      setBaked(baked);
      await copy(html, "Email HTML");
    } catch (e) { flash(`Could not prepare the email: ${(e as Error).message}`); } finally { setExporting(false); }
  };
  const downloadImages = () => {
    Object.values(baked ?? {}).forEach((src, i) => { const a = document.createElement("a"); a.href = src; a.download = `${profile.name.replace(/\W+/g, "-").toLowerCase()}-photo-${i + 1}.jpg`; a.click(); });
  };
  const save = (sent?: SendResult) => {
    const prev = draftId ? campaigns.find((c) => c.id === draftId) : undefined;
    const id = prev?.brevoId ? crypto.randomUUID() : draftId ?? crypto.randomUUID();
    const rest = campaigns.filter((c) => c.id !== id);
    const now = new Date().toISOString();
    setDraftId(id);
    return saveCampaigns([...rest, { id, occasion, audience, subject: letter.subject, subjects, content: letter, design, savedAt: now,
      ...(sent ? { status: sent.scheduled ? "scheduled" : "sent", sentAt: sent.at ?? now, brevoId: sent.campaignId, recipients: sent.count, via: sent.mode } : { status: "draft" as const }) }])
      .then((ok) => { if (!sent && !ok) throw new Error("Couldn't save the draft. Check your connection and try again."); setSavedSig(JSON.stringify({ occasion, audience, content, design, pick, subjects })); return ok; });
  };
  saveRef.current = () => save();
  const sentBefore = draftId ? campaigns.find((c) => c.id === draftId && c.brevoId) : undefined;
  const addressOk = !!profile.address && !/your street|example/i.test(profile.address);
  const checks = [
    ["Unsubscribe link included", true, ""],
    ["Mailing address in footer", addressOk, "/email-template"],
    ["Subject under 50 characters", letter.subject.length <= 50, "text"],
    ["Booking link set", isRealUrl(profile.bookingUrl), "/settings#booking"],
    ["Your own photo added", photos.length > 0, "design"],
  ] as const;
  const ready = checks.filter(([, ok]) => ok).length;
  const tabs = [["write", "Write"], ["design", "Design"], ["text", "Text"], ["send", "Send"]] as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {guard}
      <section style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
          <span className="cp-kick">{draftId ? "Draft" : "New email"} · {audience}</span>
          <h1 className="cp-title">{occasion}</h1>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" onClick={() => setTab("send")} className={ready === checks.length ? "cp-ready ok" : "cp-ready"}>{ready === checks.length ? "✓ Ready to send" : `${ready}/${checks.length} ready`}</button>
          <Button variant="outline" size="sm" onClick={() => save()} loadingLabel="Saving…" successLabel="Saved" errorText={(e) => (e as Error).message}>Save draft</Button>
          <button type="button" className="btn btn-o btn-sm hide-sm" onClick={copyHtml} disabled={exporting}>{exporting ? "Preparing…" : "Copy HTML"}</button>
          <button type="button" className="btn btn-sm" onClick={() => setSending(true)}>Send to guests</button>
        </div>
      </section>
      {note && <p className="notice fade-up" role="status">{note}</p>}
      {sentBefore && <p className="notice">This email was already {sentBefore.status === "scheduled" ? "scheduled" : "sent"} on {new Date(sentBefore.sentAt!).toLocaleDateString("en-US", { month: "short", day: "numeric" })}. Sending it again creates a new send.</p>}

      <div className="composer-grid">
        <aside className="composer-side card">
          <div role="tablist" aria-label="Editor" className="composer-tabs">
            {tabs.map(([id, label], k) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className="composer-tab">
                <span className="composer-step">{k + 1}</span>{label}
              </button>
            ))}
          </div>
          <div className="composer-panel" key={tab}>
            {tab === "write" && (
              <>
                <Group title="What is this email for?">
                  <label className="field">Occasion<select className="input" value={occasion} onChange={(e) => setOccasion(e.target.value)}>{occasions.map((o) => <option key={o}>{o}</option>)}</select></label>
                  <label className="field">Send to<select className="input" value={audience} onChange={(e) => setAudience(e.target.value)}>{audiences.map((a) => <option key={a}>{a}</option>)}</select></label>
                  <label className="field">Offer or news <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>optional</span><textarea className="input" rows={2} value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="e.g. Stay 3 nights, dinner on us" /></label>
                  <label className="field">Voice<select className="input" value={voice} onChange={(e) => setVoice(e.target.value)}>{voices.map((v) => <option key={v}>{v}</option>)}</select></label>
                  {err && <p className="error" role="alert">{err}</p>}
                  <button type="button" className="btn btn-o" onClick={write} disabled={busy}>{busy ? "Writing…" : "✦ Write a new version"}</button>
                </Group>
                <Group title="Subject line" hint="Pick one. Under 50 characters reads best on phones.">
                  {shownSubjects.map((sub, i) => (
                    <button key={i} type="button" onClick={() => setPick(i)} aria-pressed={i === pick} className="subject-opt">
                      <span className="subject-radio" aria-hidden />
                      <span style={{ flex: 1 }}>{sub}</span>
                      <span className="muted" style={{ fontSize: 12, color: sub.length > 50 ? "#9b1c1c" : undefined }}>{sub.length}</span>
                    </button>
                  ))}
                </Group>
                <button type="button" className="btn" onClick={() => setTab("design")}>Next: choose the design →</button>
              </>
            )}

            {tab === "design" && (
              <>
                <Group title="Design">
                  <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                    <TemplateThumb t={t} photos={photos} brand={profile} fontId={design.fontId} width={92} hideName onClick={() => setPicker(true)} />
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start", minWidth: 0 }}>
                      <b style={{ fontWeight: 500, fontSize: 17 }}>{t.name}</b>
                      <span className="muted" style={{ fontSize: 13 }}>{t.mood}</span>
                      <button type="button" className="btn btn-o btn-sm" onClick={() => setPicker(true)}>Browse 30 designs</button>
                    </div>
                  </div>
                </Group>
                <Group title="Font and colour">
                  <select className="input" aria-label="Font" value={design.fontId ?? t.font} onChange={(e) => { setDesign({ ...design, fontId: e.target.value === t.font ? undefined : e.target.value }); setBaked(null); }}>
                    {fonts.map((f) => <option key={f.id} value={f.id}>{f.name}{f.id === t.font ? " (design default)" : ""}</option>)}
                  </select>
                  <label style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 14, cursor: "pointer" }}>
                    <input type="checkbox" checked={!!accent} onChange={(e) => { setDesign({ ...design, accent: e.target.checked ? profile.color : undefined }); setBaked(null); }} style={{ width: 18, height: 18, accentColor: "#001f1f" }} />
                    Use my brand colour <span style={{ width: 18, height: 18, borderRadius: "50%", background: profile.color }} />
                  </label>
                </Group>
                <Group title="Photos" hint={`Up to 4. This design shows ${photoSlots(t)}.`}>
                  <PhotoEditor photos={photos} onChange={editPhotos} />
                </Group>
                <button type="button" className="btn" onClick={() => setTab("text")}>Next: check the text →</button>
              </>
            )}

            {tab === "text" && (
              <>
                <Group title="Edit the text" hint="Changes show in the preview as you type.">
                  <TextEditor c={letter} onChange={editText} />
                </Group>
                <button type="button" className="btn" onClick={() => setTab("send")}>Next: send →</button>
              </>
            )}

            {tab === "send" && (
              <>
                <Group title="Ready to send">
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    {checks.map(([label, ok, fix]) => (
                      <span key={label} style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 0", borderTop: "1px solid #f0eee8", fontSize: 14, color: ok ? "var(--forest)" : "#9b1c1c" }}>
                        <span style={{ width: 20, height: 20, flex: "none", borderRadius: "50%", background: ok ? "var(--meadow)" : "#fdecec", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>{ok ? "✓" : "!"}</span>
                        <span style={{ flex: 1 }}>{label}</span>
                        {!ok && fix && (fix.startsWith("/") ? <a href={fix} style={{ fontSize: 13, fontWeight: 500 }}>Fix</a> : <button type="button" onClick={() => setTab(fix as Tab)} style={{ border: 0, background: "none", textDecoration: "underline", fontSize: 13, fontWeight: 500, cursor: "pointer", color: "var(--ink)" }}>Fix</button>)}
                      </span>
                    ))}
                  </div>
                </Group>
                <Group title="Send">
                  <span className="muted" style={{ fontSize: 14 }}>{guests.length ? `${guests.length.toLocaleString("en-US")} guest${guests.length === 1 ? "" : "s"} on your list.` : "No guests imported yet."} <a href="/guests">Manage guests</a></span>
                  <button type="button" className="btn" style={{ minHeight: 52 }} onClick={() => setSending(true)}>Send to guests</button>
                  <details className="more">
                    <summary>Use another email platform</summary>
                    <p className="muted" style={{ fontSize: 13, margin: "8px 0" }}>Paste the HTML into Mailchimp, Klaviyo or any platform. They fill in {"{{first_name}}"} and the unsubscribe link. Photos are embedded; if your platform needs hosted images, download them and upload them there.</p>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      <button type="button" className="btn btn-o btn-sm" onClick={copyHtml} disabled={exporting}>{exporting ? "Preparing…" : "Copy HTML"}</button>
                      <button type="button" className="btn btn-o btn-sm" onClick={() => copy(emailText(letter, profile, profile.bookingUrl), "Plain text")}>Copy plain text</button>
                      <button type="button" className="btn btn-o btn-sm" onClick={() => copy(letter.subject, "Subject")}>Copy subject</button>
                      {baked ? <button type="button" className="btn btn-o btn-sm" onClick={downloadImages}>Download photos</button> : guests.length > 0 ? <button type="button" className="btn btn-o btn-sm" onClick={() => copy(guests.map((g) => g.email).join("\n"), "Guest emails")}>Copy guest emails</button> : null}
                    </div>
                  </details>
                </Group>
              </>
            )}
          </div>
        </aside>

        <section className="composer-preview" aria-label="Email preview">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span className="label">Preview · {t.name}</span>
            <div role="group" aria-label="Preview size" className="chips">
              {(["desktop", "mobile"] as const).map((v) => <button key={v} type="button" className="chip-btn chip-dark" aria-pressed={view === v} onClick={() => setView(v)} style={{ fontSize: 13, textTransform: "capitalize" }}>{v}</button>)}
            </div>
          </div>
          <div className="inbox">
            <div className="inbox-head">
              <span className="inbox-avatar" style={{ background: accent ?? t.p.accent }}>{profile.name.replace(/^the\s+/i, "").charAt(0).toUpperCase()}</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><b style={{ fontWeight: 600, fontSize: 14 }}>{profile.name}</b><span className="muted" style={{ fontSize: 12 }}>now</span></div>
                <div style={{ fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{letter.subject}</div>
                <div className="muted" style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{letter.preheader}</div>
              </div>
            </div>
            <div style={{ background: t.p.page }}>
              <div style={{ maxWidth: view === "mobile" ? 390 : 640, margin: "0 auto", transition: "max-width .4s ease", opacity: busy ? 0.45 : 1 }}>
                <TemplateEmail t={t} c={letter} brand={profile} photos={photos} fontId={design.fontId} accent={accent} uid="composer" />
              </div>
            </div>
          </div>
        </section>
      </div>

      {sending && user && (
        <BrevoSend uid={user.uid} userEmail={user.email ?? ""} hotelName={profile.name} guests={guests} subject={letter.subject} preheader={letter.preheader} campaignName={`${profile.name} · ${occasion}`}
          replyTo={profile.replyEmail || user.email || ""} getToken={getToken}
          prepareHtml={prepareHtml} blocker={!addressOk ? "Add your hotel's real mailing address first. US law requires it in every marketing email." : !isRealUrl(profile.bookingUrl) ? "Add your real booking link first, so the email button takes guests to your booking page." : undefined} onClose={() => setSending(false)}
          onSent={(r) => { save(r); flash(r.scheduled ? `Scheduled for ${new Date(r.at!).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })} to ${r.count} guests. It's on your Campaigns page.` : `Sent to ${r.count} guests. A copy is on its way to your inbox, and opens and clicks will show on your Campaigns page.`); }} />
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

type Tab = "write" | "design" | "text" | "send";

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 12, paddingBottom: 18, borderBottom: "1px solid #f0eee8" }}>
      <div><h2 style={{ fontSize: 17, fontWeight: 500 }}>{title}</h2>{hint && <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>{hint}</p>}</div>
      {children}
    </section>
  );
}

export default function Page() {
  return <Suspense><Composer /></Suspense>;
}
