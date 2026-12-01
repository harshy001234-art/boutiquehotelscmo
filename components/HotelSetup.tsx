"use client";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import type { HotelKB, HotelProfile, RoomType } from "@/lib/profile";
import { CURRENCIES, currencyFor, parseRoomLine, roomList, sym } from "@/lib/rooms";

type Props = { p: HotelProfile; setKb: (patch: Partial<HotelKB>) => void; setP: (p: HotelProfile) => void; persist: (p: HotelProfile) => void; ready: boolean };

/** Rooms and "from" prices: what replies quote and what enquiry values are worked out from. */
export function RoomsSetup({ p, setKb, setP, persist, ready }: Props) {
  const { getToken } = useAuth();
  const kb = p.kb || {};
  const rows: RoomType[] = kb.roomTypes?.length ? kb.roomTypes : roomList(kb);
  const cur = kb.currency || "USD";
  const [note, setNote] = useState("");
  const [undo, setUndo] = useState<{ t: string; rows: RoomType[] } | null>(null);
  const setRows = (next: RoomType[]) => setKb({ roomTypes: next });
  const focusLast = useRef(false);
  useEffect(() => { if (focusLast.current) { focusLast.current = false; (document.querySelector("#rooms .hs-tr:last-child input") as HTMLInputElement | null)?.focus(); } });
  const addRow = () => { focusLast.current = true; setRows([...rows, { name: "", sleeps: 2, price: null }]); };
  const edit = (i: number, patch: Partial<RoomType>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const [finding, setFinding] = useState(false);
  const importPage = async (auto = false) => {
    setNote(""); setFinding(true);
    try {
      const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "findRooms", website: p.website || "", idToken: await getToken() }) });
      const d = (await r.json()) as { rooms?: RoomType[]; currency?: string; from?: string; site?: string };
      const list = (d.rooms || []).filter((x) => x.name);
      const next: HotelProfile = { ...p, kb: { ...kb, roomsTriedAt: Date.now(), ...(list.length ? { roomTypes: list, currency: kb.currency || d.currency || "USD" } : {}) } };
      // Replacing rooms the hotel typed in can be undone.
      if (!auto && list.length && rows.some((r) => r.name)) setUndo({ t: "Rooms replaced with what we found.", rows });
      setP(next);
      if (auto || list.length) persist(next);
      const host = (d.site || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      setNote(list.length ? `Found ${list.length} room type${list.length === 1 ? "" : "s"}${d.from === "site" && host ? ` on ${host}` : " on your hotel page"}.${list.some((x) => !x.price) ? " Add the prices your site doesn't show." : ""}` : auto ? "" : "We couldn't find room types on your website. Add them by hand.");
    } catch { if (!auto) setNote("Couldn't reach your website. Add rooms by hand."); }
    setFinding(false);
  };
  // First visit with no rooms: look for them once, without a click.
  const tried = useRef(false);
  useEffect(() => {
    if (!ready || tried.current || rows.length || kb.roomsTriedAt) return;
    tried.current = true; importPage(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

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
          {finding ? <><b><span className="hs-spin" aria-hidden />Looking for your rooms</b><span>Reading your hotel page and website. This takes a few seconds.</span></> : <>
          <b>No room types yet</b>
          <span>Add each room type with its lowest nightly price. Replies use them to suggest rooms.</span></>}
          <span className="hs-empty-b"><button type="button" className="btn btn-sm" disabled={finding} onClick={() => importPage()}>{finding ? "Looking…" : "Find my rooms"}</button><button type="button" className="btn btn-o btn-sm" onClick={addRow}>Add by hand</button></span>
          {note && <span className="hs-note" role="status">{note}</span>}
        </div>
      ) : <>
      <div className="hs-table" role="table" aria-label="Room types">
        <div className="hs-tr hs-th" role="row"><span role="columnheader">Room type</span><span role="columnheader">Sleeps</span><span role="columnheader">From, per night</span><span /></div>
        {rows.map((r, i) => (
          <div key={i} className="hs-tr" role="row">
            <input className={!r.name.trim() && (r.price || r.sleeps !== 2) ? "input bad" : "input"} value={r.name} onChange={(e) => edit(i, { name: e.target.value })} placeholder="Deluxe King" aria-label={`Room type ${i + 1}`} title={r.name} />
            <input className="input" inputMode="numeric" value={r.sleeps ?? ""} onChange={(e) => edit(i, { sleeps: Number(e.target.value.replace(/\D/g, "")) || null })} placeholder="2" aria-label="Sleeps" />
            <span className="hs-money"><i aria-hidden>{sym(cur)}</i><input className="input" inputMode="numeric" value={r.price ?? ""} onChange={(e) => edit(i, { price: Number(e.target.value.replace(/[^\d]/g, "")) || null })} onKeyDown={(e) => { if (e.key === "Enter" && i === rows.length - 1) { e.preventDefault(); addRow(); } }} placeholder="Price" aria-label={`From price per night, ${r.name || `room ${i + 1}`}`} /></span>
            <button type="button" className="hp-x" onClick={() => { setUndo({ t: `${r.name || "Room"} removed.`, rows }); setRows(rows.filter((_, j) => j !== i)); }} aria-label={`Remove ${r.name || "room"}`}>×</button>
          </div>
        ))}
      </div>
      <div className="hs-acts">
        <button type="button" className="ov-ghost hs-add" onClick={addRow}>+ Add room type</button>
        <button type="button" className="ov-ghost hs-add" disabled={finding} onClick={() => importPage()}>{finding ? "Looking…" : "Find on my website"}</button>
        {note && <span className="hs-note" role="status">{note}</span>}
      </div>
      {undo && <p className="hs-undo" role="status"><span>{undo.t}</span><button type="button" onClick={() => { setRows(undo.rows); setUndo(null); }}>Undo</button></p>}
      <p className="hs-foot">{rows.some((r) => r.price) ? <>Replies show these as &quot;from {sym(cur)}… a night&quot;. Final rates stay on your booking engine.</> : <>Add a price to show &quot;from&quot; rates in replies. Without one, replies only name the rooms.</>}</p>
      </>}
    </section>
  );
}
