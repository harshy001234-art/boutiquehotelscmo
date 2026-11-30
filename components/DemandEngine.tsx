"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { distShort } from "@/lib/stays";

type D = { building: boolean; problems: string[]; website: string; published: boolean; slug: string | null; bookingUrl: boolean; clicksMonth: number; eventsCount?: number; fromEvents: number; clicksTotal: number; events: { slug: string; name: string; date: string; venue: string; country?: string; miles: number | null }[] };
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Dashboard card: what the Demand Engine did this month, with nothing for the hotel to do except publish its page once. */
export function DemandEngine() {
  const { user, getToken } = useAuth();
  const [d, setD] = useState<D | null>(null);
  const [site, setSite] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!user) return;
    (async () => {
      const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "demand", idToken: await getToken() }) }).catch(() => null);
      if (r?.ok) { const j = (await r.json()) as D; setD(j); setSite((v) => v || j.website.replace(/^https?:\/\//, "")); }
    })();
  }, [user, getToken, tick]);
  // While the page is being built, check again every 6 seconds.
  useEffect(() => { if (!d?.building) return; const t = setTimeout(() => setTick((x) => x + 1), 6000); return () => clearTimeout(t); }, [d, tick]);
  const build = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "autobuild", idToken: await getToken(), website: site, force: true }) }).catch(() => null);
    setBusy(false);
    if (!r || !r.ok) { setErr(((await r?.json().catch(() => ({}))) as { error?: string })?.error || "Couldn't start. Please try again."); return; }
    setD((x) => (x ? { ...x, building: true } : x)); setTimeout(() => setTick((x) => x + 1), 4000);
  };
  if (!d) return null;

  const on = d.published;
  return (
    <section className={on ? "card demand" : "card demand demand-hero"} style={{ padding: on ? 24 : 32, display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ display: "inline-flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 600, letterSpacing: ".08em", textTransform: "uppercase", color: on ? "#1e7a46" : "var(--meadow)" }}>
            <span className={on ? "demand-dot on" : "demand-dot"} />Demand Engine · {on ? "On" : "Off"}
          </span>
          <h2 style={{ fontSize: on ? 22 : 30, letterSpacing: "-0.02em" }}>{on ? "New travellers, found for you" : "Get found by new travellers"}</h2>
          <p className="muted" style={{ fontSize: 14, maxWidth: 560 }}>{on
            ? "Every day we find concerts, games and shows near your hotel and publish a “where to stay” page for each one. Travellers land there and go straight to your booking page."
            : "Enter your website and we build your free hotel page from it, then find events near you every day and send their travellers to your own booking page."}</p>
        </div>
      </div>
      {d.building && on && <div className="demand-status" style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 14px", borderRadius: 14, background: "var(--surface-2)", fontSize: 14 }}><span className="demand-dot on" />Refreshing your page from your website…</div>}
      {!on && (d.building ? (
        <div className="demand-status" style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 14px", borderRadius: 14, background: "var(--surface-2)" }}>
          <span className="demand-dot on" /><span style={{ fontSize: 14 }}><b style={{ fontWeight: 600 }}>Building your page from your website…</b> <span className="muted">Photos, description and booking link. About a minute.</span></span>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {d.problems.length > 0 && d.website && <p className="muted" style={{ fontSize: 13.5, margin: 0 }}>Almost there. To go live: {d.problems.join(" ")} <Link href="/hotel-page">Finish on Hotel page →</Link></p>}
          <form onSubmit={build} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input className="input" style={{ flex: "1 1 240px", minHeight: 46 }} inputMode="url" placeholder="yourhotel.com" value={site} onChange={(e) => setSite(e.target.value)} aria-label="Your hotel website" required />
            <button className="btn" disabled={busy}>{busy ? "Starting…" : d.website ? "Rebuild from my website" : "Build my page from my website"}</button>
          </form>
          {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
        </div>
      ))}
      {on && <>
        <div className="demand-stats">
          <div><b>{d.eventsCount ?? d.events.length}</b><span>events near you, with a page</span></div>
          <div><b>{d.clicksMonth}</b><span>travellers sent to your booking page this month</span></div>
          <div><b>{d.fromEvents}</b><span>of them from event pages</span></div>
        </div>
        {!d.bookingUrl && <p className="notice" style={{ margin: 0 }}>Add your booking link on <Link href="/hotel-page">Hotel page</Link> so travellers can book directly. Until then they reach your page and can send a question.</p>}
        {d.events.length > 0 ? <ul className="demand-list">{d.events.slice(0, 4).map((e) => (
          <li key={e.slug}><a href={`/stays/events/${e.slug}`} target="_blank" rel="noopener">
            <span className="muted">{day(e.date)}</span><b>{e.name}</b><span className="muted">{e.venue}{e.miles != null ? ` · ${distShort(e.miles, e.country)}` : ""}</span><span aria-hidden>↗</span>
          </a></li>))}</ul>
          : <p className="muted" style={{ fontSize: 14 }}>Looking for events near you. New ones show up here within a day.</p>}
        {d.website && <form onSubmit={build} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 13 }}>
          <span className="muted">Changed your website? </span>
          <button className="auth-link" style={{ fontSize: 13 }} disabled={busy}>{busy ? "Starting…" : "Refresh my page from it"}</button>
          {d.slug && <a href={`/stays/hotel/${d.slug}`} target="_blank" rel="noopener" style={{ marginLeft: "auto" }}>View my page ↗</a>}
        </form>}
      </>}
    </section>
  );
}
