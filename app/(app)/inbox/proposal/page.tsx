"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { useLeads } from "@/lib/store";
import { TYPE_LABEL } from "@/lib/inbox/analyze";
import { lineTotal, nightsBetween, proposalTotal, roomOptions, usd2, type Proposal, type ProposalLine } from "@/lib/proposal";

const plus = (days: number) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

function Editor() {
  const q = useSearchParams();
  const { user, getToken } = useAuth();
  const { profile } = useProfile(user?.uid);
  const [leads] = useLeads(user?.uid);
  const lead = leads.find((l) => l.id === q.get("lead"));
  const [p, setP] = useState<Partial<Proposal> | null>(null);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean; link?: string } | null>(null);
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState(false);

  const api = async (action: string, extra: object = {}) => {
    const r = await fetch("/api/proposal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, idToken: await getToken(), ...extra }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Something went wrong.");
    return d;
  };

  // Load the existing proposal for this enquiry, or start one from the enquiry and the hotel's saved answers.
  useEffect(() => {
    if (!profile || p || (q.get("lead") && !lead && !leads.length)) return;
    (async () => {
      const wanted = q.get("id") || lead?.proposalId;
      if (wanted) {
        const list = (await api("list").catch(() => [])) as Proposal[];
        const found = list.find((x) => x.id === wanted);
        if (found) { setP(found); return; }
      }
      const nights = lead ? (lead.nights || nightsBetween(lead.arrival, lead.departure) || 1) : 1;
      const opts = roomOptions(profile.kb?.rooms);
      const firstRoom = opts[0];
      const kind = lead ? (lead.type === "wedding" ? "wedding" : lead.type === "corporate" ? "team's stay" : lead.type === "group" ? "group stay" : "stay") : "stay";
      setP({
        leadId: lead?.id, guestName: lead?.guestName || "", guestEmail: lead?.guestEmail || "",
        title: `Your ${kind} at ${profile.name}`,
        intro: `${lead?.guestName ? `Dear ${lead.guestName.split(" ")[0]},\n\n` : ""}Thank you for considering ${profile.name}. Here is what we'd suggest for your ${kind}. Everything can be adjusted, so just let us know what you'd like to change.`,
        arrival: lead?.arrival || null, departure: lead?.departure || null,
        rooms: [{ label: firstRoom?.label || "Guest room", detail: firstRoom?.detail || "", qty: lead?.rooms || 1, nights, price: firstRoom?.price || profile.avgRate || 0 }],
        extras: lead?.type === "wedding" || lead?.type === "corporate" ? [{ label: lead.type === "wedding" ? "Ceremony and reception space" : "Meeting room", detail: "", qty: 1, price: 0 }] : [],
        terms: [profile.kb?.cancellation && `Cancellation: ${profile.kb.cancellation}`, profile.kb?.checkIn && `Check-in: ${profile.kb.checkIn}`, profile.kb?.checkOut && `Check-out: ${profile.kb.checkOut}`, "Rooms are held once you accept and we confirm availability."].filter(Boolean).join("\n"),
        validUntil: lead?.arrival && lead.arrival <= plus(15) ? (lead.arrival > plus(2) ? new Date(new Date(lead.arrival + "T12:00:00").getTime() - 864e5).toISOString().slice(0, 10) : plus(1)) : plus(14),
        hotel: { name: profile.name, town: profile.town, address: profile.address, color: profile.color, signer: profile.signer, signerRole: profile.signerRole, email: profile.replyEmail || user?.email || "", website: profile.website },
      });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, lead, leads.length]);

  const total = useMemo(() => (p ? proposalTotal({ rooms: p.rooms || [], extras: p.extras || [] }) : 0), [p]);
  if (!profile || !p) return <p className="muted" style={{ padding: 40 }}>Loading…</p>;
  const locked = p.status === "accepted" || p.status === "declined";
  const set = (patch: Partial<Proposal>) => setP({ ...p, ...patch });
  const opts = roomOptions(profile.kb?.rooms);

  const save = async () => { const saved = (await api("save", { proposal: p })) as Proposal; setP(saved); return saved; };
  const doSave = async () => { setBusy("save"); setMsg(null); try { const s = await save(); setMsg({ t: "Saved.", link: `/p/${s.id}` }); } catch (e) { setMsg({ t: (e as Error).message, bad: true }); } setBusy(""); };
  const doSend = async () => {
    setBusy("send"); setMsg(null);
    try { const s = await save(); const r = await api("send", { id: s.id }); setP({ ...s, status: s.status === "viewed" ? "viewed" : "sent", sentAt: Date.now() }); setConfirm(false); setMsg({ t: `Sent to ${s.guestEmail}. You'll get an email when they answer.`, link: r.link }); }
    catch (e) { setMsg({ t: (e as Error).message, bad: true }); }
    setBusy("");
  };

  const lines = (k: "rooms" | "extras", title: string, addLabel: string) => {
    const list = (p[k] || []) as ProposalLine[];
    const upd = (i: number, patch: Partial<ProposalLine>) => set({ [k]: list.map((l, j) => (j === i ? { ...l, ...patch } : l)) } as Partial<Proposal>);
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <b style={{ fontWeight: 500 }}>{title}</b>
        {list.map((l, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: k === "rooms" ? "minmax(0,2fr) 70px 80px 100px 90px 28px" : "minmax(0,2fr) 70px 100px 90px 28px", gap: 6, alignItems: "center" }} className="prop-line">
            <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {k === "rooms" && opts.length > 0 ? (
                <select className="input" style={{ minHeight: 40 }} value={opts.some((o) => o.label === l.label) ? l.label : "__custom"} disabled={locked} onChange={(e) => { const o = opts.find((x) => x.label === e.target.value); if (o) upd(i, { label: o.label, detail: o.detail, price: o.price || l.price }); else upd(i, { label: "" }); }}>
                  {opts.map((o) => <option key={o.label} value={o.label}>{o.label}</option>)}
                  <option value="__custom">Something else…</option>
                </select>
              ) : null}
              {(k !== "rooms" || !opts.some((o) => o.label === l.label)) && <input className="input" style={{ minHeight: 40 }} value={l.label} disabled={locked} placeholder={k === "rooms" ? "Room type" : "e.g. Welcome dinner for 40"} onChange={(e) => upd(i, { label: e.target.value })} />}
              <input className="input" style={{ minHeight: 34, fontSize: 13 }} value={l.detail || ""} disabled={locked} placeholder="Details (optional)" onChange={(e) => upd(i, { detail: e.target.value })} />
            </span>
            <input className="input" style={{ minHeight: 40 }} inputMode="numeric" aria-label="Quantity" value={l.qty} disabled={locked} onChange={(e) => upd(i, { qty: Number(e.target.value.replace(/\D/g, "")) })} />
            {k === "rooms" && <input className="input" style={{ minHeight: 40 }} inputMode="numeric" aria-label="Nights" value={l.nights ?? ""} disabled={locked} onChange={(e) => upd(i, { nights: Number(e.target.value.replace(/\D/g, "")) })} />}
            <input className="input" style={{ minHeight: 40 }} inputMode="decimal" aria-label={k === "rooms" ? "Price per night" : "Price"} value={l.price} disabled={locked} onChange={(e) => upd(i, { price: Number(e.target.value.replace(/[^\d.]/g, "")) })} />
            <span style={{ textAlign: "right", fontWeight: 500 }}>{usd2(lineTotal(l))}</span>
            <button type="button" aria-label="Remove line" disabled={locked} onClick={() => set({ [k]: list.filter((_, j) => j !== i) } as Partial<Proposal>)} style={{ border: 0, background: "none", cursor: "pointer", fontSize: 18, color: "var(--lichen)" }}>×</button>
          </div>
        ))}
        <div className="muted" style={{ fontSize: 12, display: "grid", gridTemplateColumns: k === "rooms" ? "minmax(0,2fr) 70px 80px 100px 90px 28px" : "minmax(0,2fr) 70px 100px 90px 28px", gap: 6 }}><span /><span>{k === "rooms" ? "Rooms" : "Qty"}</span>{k === "rooms" && <span>Nights</span>}<span>{k === "rooms" ? "$ / night" : "$ each"}</span><span /></div>
        {!locked && <button type="button" className="auth-link" style={{ alignSelf: "flex-start", fontSize: 14 }} onClick={() => set({ [k]: [...list, { label: k === "rooms" ? opts[0]?.label || "" : "", detail: k === "rooms" ? opts[0]?.detail || "" : "", qty: 1, nights: k === "rooms" ? (list[0]?.nights || 1) : undefined, price: k === "rooms" ? opts[0]?.price || 0 : 0 }] } as Partial<Proposal>)}>{addLabel}</button>}
      </div>
    );
  };

  const statusText: Record<string, string> = { draft: "Draft", sent: "Sent, not opened yet", viewed: "Opened by the guest", accepted: "Accepted ✓", declined: "Declined" };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 980 }}>
      <Link href="/inbox" className="muted" style={{ fontSize: 14 }}>← Back to inbox</Link>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <div>
          <span className="label">Proposal{lead ? ` · ${TYPE_LABEL[lead.type]} enquiry` : ""}</span>
          <h1 style={{ fontSize: "clamp(32px,4vw,44px)", lineHeight: 1.05, marginTop: 6 }}>{p.guestName ? `For ${p.guestName}` : "New proposal"}</h1>
        </div>
        <span className="pill" style={{ background: p.status === "accepted" ? "var(--meadow)" : p.status === "declined" ? "#fbe9ec" : "#f0eee8" }}>{statusText[p.status || "draft"]}</span>
      </div>

      <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="grid-2" style={{ gap: 12 }}>
          <label className="field">Guest name<input className="input" value={p.guestName || ""} disabled={locked} onChange={(e) => set({ guestName: e.target.value })} /></label>
          <label className="field">Guest email<input className="input" type="email" value={p.guestEmail || ""} disabled={locked} onChange={(e) => set({ guestEmail: e.target.value })} /></label>
        </div>
        <label className="field">Title<input className="input" value={p.title || ""} disabled={locked} onChange={(e) => set({ title: e.target.value })} /></label>
        <div className="grid-4" style={{ gap: 12 }}>
          <label className="field">Check-in<input className="input" type="date" value={p.arrival || ""} disabled={locked} onChange={(e) => { const a = e.target.value || null; const n = nightsBetween(a, p.departure || null); set({ arrival: a, ...(n ? { rooms: (p.rooms || []).map((r) => ({ ...r, nights: n })) } : {}) }); }} /></label>
          <label className="field">Check-out<input className="input" type="date" value={p.departure || ""} disabled={locked} onChange={(e) => { const d = e.target.value || null; const n = nightsBetween(p.arrival || null, d); set({ departure: d, ...(n ? { rooms: (p.rooms || []).map((r) => ({ ...r, nights: n })) } : {}) }); }} /></label>
          <label className="field">Held until<input className="input" type="date" value={p.validUntil || ""} disabled={locked} onChange={(e) => set({ validUntil: e.target.value || null })} /></label>
        </div>
        <label className="field">Message<textarea className="input" rows={4} value={p.intro || ""} disabled={locked} onChange={(e) => set({ intro: e.target.value })} /></label>
      </section>

      <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 20 }}>
        {lines("rooms", "Rooms", "+ Add rooms")}
        {lines("extras", "Events, meals and extras", "+ Add an item")}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 16, alignItems: "baseline", borderTop: "2px solid var(--ink)", paddingTop: 12 }}><span>Total</span><b style={{ fontSize: 28, fontWeight: 500 }}>{usd2(total)}</b></div>
        {!opts.length && <p className="muted" style={{ fontSize: 13 }}>Tip: add your room types and prices in <Link href="/settings#answers">Hotel profile → Answers for guest emails</Link> to pick them here.</p>}
      </section>

      <section className="card" style={{ padding: 24 }}>
        <label className="field">Terms <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>Deposit, cancellation, taxes, what&apos;s included</span><textarea className="input" rows={5} value={p.terms || ""} disabled={locked} onChange={(e) => set({ terms: e.target.value })} /></label>
      </section>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        {!locked && <button className="btn btn-o" disabled={!!busy} onClick={doSave}>{busy === "save" ? "Saving…" : "Save draft"}</button>}
        {p.id && <a className="btn btn-o" href={`/p/${p.id}`} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (p.status === "draft") { e.preventDefault(); setMsg({ t: "Send it first; the guest page opens once it's sent. The preview below shows how it looks." }); } }}>Open guest page</a>}
        {!locked && (!confirm
          ? <button className="btn" disabled={!!busy || !p.guestEmail} onClick={() => setConfirm(true)}>{p.sentAt ? "Send again" : "Send to guest"}</button>
          : <><button className="btn" disabled={!!busy} onClick={doSend}>{busy === "send" ? "Sending…" : `Send to ${p.guestEmail}`}</button><button className="btn btn-o" onClick={() => setConfirm(false)}>Cancel</button></>)}
      </div>
      {msg && <p className={msg.bad ? "error" : "notice"} role="status">{msg.t}{msg.link && !msg.bad && p.status !== "draft" ? <> <a href={msg.link} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", fontWeight: 600 }}>Open guest page</a></> : null}</p>}
      {p.respondedAt && <p className="notice">{p.responseName || p.guestName} {p.status} on {new Date(p.respondedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}{p.responseNote ? `: “${p.responseNote}”` : ""}</p>}
      <p className="muted" style={{ fontSize: 12 }}>The guest gets a private link from your address. They can accept or decline on the page, and you get an email straight away. Accepting marks the enquiry Confirmed and adds them to your automatic guest emails.</p>
    </div>
  );
}

export default function ProposalEditor() {
  return <Suspense fallback={<p className="muted" style={{ padding: 40 }}>Loading…</p>}><Editor /></Suspense>;
}
