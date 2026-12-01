"use client";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { defaultProfile, isRealUrl, useProfile, type HotelKB, type HotelProfile } from "@/lib/profile";
import { PageHeader } from "@/components/PageHeader";
import { SaveBar, useUnsaved } from "@/lib/useUnsaved";
import { RoomsSetup } from "@/components/HotelSetup";
import { roomList } from "@/lib/rooms";

type Field = { k: keyof HotelKB; label: string; ph: string; long?: boolean; pair?: boolean };
const FIELDS: Field[] = [
  { k: "checkIn", label: "Check-in", ph: "From 3 pm; early check-in on request", pair: true },
  { k: "checkOut", label: "Check-out", ph: "By 11 am", pair: true },
  { k: "cancellation", label: "Cancellation", ph: "Free cancellation up to 7 days before arrival" },
  { k: "parking", label: "Parking", ph: "Valet $65 a night; garage two blocks away", pair: true },
  { k: "pets", label: "Pets", ph: "Dogs up to 25 lb, $50 per stay", pair: true },
  { k: "breakfast", label: "Breakfast and dining", ph: "Breakfast 7 to 10:30 am, not included in the rate" },
  { k: "events", label: "Weddings, events and meetings", ph: "Our rooftop seats 60 for dinners; the library takes meetings of 16.", long: true },
  { k: "extras", label: "Other things guests ask about", ph: "Free Wi-Fi, luggage storage, airport transfers on request", long: true },
];
const urlBad = (u?: string) => !!u && !/^https?:\/\/[^\s.]+\.[^\s]{2,}/i.test(u.trim());

