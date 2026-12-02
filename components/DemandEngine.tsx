"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { distShort } from "@/lib/stays";

type D = { building: boolean; problems: string[]; website: string; published: boolean; slug: string | null; bookingUrl: boolean; clicksMonth: number; eventsCount?: number; fromEvents: number; clicksTotal: number; events: { slug: string; name: string; date: string; venue: string; country?: string; miles: number | null }[] };
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

const STEPS = ["Reading your website", "Picking your best photos", "Writing your description", "Finding your booking link", "Putting your page live"];
/** While the page is built: each step appears in turn, works for a moment, then ticks off. The last one keeps working until the page is live. */
export function BuildSteps({ site, light }: { site: string; light?: boolean }) {
  const [n, setN] = useState(0);
  useEffect(() => { const t = setInterval(() => setN((x) => Math.min(STEPS.length - 1, x + 1)), 6000); return () => clearInterval(t); }, []);
  return (
    <div className={light ? "bs light" : "demand-status bs"}>
      <div className="bs-top"><span className="bs-ring" aria-hidden><i>{n + 1}</i></span><b>Step {n + 1} of {STEPS.length}{light ? "" : ` · Building your page${site ? ` from ${site.replace(/^https?:\/\//, "").replace(/\/$/, "")}` : ""}`}</b><span className="muted bs-pct" style={{ marginLeft: "auto", fontSize: 13 }}>{Math.round(((n + 0.5) / STEPS.length) * 100)}%</span></div>
      <div className="bs-bar" aria-hidden><i style={{ width: `${((n + 1) / STEPS.length) * 100}%` }} /></div>
      <ol className="bs-steps">
        {STEPS.map((t, i) => (
          <li key={t} className={i < n ? "done" : i === n ? "now" : "next"} style={{ animationDelay: `${i * 0.08}s` }}><span className="bs-ico" aria-hidden>{i < n ? "✓" : <i>{i + 1}</i>}</span>{t}{i === n ? <span className="bs-dots" aria-hidden /> : null}</li>
        ))}
      </ol>
    </div>
  );
}

/** Dashboard card: Event Radar setup, with nothing for the hotel to do except publish its page once. */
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
  if (on) {
    // Live page being refreshed from the website: a quiet one-line status.
    if (!d.building) return null;
    return <section className="ov-card ov-pad er-mini"><span className="er-live" aria-hidden />Refreshing your hotel page from your website…</section>;
  }
  const host = (d.website || site).replace(/^https?:\/\//, "").replace(/\/$/, "");
  return (
    <section className="ov-card er">
      <div className="er-main">
        <span className="er-chip"><span className="er-dot" aria-hidden />Event Radar · Not live yet</span>
        <h2 className="er-h">Turn local events into direct bookings</h2>
        <p className="er-sub">We build your hotel page from your website, match it to concerts, games and shows nearby, and send those travellers to your booking engine.</p>
        {d.building ? <BuildSteps site={host} light /> : (
          <>
            {d.problems.length > 0 && d.website && <p className="er-warn">Almost there: {d.problems.join(" ")} <Link href="/hotel-page" className="ov-link">Finish on Hotel page →</Link></p>}
            <form onSubmit={build} className="er-form">
              <label className="er-in"><span aria-hidden>https://</span><input inputMode="url" placeholder="yourhotel.com" value={site.replace(/^https?:\/\//, "")} onChange={(e) => setSite(e.target.value)} aria-label="Your hotel website" required /></label>
              <button className="btn btn-teal" disabled={busy}>{busy ? "Starting…" : d.website ? "Rebuild my page" : "Build my page"}</button>
            </form>
            {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
          </>
        )}
      </div>
      <ol className="er-steps" aria-label="How it works">
        <li><span className="er-n">1</span><span><b>Hotel page</b><em>Built from your website in about a minute</em></span></li>
        <li><span className="er-n">2</span><span><b>Events nearby</b><em>Matched every day, each with its own page</em></span></li>
        <li><span className="er-n">3</span><span><b>Booking clicks</b><em>Straight to your booking engine, no commission</em></span></li>
      </ol>
    </section>
  );
}
