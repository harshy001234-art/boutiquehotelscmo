"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { EmailLetter, type LetterContent } from "@/components/EmailLetter";
import { useAuth } from "@/lib/auth";
import { evergreen, upcoming } from "@/lib/calendar";
import { emailHtml, emailText } from "@/lib/emailHtml";
import { useProfile } from "@/lib/profile";
import { sampleLetters } from "@/lib/samples";
import { useCampaigns, useGuests } from "@/lib/store";

const audiences = ["Past guests", "VIP and repeat guests", "Guests who booked via OTAs", "Lapsed guests (12+ months)", "Newsletter subscribers"];
const voices = ["Warm and intimate", "Refined and formal", "Relaxed and modern", "Adventurous and outdoorsy"];

function Composer() {
  const params = useSearchParams();
  const { user } = useAuth();
  const { profile } = useProfile(user?.uid);
  const [guests] = useGuests(user?.uid);
  const [campaigns, saveCampaigns] = useCampaigns(user?.uid);
  const occasions = useMemo(() => [...new Set([...upcoming().map((o) => o.name), ...evergreen])], []);

  const [occasion, setOccasion] = useState(params.get("occasion") || occasions[0]);
  const [audience, setAudience] = useState(audiences[0]);
  const [offer, setOffer] = useState("Stay 3 nights, first dinner on us");
  const [voice, setVoice] = useState(profile?.voice ?? voices[0]);
  const [subjects, setSubjects] = useState<string[]>(sampleLetters.map((l) => l.subject));
  const [pick, setPick] = useState(0);
  const [content, setContent] = useState<LetterContent>(sampleLetters[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [view, setView] = useState<"desktop" | "mobile">("desktop");
  const [isSample, setIsSample] = useState(true);
  const [draftId, setDraftId] = useState<string | null>(params.get("draft"));

  useEffect(() => {
    const id = params.get("draft");
    const d = id && campaigns.find((c) => c.id === id);
    if (d) { setOccasion(d.occasion); setAudience(d.audience); setSubjects(d.subjects); setContent(d.content); setPick(Math.max(0, d.subjects.indexOf(d.subject))); setIsSample(false); }
  }, [params, campaigns]);

  if (!profile) return null;
  const brand = profile;
  const letter = { ...content, subject: subjects[pick] ?? content.subject };
  const flash = (m: string) => { setNote(m); setTimeout(() => setNote(""), 2200); };

  const write = async () => {
    setErr(""); setBusy(true);
    try {
      const r = await fetch("/api/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ hotel: { name: profile.name, town: profile.town, rooms: profile.rooms, type: profile.type, loves: profile.loves, voice }, occasion, audience, offer }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Something went wrong");
      setSubjects(data.subjects); setContent(data.content); setPick(0); setIsSample(!!data.demo);
      if (data.demo) flash("Sample copy shown. Add ANTHROPIC_API_KEY to write real emails.");
    } catch (e) {
      setErr((e as Error).message);
    } finally { setBusy(false); }
  };

  const copy = async (text: string, label: string) => {
    try { await navigator.clipboard.writeText(text); flash(`${label} copied`); } catch { flash("Copy failed. Select and copy manually."); }
  };
  const save = () => {
    const id = draftId ?? crypto.randomUUID();
    const rest = campaigns.filter((c) => c.id !== id);
    saveCampaigns([...rest, { id, occasion, audience, subject: letter.subject, subjects, content: letter, savedAt: new Date().toISOString() }]);
    setDraftId(id); flash("Draft saved");
  };
  const checks = [
    ["Unsubscribe link included", true],
    ["Mailing address in footer", !!profile.address && !profile.address.startsWith("Your street")],
    ["Subject under 50 characters", letter.subject.length <= 50],
    ["Booking link set", /^https:\/\//.test(profile.bookingUrl)],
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
          <button type="button" className="btn" onClick={() => copy(emailHtml(letter, brand, { bookingUrl: profile.bookingUrl, artUrl: `${window.location.origin}/email/willow.png` }), "Email HTML")}>Copy HTML</button>
        </div>
      </section>
      {note && <p className="notice fade-up" role="status">{note}</p>}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
        <section className="card" style={{ flex: "1 1 280px", padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 style={{ fontSize: 20 }}>Brief</h2>
          <label className="field">Occasion<select className="input" value={occasion} onChange={(e) => setOccasion(e.target.value)}>{occasions.map((o) => <option key={o}>{o}</option>)}</select></label>
          <label className="field">Send to<select className="input" value={audience} onChange={(e) => setAudience(e.target.value)}>{audiences.map((a) => <option key={a}>{a}</option>)}</select></label>
          <label className="field">Offer or news<textarea className="input" rows={3} value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="Leave empty to lead with an experience" /></label>
          <label className="field">Voice<select className="input" value={voice} onChange={(e) => setVoice(e.target.value)}>{voices.map((v) => <option key={v}>{v}</option>)}</select></label>
          {err && <p className="error" role="alert">{err}</p>}
          <button type="button" className="btn" onClick={write} disabled={busy} style={{ minHeight: 52 }}>{busy ? "Writing in your voice…" : isSample ? "✦ Write with AI" : "✦ Rewrite"}</button>
          <span className="muted" style={{ fontSize: 13 }}>Uses your hotel profile: {profile.name}, {profile.town}.</span>
        </section>

        <section style={{ flex: "999 1 460px", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span className="label">Preview{isSample ? " · sample copy" : ""}</span>
            <div role="group" aria-label="Preview size" className="chips">
              {(["desktop", "mobile"] as const).map((v) => <button key={v} type="button" className="chip-btn chip-dark" aria-pressed={view === v} onClick={() => setView(v)} style={{ minHeight: 36, textTransform: "capitalize" }}>{v}</button>)}
            </div>
          </div>
          <div style={{ background: "#efe9df", borderRadius: 22, padding: "28px 16px", display: "flex", justifyContent: "center" }}>
            <div style={{ width: "100%", maxWidth: view === "mobile" ? 375 : 620, transition: "max-width .4s ease" }}>
              <EmailLetter c={letter} brand={brand} writing={busy} compact={view === "mobile"} />
            </div>
          </div>
        </section>

        <aside style={{ flex: "1 1 280px", display: "flex", flexDirection: "column", gap: 16 }}>
          <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 style={{ fontSize: 20, marginBottom: 4 }}>Subject line</h2>
            {subjects.map((s, i) => (
              <button key={i} type="button" onClick={() => setPick(i)} aria-pressed={i === pick} style={{ textAlign: "left", border: `1.5px solid ${i === pick ? "var(--ink)" : "#ece9e1"}`, background: i === pick ? "var(--meadow)" : "#fff", borderRadius: 12, padding: "12px 14px", font: "15px var(--sans)", color: "var(--ink)", cursor: "pointer", display: "flex", justifyContent: "space-between", gap: 10 }}>
                <span>{s}</span><span className="muted" style={{ fontSize: 12, flexShrink: 0 }}>{s.length}</span>
              </button>
            ))}
          </section>
          <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column" }}>
            <h2 style={{ fontSize: 20, marginBottom: 8 }}>Ready to send</h2>
            {checks.map(([t, ok]) => (
              <span key={t} style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 0", borderTop: "1px solid #f0eee8", fontSize: 14, color: ok ? "var(--forest)" : "#9b1c1c" }}>
                <span style={{ width: 20, height: 20, borderRadius: "50%", background: ok ? "var(--meadow)" : "#fdecec", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>{ok ? "✓" : "!"}</span>{t}
              </span>
            ))}
            {!checks.every(([, ok]) => ok) && <a href="/settings" style={{ fontSize: 13, fontWeight: 500, marginTop: 8 }}>Fix in hotel profile →</a>}
          </section>
          <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 style={{ fontSize: 20 }}>Send</h2>
            <span className="muted" style={{ fontSize: 14 }}>{guests.length ? `${guests.length.toLocaleString("en-US")} guests on your list.` : "No guests imported yet."} Paste the HTML into Mailchimp, Klaviyo or Brevo; they fill in {"{{first_name}}"} and the unsubscribe link.</span>
            <button type="button" className="btn btn-o btn-sm" onClick={() => copy(emailText(letter, brand, profile.bookingUrl), "Plain text")}>Copy plain text</button>
            <button type="button" className="btn btn-o btn-sm" onClick={() => copy(letter.subject, "Subject")}>Copy subject</button>
            {guests.length > 0 && <button type="button" className="btn btn-o btn-sm" onClick={() => copy(guests.map((g) => g.email).join("\n"), "Guest emails")}>Copy guest emails</button>}
          </section>
        </aside>
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense><Composer /></Suspense>;
}
