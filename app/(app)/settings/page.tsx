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
import { SaveBar, useUnsaved } from "@/lib/useUnsaved";
import { RoomsSetup } from "@/components/HotelSetup";

const swatches = ["#5b1a2b", "#1f3b33", "#23324f", "#3b2f2a", "#6b4a2b", "#2f4f6f"];

export default function SettingsPage() {
  const { user, getToken } = useAuth();
  const { profile, save } = useProfile(user?.uid);
  const [p, setP] = useState<HotelProfile>(profile ?? defaultProfile);
  const [saved, setSaved] = useState(false);
  const [brevo, setBrevo] = useBrevo(user?.uid);
  useEffect(() => { if (profile) setP(profile); }, [profile]);
  const setKb = (patch: Partial<NonNullable<HotelProfile["kb"]>>) => setP((cur) => ({ ...cur, kb: { ...(cur.kb || {}), ...patch } }));
  const dirty = !!profile && JSON.stringify(p) !== JSON.stringify(profile);
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const doSave = async () => {
    setSaving(true); setSaveErr("");
    try {
      await save(p);
      if (p.bookingUrl !== profile?.bookingUrl || p.website !== profile?.website) {
        fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "syncBooking", bookingUrl: p.bookingUrl, website: p.website, idToken: await getToken() }) }).catch(() => {});
      }
      setSaved(true); return true;
    }
    catch (e) { setSaveErr((e as Error).message); return false; } finally { setSaving(false); }
  };
  const guard = useUnsaved(dirty, doSave);
  const set = (k: keyof HotelProfile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setP({ ...p, [k]: e.target.value });

  return (
    <div className="hs">
      <PageHeader kicker="Account" title="Hotel setup" status="Rooms, prices and policies. Guest replies use only what you save here." />
      <div className="hs-top">
        <div className="hs-col">
        <RoomsSetup p={p} setKb={setKb} setP={setP} persist={save} ready={!!profile && p === profile} />
        <section className="card hs-card" id="booking">
          <div className="hp-h"><h2>Booking</h2><p>Replies link here, with the guest&apos;s dates filled in when we have them.</p></div>
          <label className="field">Booking link <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>Where the email button goes: your booking engine or reservations page</span><input className="input" type="url" value={p.bookingUrl} onChange={set("bookingUrl")} placeholder="https://yourhotel.com/book" />{p.bookingUrl && !isRealUrl(p.bookingUrl) && <span className="error" style={{ fontSize: 12 }}>This looks like a placeholder. Add your real booking page (starting with https://).</span>}</label>
        </section>
        </div>
        <section className="card hs-card" id="answers" style={{ scrollMarginTop: 90 }}>
          <div className="hp-h"><h2>Policies</h2><p>Replies answer guests from these. Leave a box empty and it&apos;s never mentioned.</p></div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="hs-pol">
              <label className="field">Check-in<input className="input" value={p.kb?.checkIn ?? ""} onChange={(e) => setKb({ checkIn: e.target.value })} placeholder="From 3 pm; early check-in on request" /></label>
              <label className="field">Check-out<input className="input" value={p.kb?.checkOut ?? ""} onChange={(e) => setKb({ checkOut: e.target.value })} placeholder="By 11 am" /></label>
            </div>
            <label className="field">Cancellation policy<input className="input" value={p.kb?.cancellation ?? ""} onChange={(e) => setKb({ cancellation: e.target.value })} placeholder="Free cancellation up to 7 days before arrival" /></label>
            <div className="hs-pol">
              <label className="field">Parking<input className="input" value={p.kb?.parking ?? ""} onChange={(e) => setKb({ parking: e.target.value })} placeholder="Free on-site parking" /></label>
              <label className="field">Pets<input className="input" value={p.kb?.pets ?? ""} onChange={(e) => setKb({ pets: e.target.value })} placeholder="Dogs welcome in garden rooms, $35 per stay" /></label>
            </div>
            <label className="field">Breakfast and dining<input className="input" value={p.kb?.breakfast ?? ""} onChange={(e) => setKb({ breakfast: e.target.value })} placeholder="Breakfast included, 7:30 to 10:30 am" /></label>
            <label className="field">Weddings, events and meetings<textarea className="input" rows={2} value={p.kb?.events ?? ""} onChange={(e) => setKb({ events: e.target.value })} placeholder="Our barn seats 120 for ceremonies and dinners; the library works for meetings of up to 16." /></label>
            <label className="field">Other things guests ask about<textarea className="input" rows={2} value={p.kb?.extras ?? ""} onChange={(e) => setKb({ extras: e.target.value })} placeholder="Free Wi-Fi, EV charging, airport transfers on request" /></label>
          </div>
        </section>
      </div>
      <SaveBar dirty={dirty} saving={saving} saved={saved} error={saveErr} onSave={doSave} />
      {guard}
    </div>
  );
}
