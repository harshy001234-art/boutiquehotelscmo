"use client";
import { useEffect, useState } from "react";
import { EmailLetter } from "@/components/EmailLetter";
import { useAuth } from "@/lib/auth";
import { defaultProfile, isRealUrl, useProfile, type HotelProfile } from "@/lib/profile";
import { sampleLetters } from "@/lib/samples";
import { defaultLeads } from "@/lib/calendar";
import { CustomOccasions } from "@/components/CustomOccasions";
import { BillingPanel } from "@/components/BillingPanel";
import { BrevoConnect, useBrevo } from "@/components/BrevoSend";

const swatches = ["#5b1a2b", "#1f3b33", "#23324f", "#3b2f2a", "#6b4a2b", "#2f4f6f"];

export default function SettingsPage() {
  const { user } = useAuth();
  const { profile, save } = useProfile(user?.uid);
  const [p, setP] = useState<HotelProfile>(profile ?? defaultProfile);
  const [saved, setSaved] = useState(false);
  const [brevo, setBrevo] = useBrevo(user?.uid);
  useEffect(() => { if (profile) setP(profile); }, [profile]);
  const setKb = (patch: Partial<NonNullable<HotelProfile["kb"]>>) => setP((cur) => ({ ...cur, kb: { ...(cur.kb || {}), ...patch } }));
  const set = (k: keyof HotelProfile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setP({ ...p, [k]: e.target.value });

  return (
    <div className="grid-2" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", alignItems: "start", gap: 28 }}>
      <form onSubmit={(e) => { e.preventDefault(); save(p); setSaved(true); setTimeout(() => setSaved(false), 2000); }} className="card" style={{ padding: 28, display: "flex", flexDirection: "column", gap: 16 }}>
        <span className="label">Hotel profile</span>
        <h1 style={{ fontSize: 36, lineHeight: 1 }}>How your emails sound and look</h1>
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
        <label className="field">Booking link <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>Where the email button goes: your booking engine or reservations page</span><input className="input" type="url" value={p.bookingUrl} onChange={set("bookingUrl")} placeholder="https://yourhotel.com/book" />{p.bookingUrl && !isRealUrl(p.bookingUrl) && <span className="error" style={{ fontSize: 12 }}>This looks like a placeholder. Add your real booking page (starting with https://).</span>}</label>
        <div className="field"><span>Brand colour</span>
          <div className="chips">{swatches.map((c) => <button key={c} type="button" aria-label={c} aria-pressed={p.color === c} onClick={() => setP({ ...p, color: c })} style={{ width: 40, height: 40, borderRadius: "50%", background: c, border: 0, cursor: "pointer", boxShadow: p.color === c ? "0 0 0 3px #fff, 0 0 0 5px var(--ink)" : "none" }} />)}
            <input type="color" aria-label="Custom colour" value={p.color} onChange={set("color")} style={{ width: 40, height: 40, border: 0, background: "none", padding: 0, cursor: "pointer" }} /></div>
        </div>
        <div style={{ borderTop: "1px solid #f0eee8", paddingTop: 16, display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={{ fontSize: 15, fontWeight: 500 }}>Your own dates</span>
          <p className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>Anniversaries, local festivals, harvest weekends: add them and they show up on your calendar and dashboard with a send date.</p>
          <CustomOccasions value={p.customOccasions || []} onChange={(list) => { const next = { ...p, customOccasions: list }; setP(next); save(next); }} />
        </div>
        <details className="more" id="answers" style={{ borderTop: "1px solid #f0eee8", paddingTop: 16, scrollMarginTop: 90 }} ref={(el) => { if (el && window.location.hash === "#answers" && !el.dataset.opened) { el.dataset.opened = "1"; el.open = true; setTimeout(() => el.scrollIntoView({ block: "start" }), 300); } }}>
          <summary>Answers for guest emails</summary>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 12 }}>
            <p className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>Replies in your Inbox use only what you write here. Leave a box empty and it&apos;s never mentioned, so replies can&apos;t promise anything you haven&apos;t approved.</p>
            <label className="field">Room types <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>One per line, e.g. &quot;Garden King, sleeps 2, from $240&quot;</span><textarea className="input" rows={4} value={p.kb?.rooms ?? ""} onChange={(e) => setKb({ rooms: e.target.value })} /></label>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}><input type="checkbox" checked={!!p.kb?.sharePrices} onChange={(e) => setKb({ sharePrices: e.target.checked })} /> Include prices from this list in replies</label>
            <div className="grid-2" style={{ gap: 12 }}>
              <label className="field">Check-in<input className="input" value={p.kb?.checkIn ?? ""} onChange={(e) => setKb({ checkIn: e.target.value })} placeholder="From 3 pm; early check-in on request" /></label>
              <label className="field">Check-out<input className="input" value={p.kb?.checkOut ?? ""} onChange={(e) => setKb({ checkOut: e.target.value })} placeholder="By 11 am" /></label>
            </div>
            <label className="field">Cancellation policy<input className="input" value={p.kb?.cancellation ?? ""} onChange={(e) => setKb({ cancellation: e.target.value })} placeholder="Free cancellation up to 7 days before arrival" /></label>
            <div className="grid-2" style={{ gap: 12 }}>
              <label className="field">Parking<input className="input" value={p.kb?.parking ?? ""} onChange={(e) => setKb({ parking: e.target.value })} placeholder="Free on-site parking" /></label>
              <label className="field">Pets<input className="input" value={p.kb?.pets ?? ""} onChange={(e) => setKb({ pets: e.target.value })} placeholder="Dogs welcome in garden rooms, $35 per stay" /></label>
            </div>
            <label className="field">Breakfast and dining<input className="input" value={p.kb?.breakfast ?? ""} onChange={(e) => setKb({ breakfast: e.target.value })} placeholder="Breakfast included, 7:30 to 10:30 am" /></label>
            <label className="field">Weddings, events and meetings<textarea className="input" rows={2} value={p.kb?.events ?? ""} onChange={(e) => setKb({ events: e.target.value })} placeholder="Our barn seats 120 for ceremonies and dinners; the library works for meetings of up to 16." /></label>
            <label className="field">Other things guests ask about<textarea className="input" rows={2} value={p.kb?.extras ?? ""} onChange={(e) => setKb({ extras: e.target.value })} placeholder="Free Wi-Fi, EV charging, airport transfers on request" /></label>
          </div>
        </details>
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
        <button type="submit" className="btn" style={{ minHeight: 52 }}>{saved ? "Saved ✓" : "Save profile"}</button>
        <div id="billing" style={{ borderTop: "1px solid #f0eee8", paddingTop: 20, marginTop: 4, display: "flex", flexDirection: "column", gap: 12, scrollMarginTop: 90 }}>
          <span className="label">Billing</span>
          <h2 style={{ fontSize: 24 }}>Your plan</h2>
          <BillingPanel />
          <a href="/billing" style={{ fontSize: 14, fontWeight: 500 }}>Open the Billing page →</a>
        </div>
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
      <div style={{ position: "sticky", top: 100, display: "flex", flexDirection: "column", gap: 10 }}>
        <span className="label">Live preview</span>
        <div style={{ background: "#efe9df", borderRadius: 22, padding: 18 }}><EmailLetter c={sampleLetters[0]} brand={p} compact /></div>
      </div>
    </div>
  );
}
