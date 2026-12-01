"use client";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { useLeads } from "@/lib/store";
import { useDemand } from "@/lib/useDemand";
import { TYPE_LABEL } from "@/lib/inbox/analyze";
import { lineTotal, nightsBetween, proposalTotal, roomOptions, usd2, type Proposal, type ProposalLine } from "@/lib/proposal";

const proper = (n = "") => { const t = n.trim(); return t && t === t.toUpperCase() ? t.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : t; };
const plus = (days: number) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

function Editor() {
  const q = useSearchParams();
  const { user, getToken } = useAuth();
  const { profile } = useProfile(user?.uid);
  const [leads] = useLeads(user?.uid);
  const { d: demand } = useDemand();
  const lead = leads.find((l) => l.id === q.get("lead"));
  const [p, setP] = useState<Partial<Proposal> | null>(null);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean; link?: string } | null>(null);
  const [busy, setBusy] = useState("");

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
      const kind = lead ? (lead.type === "wedding" ? "wedding" : lead.type === "corporate" ? "team's stay" : lead.type === "group" ? "group stay" : "stay") : "stay";
      setP({
        leadId: lead?.id, guestName: lead?.guestName || "", guestEmail: lead?.guestEmail || "",
        title: `Your ${kind} at ${proper(profile.name)}`,
        intro: `${lead?.guestName ? `Dear ${lead.guestName.split(" ")[0]},\n\n` : ""}Thank you for considering ${proper(profile.name)}. Here is what we'd suggest for your ${kind}. Everything can be adjusted, so just let us know what you'd like to change.`,
        arrival: lead?.arrival || null, departure: lead?.departure || null,
        // Nothing is added for the hotel: they pick the rooms they want to offer.
        rooms: [],
        extras: [],
        terms: [profile.kb?.cancellation && `Cancellation: ${profile.kb.cancellation}`, profile.kb?.checkIn && `Check-in: ${profile.kb.checkIn}`, profile.kb?.checkOut && `Check-out: ${profile.kb.checkOut}`, "Rooms are held once you accept and we confirm availability."].filter(Boolean).join("\n"),
        validUntil: lead?.arrival && lead.arrival <= plus(15) ? (lead.arrival > plus(2) ? new Date(new Date(lead.arrival + "T12:00:00").getTime() - 864e5).toISOString().slice(0, 10) : plus(1)) : plus(14),
        hotel: { name: proper(profile.name), bookingUrl: profile.bookingUrl || "", town: (demand?.town || profile.town || "").split(",")[0].trim(), address: profile.address, color: profile.color, signer: profile.signer, signerRole: profile.signerRole, email: profile.replyEmail || user?.email || "", website: profile.website },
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
  // Both throw on failure, so each button says what broke right beside it.
  const doSave = async () => { setBusy("save"); setMsg(null); try { await save(); } finally { setBusy(""); } };
  const doSend = async () => {
    setBusy("send"); setMsg(null);
    try { const s = await save(); const r = await api("send", { id: s.id }); setP({ ...s, status: s.status === "viewed" ? "viewed" : "sent", sentAt: Date.now() }); setMsg({ t: `Sent to ${s.guestEmail}. You'll get an email when they answer.`, link: r.link }); }
    finally { setBusy(""); }
  };

  const stayNights = nightsBetween(p.arrival || null, p.departure || null) || lead?.nights || 1;
  const cols = (k: "rooms" | "extras") => (k === "rooms" ? "minmax(0,2fr) 64px 64px 96px 92px 28px" : "minmax(0,2fr) 64px 96px 92px 28px");
  const lines = (k: "rooms" | "extras", title: string, hint: string) => {
    const list = (p[k] || []) as ProposalLine[];
    const upd = (i: number, patch: Partial<ProposalLine>) => set({ [k]: list.map((l, j) => (j === i ? { ...l, ...patch } : l)) } as Partial<Proposal>);
    const add = (line: Partial<ProposalLine>) => set({ [k]: [...list, { label: "", detail: "", qty: 1, price: 0, ...(k === "rooms" ? { nights: stayNights } : {}), ...line }] } as Partial<Proposal>);
    return (
      <div className="pr-sec">
        <div className="pr-sec-h"><b>{title}</b><span className="muted">{hint}</span></div>
        {list.length > 0 && <div className="pr-cols muted" style={{ gridTemplateColumns: cols(k) }}><span>Item</span><span>{k === "rooms" ? "Rooms" : "Qty"}</span>{k === "rooms" && <span>Nights</span>}<span>{k === "rooms" ? "$ / night" : "$ each"}</span><span style={{ textAlign: "right" }}>Total</span><span /></div>}
        {list.map((l, i) => (
          <div key={i} className="pr-line prop-line" style={{ gridTemplateColumns: cols(k) }}>
            <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <input className="input" value={l.label} disabled={locked} placeholder={k === "rooms" ? "Room type" : "e.g. Welcome dinner for 40"} onChange={(e) => upd(i, { label: e.target.value })} />
              <input className="input pr-detail" value={l.detail || ""} disabled={locked} placeholder="Details (optional)" onChange={(e) => upd(i, { detail: e.target.value })} />
            </span>
            <input className="input" inputMode="numeric" aria-label="Quantity" value={l.qty} disabled={locked} onChange={(e) => upd(i, { qty: Number(e.target.value.replace(/\D/g, "")) })} />
            {k === "rooms" && <input className="input" inputMode="numeric" aria-label="Nights" value={l.nights ?? ""} disabled={locked} onChange={(e) => upd(i, { nights: Number(e.target.value.replace(/\D/g, "")) })} />}
            <input className="input" inputMode="decimal" aria-label={k === "rooms" ? "Price per night" : "Price"} value={l.price || ""} placeholder="0" disabled={locked} onChange={(e) => upd(i, { price: Number(e.target.value.replace(/[^\d.]/g, "")) })} />
            <span className="pr-tot">{usd2(lineTotal(l))}</span>
            <button type="button" className="pr-x" aria-label="Remove line" disabled={locked} onClick={() => set({ [k]: list.filter((_, j) => j !== i) } as Partial<Proposal>)}>×</button>
          </div>
        ))}
        {!locked && (
          <div className="pr-add">
            {k === "rooms" && opts.map((o) => <button key={o.label} type="button" className="pr-chip" onClick={() => add({ label: o.label, detail: o.detail, price: o.price })}>+ {o.label}{o.price ? <i>${o.price}</i> : null}</button>)}
            <button type="button" className="pr-chip ghost" onClick={() => add({})}>{k === "rooms" ? (opts.length ? "+ Other room" : "+ Add a room") : "+ Add an item"}</button>
          </div>
        )}
      </div>
    );
  };
  const writeIntro = async () => {
    setBusy("ai"); setMsg(null);
    try {
      const r = await fetch("/api/inbox", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "aiIntro", idToken: await getToken(), guestName: p.guestName, guestText: lead?.snippet || "", kind: lead?.type || "stay", fallback: p.intro, hotel: { name: proper(profile.name), voice: profile.voice, loves: profile.loves, town: profile.town } }) });
      const d = await r.json().catch(() => ({}));
      if (d.text) set({ intro: d.text }); else setMsg({ t: d.error || "Couldn't write it this time.", bad: true });
    } catch { setMsg({ t: "Couldn't write it this time.", bad: true }); }
    setBusy("");
  };

  const statusText: Record<string, string> = { draft: "Draft", sent: "Sent, not opened yet", viewed: "Opened by the guest", accepted: "Accepted ✓", declined: "Declined" };
  const fmtD = (d?: string | null) => (d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : "—");
  return (
    <div className="pr">
      <Link href="/inbox" className="muted" style={{ fontSize: 14 }}>← Back to inbox</Link>
      <div className="pr-head">
        <div>
          <span className="label">Proposal{lead ? ` · ${TYPE_LABEL[lead.type]} enquiry` : ""}</span>
          <h1>{p.guestName ? <>For <em className="ph-name">{p.guestName}</em></> : "New proposal"}</h1>
        </div>
        <span className="pill" style={{ background: p.status === "accepted" ? "var(--meadow)" : p.status === "declined" ? "#fbe9ec" : "#f0eee8" }}>{statusText[p.status || "draft"]}</span>
      </div>

      <div className="pr-grid">
        <div className="pr-main">
          {lead?.snippet && <div className="pr-ask"><span className="rp-k">{lead.guestName} wrote</span><p>{lead.snippet}</p></div>}
          <section className="card pr-card">
            <div className="grid-2" style={{ gap: 12 }}>
              <label className="field">Guest name<input className="input" value={p.guestName || ""} disabled={locked} onChange={(e) => set({ guestName: e.target.value })} /></label>
              <label className="field">Guest email<input className="input" type="email" value={p.guestEmail || ""} disabled={locked} onChange={(e) => set({ guestEmail: e.target.value })} /></label>
            </div>
            <div className="pr-dates">
              <label className="field">Check-in<input className="input" type="date" value={p.arrival || ""} disabled={locked} onChange={(e) => { const a = e.target.value || null; const n = nightsBetween(a, p.departure || null); set({ arrival: a, ...(n ? { rooms: (p.rooms || []).map((r) => ({ ...r, nights: n })) } : {}) }); }} /></label>
              <label className="field">Check-out<input className="input" type="date" value={p.departure || ""} disabled={locked} onChange={(e) => { const d = e.target.value || null; const n = nightsBetween(p.arrival || null, d); set({ departure: d, ...(n ? { rooms: (p.rooms || []).map((r) => ({ ...r, nights: n })) } : {}) }); }} /></label>
              <label className="field">Offer held until<input className="input" type="date" value={p.validUntil || ""} disabled={locked} onChange={(e) => set({ validUntil: e.target.value || null })} /></label>
            </div>
            {!p.arrival && lead && <p className="pr-warn">The guest hasn&apos;t given dates yet. Add them here once they reply, or send the proposal without dates.</p>}
            <label className="field">Title<input className="input" value={p.title || ""} disabled={locked} onChange={(e) => set({ title: e.target.value })} /></label>
            <label className="field"><span style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>Message{!locked && <button type="button" className="pr-ai" disabled={!!busy} onClick={writeIntro}>{busy === "ai" ? "Writing…" : "✨ Write with AI"}</button>}</span>
              <div className={busy === "ai" ? "ai-writing" : undefined} style={{ position: "relative" }}><textarea className="input" rows={5} value={p.intro || ""} disabled={locked} onChange={(e) => set({ intro: e.target.value })} style={{ width: "100%", boxSizing: "border-box" }} />{busy === "ai" && <span className="ai-badge"><span className="bs-ring" />Writing your message…</span>}</div>
            </label>
          </section>

          <section className="card pr-card">
            {lines("rooms", "Rooms", "Pick the rooms you want to offer. Nothing is added for you.")}
            {lines("extras", "Meals, events and extras", "Optional: dinners, transfers, meeting space…")}
            {!opts.length && <p className="muted" style={{ fontSize: 13, margin: 0 }}>Save your room types and prices in <Link href="/settings#answers">Hotel profile → Answers for guest emails</Link> to add them here in one click.</p>}
          </section>

          <section className="card pr-card">
            <label className="field">Terms <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>Deposit, cancellation, taxes, what&apos;s included</span><textarea className="input" rows={5} value={p.terms || ""} disabled={locked} onChange={(e) => set({ terms: e.target.value })} /></label>
          </section>
        </div>

        <aside className="pr-side card">
          {p.status === "accepted" && (p.bookedAt
            ? <div className="pr-state ok">✓ Booked and paid · Confirmed</div>
            : p.hotel?.bookingUrl ? <div className="pr-state wait"><b>Accepted · waiting for booking</b><span>{p.bookClickedAt ? "The guest opened your booking page." : "The guest was sent to your booking page to pay."} When the reservation arrives, mark it here.</span><Button size="sm" disabled={!!busy && busy !== "booked"} onClick={async () => { setBusy("booked"); try { const r = (await api("booked", { id: p.id })) as Proposal; setP(r); setMsg({ t: "Marked as booked. The enquiry is now Confirmed." }); } finally { setBusy(""); } }} loadingLabel="Saving…" successLabel="Confirmed" errorText={(e) => `${(e as Error).message || "Couldn't save."} Try again.`}>Booking received</Button></div>
            : <div className="pr-state ok">✓ Accepted · Confirmed</div>)}
          <span className="rp-k">Summary</span>
          <div className="pr-sum">
            <div><span>Guest</span><b>{p.guestName || "—"}</b></div>
            <div><span>Check-in</span><b>{fmtD(p.arrival)}</b></div>
            <div><span>Check-out</span><b>{fmtD(p.departure)}</b></div>
            <div><span>Rooms</span><b>{(p.rooms || []).reduce((t, r) => t + (r.qty || 0), 0) || "—"}</b></div>
          </div>
          <div className="pr-total"><span>Total</span><b>{usd2(total)}</b></div>
          {!locked && <Button block disabled={(!!busy && busy !== "send") || !p.guestEmail || !(p.rooms || []).length}
            disabledReason={!p.guestEmail ? "Add the guest's email to send." : !(p.rooms || []).length ? "Add at least one room to send." : busy ? "Wait for the current step to finish." : undefined}
            confirm="Tap again to send" onClick={doSend} loadingLabel="Sending…" successLabel="Sent" errorText={(e) => `${(e as Error).message || "Couldn't send."} Check the details and try again.`}>{p.sentAt ? "Send again" : "Send to guest"}</Button>}
          {!locked && <Button block variant="outline" disabled={!!busy && busy !== "save"} disabledReason={busy && busy !== "save" ? "Wait for the current step to finish." : undefined} onClick={doSave} loadingLabel="Saving…" successLabel="Saved" errorText={(e) => `${(e as Error).message || "Couldn't save."} Try again.`}>Save draft</Button>}
          {p.id && p.status !== "draft" && <a className="db-link" style={{ textAlign: "center" }} href={`/p/${p.id}`} target="_blank" rel="noopener noreferrer">Open guest page ↗</a>}
          {msg && <p className={msg.bad ? "error" : "notice"} role="status" style={{ margin: 0 }}>{msg.t}{msg.link && !msg.bad && p.status !== "draft" ? <> <a href={msg.link} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", fontWeight: 600 }}>Open guest page</a></> : null}</p>}
          {p.respondedAt && <p className="notice" style={{ margin: 0 }}>{p.responseName || p.guestName} {p.status} on {new Date(p.respondedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}{p.responseNote ? `: “${p.responseNote}”` : ""}</p>}
          <p className="muted" style={{ fontSize: 12, margin: 0 }}>{p.hotel?.bookingUrl ? "When the guest accepts, they go straight to your booking engine on their dates to book and pay. It's Confirmed once you see the reservation." : <>The guest accepts or declines on a private page. <Link href="/hotel-page#booking">Add your booking link</Link> so they can book and pay right after accepting.</>}</p>
        </aside>
      </div>
    </div>
  );
}

export default function ProposalEditor() {
  return <Suspense fallback={<p className="muted" style={{ padding: 40 }}>Loading…</p>}><Editor /></Suspense>;
}
