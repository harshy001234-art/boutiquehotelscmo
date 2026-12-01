"use client";
import { useState } from "react";

type Props = {
  slug: string; hotel: string; priceFrom?: number | null; bookable: boolean;
  /** Pre-filled nights, e.g. the night of an event. */
  checkIn?: string; checkOut?: string;
  from?: string; event?: string;
};
const plusDays = (iso: string, n: number) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const nightsOf = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5));

/** The booking panel: pick nights, then go straight to the hotel's own booking engine on those dates. */
export function BookingBox({ slug, hotel, priceFrom, bookable, checkIn, checkOut, from = "page", event }: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const [din, setIn] = useState(checkIn || "");
  const [dout, setOut] = useState(checkOut || "");
  const [rooms, setRooms] = useState(1);
  const [err, setErr] = useState("");
  const n = din && dout ? nightsOf(din, dout) : 0;
  const href = `/go/${slug}?from=${from}${event ? `&e=${event}` : ""}${din && dout && n > 0 ? `&in=${din}&out=${dout}&rooms=${rooms}` : ""}`;
  const go = (e: React.MouseEvent) => { if (din && dout && n <= 0) { e.preventDefault(); setErr("Check-out must be after check-in."); } };
  return (
    <div className="bk" id="book">
      <div className="bk-price">
        {priceFrom ? <><span>From</span><b>${Math.round(priceFrom).toLocaleString("en-US")}</b><span>/ night</span></> : <b className="sm">Book direct with {hotel}</b>}
      </div>
      {bookable ? <>
        <div className="bk-dates">
          <label><span>Check-in</span><input type="date" value={din} min={today} onChange={(e) => { setErr(""); setIn(e.target.value); if (e.target.value && (!dout || dout <= e.target.value)) setOut(plusDays(e.target.value, 1)); }} /></label>
          <label><span>Check-out</span><input type="date" value={dout} min={din ? plusDays(din, 1) : today} onChange={(e) => { setErr(""); setOut(e.target.value); }} /></label>
          <label className="bk-rooms"><span>Rooms</span><select value={rooms} onChange={(e) => setRooms(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((r) => <option key={r} value={r}>{r}</option>)}</select></label>
        </div>
        <a className="bk-go" href={href} target="_blank" rel="noopener nofollow" onClick={go}>
          {n > 0 ? `Check ${n} ${n === 1 ? "night" : "nights"} · book direct` : "Check availability"}
        </a>
        {err && <p className="bk-err" role="alert">{err}</p>}
      </> : <a className="bk-go" href="#enquire">Ask about your dates</a>}
      <ul className="bk-why">
        <li>Booked on {hotel}&apos;s own website</li>
        <li>No middleman, and no fees added by us</li>
        <li>Questions go straight to the hotel team</li>
      </ul>
      {bookable && <a className="bk-ask" href="#enquire">Have a question first? Ask the hotel</a>}
    </div>
  );
}
