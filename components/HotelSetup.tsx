"use client";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import type { HotelKB, HotelProfile, RoomType } from "@/lib/profile";
import { CURRENCIES, currencyFor, parseRoomLine, roomList, sym } from "@/lib/rooms";

type Props = { p: HotelProfile; setKb: (patch: Partial<HotelKB>) => void; setP: (p: HotelProfile) => void };

/** Rooms and "from" prices: what replies quote and what enquiry values are worked out from. */
export function RoomsSetup({ p, setKb, setP }: Props) {
  const { getToken } = useAuth();
  const kb = p.kb || {};
  const rows: RoomType[] = kb.roomTypes?.length ? kb.roomTypes : roomList(kb);
  const cur = kb.currency || "USD";
  const [note, setNote] = useState("");
  const setRows = (next: RoomType[]) => setKb({ roomTypes: next, ...(kb.sharePrices === undefined ? { sharePrices: true } : {}) });
  const edit = (i: number, patch: Partial<RoomType>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const importPage = async () => {
    setNote("");
    try {
      const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "get", idToken: await getToken() }) });
      const d = (await r.json()) as { listing?: { rooms?: { label: string; detail?: string; price?: number | null }[]; country?: string; bookingUrl?: string } };
      const list = (d.listing?.rooms || []).map((x) => ({ ...(parseRoomLine(`${x.label}, ${x.detail || ""}`) || { name: x.label }), name: x.label, price: x.price ?? null }));
      if (!list.length) { setNote("Your hotel page has no room types yet. Add them here."); return; }
      setKb({ roomTypes: list, currency: kb.currency || currencyFor(d.listing?.country), sharePrices: kb.sharePrices ?? true });
      if (!p.bookingUrl && d.listing?.bookingUrl) setP({ ...p, bookingUrl: d.listing.bookingUrl, kb: { ...kb, roomTypes: list, currency: kb.currency || currencyFor(d.listing?.country), sharePrices: kb.sharePrices ?? true } });
      setNote(`Imported ${list.length} room type${list.length === 1 ? "" : "s"}. Check the prices, then save.`);
    } catch { setNote("Couldn't read your hotel page. Add rooms by hand."); }
  };

  return (
    <section className="card hs-card" id="rooms">
      <div className="hp-h hp-row">
        <div><h2>Rooms and rates</h2><p>Replies quote these as &quot;from&quot; prices. Enquiry values are worked out from them.</p></div>
        <label className="hs-cur">Currency
          <select className="input" value={cur} onChange={(e) => setKb({ currency: e.target.value })}>{CURRENCIES.map(([c]) => <option key={c} value={c}>{c}</option>)}</select>
        </label>
      </div>
      {rows.length === 0 ? (
        <div className="hs-empty">
          <b>No room types yet</b>
          <span>Add each room type with its lowest nightly price. Replies use them to suggest rooms.</span>
          <span className="hs-empty-b"><button type="button" className="btn btn-sm" onClick={importPage}>Import from my hotel page</button><button type="button" className="btn btn-o btn-sm" onClick={() => setRows([{ name: "", sleeps: 2, price: null }])}>Add by hand</button></span>
          {note && <span className="hs-note" role="status">{note}</span>}
        </div>
      ) : <>
      <div className="hs-table" role="table" aria-label="Room types">
        <div className="hs-tr hs-th" role="row"><span role="columnheader">Room type</span><span role="columnheader">Sleeps</span><span role="columnheader">From, per night</span><span /></div>
        {rows.map((r, i) => (
          <div key={i} className="hs-tr" role="row">
            <input className="input" value={r.name} onChange={(e) => edit(i, { name: e.target.value })} placeholder="Deluxe King" aria-label="Room type" />
            <input className="input" inputMode="numeric" value={r.sleeps ?? ""} onChange={(e) => edit(i, { sleeps: Number(e.target.value.replace(/\D/g, "")) || null })} placeholder="2" aria-label="Sleeps" />
            <span className="hs-money"><i aria-hidden>{sym(cur)}</i><input className="input" inputMode="numeric" value={r.price ?? ""} onChange={(e) => edit(i, { price: Number(e.target.value.replace(/[^\d]/g, "")) || null })} placeholder="220" aria-label="Price from, per night" /></span>
            <button type="button" className="hp-x" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label={`Remove ${r.name || "room"}`}>×</button>
          </div>
        ))}
      </div>
      <div className="hs-acts">
        <button type="button" className="btn btn-o btn-sm" onClick={() => setRows([...rows, { name: "", sleeps: 2, price: null }])}>Add room type</button>
        <button type="button" className="ov-link hs-link" onClick={importPage}>Import again</button>
        {note && <span className="hs-note" role="status">{note}</span>}
      </div>
      <div className="hs-switch"><span><b>Show prices in replies</b><em>As &quot;from {sym(cur)}… a night&quot;. Final rates stay on your booking engine.</em></span><button type="button" role="switch" className="sw" aria-checked={kb.sharePrices ?? true} aria-label="Show prices in replies" onClick={() => setKb({ sharePrices: !(kb.sharePrices ?? true) })}><span /></button></div>
      </>}
      <div className="hp-grid">
        <label className="field">Taxes and fees <span className="hp-opt">Optional</span><input className="input" value={kb.taxes ?? ""} onChange={(e) => setKb({ taxes: e.target.value })} placeholder="14.75% hotel tax, $25 resort fee per night" /></label>
        <label className="field">Deposit and payment <span className="hp-opt">Optional</span><input className="input" value={kb.deposit ?? ""} onChange={(e) => setKb({ deposit: e.target.value })} placeholder="First night charged at booking" /></label>
      </div>
    </section>
  );
}