/** What replies are allowed to say: rooms and from-prices, the booking link, and the hotel's policies. */
export default function SettingsPage() {
  const { user, getToken } = useAuth();
  const { profile, save } = useProfile(user?.uid);
  const [p, setP] = useState<HotelProfile>(profile ?? defaultProfile);
  const [saved, setSaved] = useState(false);
  const dirty = !!profile && JSON.stringify(p) !== JSON.stringify(profile);
  const dirtyRef = useRef(false); dirtyRef.current = dirty;
  const synced = useRef(false);
  // Take the saved profile on first load and after saves, never over unsaved edits.
  useEffect(() => { if (profile && (!synced.current || !dirtyRef.current)) { setP(profile); synced.current = true; } }, [profile]);
  useEffect(() => { if (dirty) setSaved(false); }, [dirty]);
  const setKb = (patch: Partial<HotelKB>) => setP((cur) => ({ ...cur, kb: { ...(cur.kb || {}), ...patch } }));
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState("");

  const doSave = async () => {
    if (urlBad(p.bookingUrl)) { setSaveErr("Fix the booking link first: it should start with https://"); document.getElementById("booking")?.scrollIntoView({ behavior: "smooth", block: "center" }); return false; }
    setSaving(true); setSaveErr("");
    // Rows without a name are left out, so replies never mention an empty room.
    const rooms = (p.kb?.roomTypes || []).filter((r) => r.name.trim()).map((r) => ({ ...r, name: r.name.trim() }));
    const next: HotelProfile = { ...p, bookingUrl: (p.bookingUrl || "").trim(), kb: { ...(p.kb || {}), roomTypes: rooms } };
    try {
      await save(next);
      setP(next);
      if (next.bookingUrl !== profile?.bookingUrl || next.website !== profile?.website) {
        fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "syncBooking", bookingUrl: next.bookingUrl, website: next.website, idToken: await getToken() }) }).catch(() => {});
      }
      setSaved(true); return true;
    } catch (e) { setSaveErr((e as Error).message || "Couldn't save. Check your connection and try again."); return false; } finally { setSaving(false); }
  };
  const guard = useUnsaved(dirty, doSave);

  if (!profile) return (
    <div className="hs" aria-busy="true">
      <div className="hp-skh"><span className="ov-sk" style={{ width: 60, height: 12 }} /><span className="ov-sk" style={{ width: 220, height: 36 }} /><span className="ov-sk" style={{ width: 360, height: 16 }} /></div>
      <div className="hs-top"><div className="hs-col"><span className="ov-sk" style={{ height: 300, borderRadius: 16 }} /><span className="ov-sk" style={{ height: 150, borderRadius: 16 }} /></div><span className="ov-sk" style={{ height: 470, borderRadius: 16 }} /></div>
    </div>
  );

  const kb = p.kb || {};
  const filled = FIELDS.filter((f) => String(kb[f.k] ?? "").trim()).length;
  const rooms = roomList(kb).length;
  const bad = urlBad(p.bookingUrl);

  return (
    <div className="hs">
      <PageHeader kicker="Account" title="Hotel setup"
        status={<>Replies use only what&apos;s saved here: <b>{rooms}</b> room type{rooms === 1 ? "" : "s"} · <b>{filled}</b> of {FIELDS.length} policies · booking link {isRealUrl(p.bookingUrl) ? "set" : <span className="hs-miss">missing</span>}</>} />
      <div className="hs-top">
        <div className="hs-col">
          <RoomsSetup p={p} setKb={setKb} setP={setP} persist={save} ready={!!profile && synced.current && !dirty} />
          <section className="card hs-card" id="booking" aria-labelledby="hs-book-h">
            <div className="hp-h"><h2 id="hs-book-h">Booking link</h2><p>Replies and emails link here, with the guest&apos;s dates filled in when we have them.</p></div>
            <div className="field">
              <label htmlFor="hs-book" className="sr-only">Booking link</label>
              <span className="hp-urlrow">
                <input id="hs-book" className={bad || (p.bookingUrl && !isRealUrl(p.bookingUrl)) ? "input bad" : "input"} type="url" inputMode="url" autoComplete="url" value={p.bookingUrl} onChange={(e) => setP({ ...p, bookingUrl: e.target.value })} placeholder="https://yourhotel.com/book" aria-invalid={bad} aria-describedby="hs-book-help" />
                {p.bookingUrl && !bad && <a className="ov-ghost hp-test" href={p.bookingUrl.trim()} target="_blank" rel="noopener noreferrer" aria-label="Test your booking link in a new tab">Test ↗</a>}
              </span>
              <span id="hs-book-help" className={bad || (p.bookingUrl && !isRealUrl(p.bookingUrl)) ? "hp-help bad" : "hp-help"}>
                {bad ? "Start with https:// and use the full address of your booking page." : p.bookingUrl && !isRealUrl(p.bookingUrl) ? "This looks like a placeholder. Add your real booking page." : !p.bookingUrl ? "Without it, emails can't be sent and replies have no booking button." : "Your booking engine or reservations page. Synced with your hotel page."}
              </span>
            </div>
          </section>
        </div>

        <section className="card hs-card" id="answers" aria-labelledby="hs-pol-h" style={{ scrollMarginTop: 90 }}>
          <div className="hp-h hp-row">
            <div><h2 id="hs-pol-h">Policies</h2><p>Replies answer guests from these. An empty box is never mentioned, so nothing gets guessed.</p></div>
            <span className={filled === FIELDS.length ? "hs-score ok" : "hs-score"} aria-label={`${filled} of ${FIELDS.length} filled`}><b className="ov-num">{filled}</b>/{FIELDS.length}</span>
          </div>
          <div className="hs-meter" aria-hidden><i style={{ width: `${(filled / FIELDS.length) * 100}%` }} /></div>
          <div className="hs-fields">
            {FIELDS.map((f) => {
              const v = String(kb[f.k] ?? "");
              const id = `hs-${f.k}`;
              return (
                <label key={f.k} htmlFor={id} className={f.pair ? "field hs-f pair" : "field hs-f"}>
                  <span className="hs-fl">{f.label}{v.trim() && <svg className="hs-ok" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-label="Filled"><path d="M5 12l5 5 9-10" /></svg>}</span>
                  {f.long
                    ? <textarea id={id} className="input" rows={2} value={v} onChange={(e) => setKb({ [f.k]: e.target.value } as Partial<HotelKB>)} placeholder={f.ph} maxLength={600} />
                    : <input id={id} className="input" value={v} onChange={(e) => setKb({ [f.k]: e.target.value } as Partial<HotelKB>)} placeholder={f.ph} maxLength={240} />}
                </label>
              );
            })}
          </div>
        </section>
      </div>
      <SaveBar dirty={dirty} saving={saving} saved={saved} error={saveErr} onSave={doSave} onDiscard={() => { if (profile) setP(profile); setSaveErr(""); }} />
      {guard}
    </div>
  );
}
