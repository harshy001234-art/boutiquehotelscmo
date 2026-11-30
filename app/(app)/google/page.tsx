"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useHotelDoc } from "@/lib/db";

type Check = { id: string; ok: boolean | null; title: string; detail: string };
type R = { website: string; booking: string; engine: string | null; engineOnGoogle: boolean; place: string; checks: Check[]; schema: object | null };
type Ticks = Record<string, boolean>;

const GREEN = "#1e7a46";
function Dot({ ok }: { ok: boolean | null }) {
  return <span aria-hidden style={{ flex: "0 0 auto", width: 24, height: 24, borderRadius: 99, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 700,
    background: ok ? GREEN : ok === false ? "#fbe3d6" : "var(--surface-2)", color: ok ? "#fff" : ok === false ? "#a5481c" : "var(--slate)", border: ok ? `1px solid ${GREEN}` : "1px solid var(--line)" }}>{ok ? "✓" : ok === false ? "!" : "·"}</span>;
}

export default function GooglePage() {
  const { user, getToken } = useAuth();
  const [r, setR] = useState<R | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const { value, save } = useHotelDoc<Ticks>(user?.uid, { sub: ["meta", "google"], localName: "google" });
  const ticks = value || {};
  const tick = (k: string, v: boolean) => save({ ...ticks, [k]: v });
  const copy = (t: string, k: string) => { navigator.clipboard?.writeText(t); setCopied(k); setTimeout(() => setCopied(""), 1800); };

  const run = useCallback(async () => {
    if (!user) return;
    setBusy(true);
    const res = await fetch("/api/stays", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "google", idToken: await getToken() }) }).catch(() => null);
    if (res?.ok) setR(await res.json());
    setBusy(false);
  }, [user, getToken]);
  useEffect(() => { run(); }, [run]);

  const q = encodeURIComponent(r?.place || "");
  const engine = r?.engine && !/booking\.com/i.test(r.engine) ? r.engine : "";
  const ask = `Hi${engine ? ` ${engine} team` : ""},\n\nPlease switch on Google free booking links for our hotel${r?.place ? ` (${r.place})` : ""}, so our direct rate shows on Google Search and Maps with a link to our booking page. If it's already on, could you confirm and tell us where to see the clicks?\n\nThank you!`;
  const manual: { id: string; title: string; body: React.ReactNode }[] = [
    { id: "found", title: "Your hotel shows up on Google", body: <>Search <a href={`https://www.google.com/search?q=${q}`} target="_blank" rel="noopener noreferrer">your hotel on Google</a> and on <a href={`https://www.google.com/maps/search/${q}`} target="_blank" rel="noopener noreferrer">Google Maps</a>. You should see a box with your photos, address and reviews.</> },
    { id: "claimed", title: "You manage your Google Business Profile", body: <>Open <a href="https://business.google.com/" target="_blank" rel="noopener noreferrer">business.google.com</a> with the hotel&apos;s Google account. If it says someone else manages it, request access there. Verification is free; Google may ask for a video or a code.</> },
    { id: "links", title: "Your website and booking link are on the profile", body: <>In the profile, set <b>Website</b> to {r?.website ? <code style={{ fontSize: 12.5 }}>{r.website.replace(/^https?:\/\//, "")}</code> : "your website"} and add your booking page as the <b>booking link</b>, so “Book” goes to you, not an OTA.</> },
    { id: "fbl", title: "Free booking links are switched on", body: <>Your booking engine sends your rates to Google. There&apos;s no cost for clicks on free booking links. Send them this:
      <pre style={{ whiteSpace: "pre-wrap", background: "var(--surface-2)", border: "1px solid var(--line)", borderRadius: 12, padding: 12, fontSize: 13, margin: "8px 0", fontFamily: "inherit" }}>{ask}</pre>
      <span style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}><button type="button" className="btn btn-o btn-sm" onClick={() => copy(ask, "ask")}>{copied === "ask" ? "Copied" : "Copy message"}</button>
      <a href="https://developers.google.com/hotels/connectivity-partners" target="_blank" rel="noopener noreferrer" style={{ fontSize: 13 }}>Google&apos;s partner list ↗</a></span></> },
    { id: "live", title: "Your own rate shows on Google", body: <>Search your hotel on Google with dates. Under “All options” you should see your own site next to the OTAs. That&apos;s the free booking link working.</> },
    { id: "reviews", title: "You reply to Google reviews", body: <>Replies show travellers someone cares. <Link href="/reviews">Draft replies in Reviews →</Link></> },
  ];
  const autoOk = (r?.checks || []).filter((c) => c.ok).length;
  const autoTotal = (r?.checks || []).filter((c) => c.ok !== null).length;
  const manOk = manual.filter((m) => ticks[m.id]).length;
  const done = autoOk + manOk, total = autoTotal + manual.length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 920 }}>
      <header style={{ display: "flex", justifyContent: "space-between", gap: 20, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxWidth: 600 }}>
          <span className="label">Free traffic from Google</span>
          <h1 style={{ fontSize: "clamp(34px,4vw,46px)", lineHeight: 1.05 }}>Get booked from Google</h1>
          <p className="muted" style={{ fontSize: 15 }}>Travellers search your hotel on Google before they book. These steps put your own website and rate there, next to the OTAs, at no cost per click.</p>
        </div>
        <div aria-label={`${done} of ${total} done`} style={{ width: 112, height: 112, borderRadius: 99, display: "grid", placeItems: "center", background: `conic-gradient(${GREEN} ${pct * 3.6}deg, var(--surface-2) 0)` }}>
          <div style={{ width: 90, height: 90, borderRadius: 99, background: "#fff", display: "grid", placeItems: "center", textAlign: "center" }}>
            <span><b style={{ fontSize: 26, fontWeight: 600 }}>{done}</b><span className="muted">/{total}</span><br /><small className="muted">done</small></span>
          </div>
        </div>
      </header>

      <section className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <h2 style={{ fontSize: 20 }}>We checked for you</h2>
          <button type="button" className="btn btn-o btn-sm" onClick={run} disabled={busy}>{busy ? "Checking…" : "Check again"}</button>
        </div>
        {!r ? <span className="skel" style={{ height: 160 }} /> : r.checks.map((c) => (
          <div key={c.id} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <Dot ok={c.ok} />
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}><b style={{ fontWeight: 600, fontSize: 15 }}>{c.title}</b><span className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>{c.detail}</span></div>
          </div>
        ))}
        {r && (!r.website || !r.booking) && <Link href="/hotel-page" className="btn btn-sm" style={{ alignSelf: "flex-start" }}>Add {!r.website ? "website" : "booking link"} on Hotel page</Link>}
        {r?.schema && <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <pre style={{ margin: 0, maxHeight: 180, overflow: "auto", background: "#0f1f1f", color: "#d9f2e6", borderRadius: 12, padding: 14, fontSize: 12 }}>{`<script type="application/ld+json">\n${JSON.stringify(r.schema, null, 2)}\n</script>`}</pre>
          <button type="button" className="btn btn-o btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => copy(`<script type="application/ld+json">\n${JSON.stringify(r.schema, null, 2)}\n</script>`, "schema")}>{copied === "schema" ? "Copied" : "Copy code"}</button>
        </div>}
      </section>

      <section className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 4 }}>
        <h2 style={{ fontSize: 20, marginBottom: 8 }}>Do once on Google</h2>
        {manual.map((m, i) => (
          <div key={m.id} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 0", borderTop: i ? "1px solid var(--line)" : "none" }}>
            <Dot ok={ticks[m.id] ? true : null} />
            <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, minWidth: 0 }}>
              <b style={{ fontWeight: 600, fontSize: 15 }}>{m.title}</b>
              <div className="muted" style={{ fontSize: 14, lineHeight: 1.55 }}>{m.body}</div>
            </div>
            <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 13, fontWeight: 500, cursor: "pointer", color: ticks[m.id] ? GREEN : "var(--ink)", whiteSpace: "nowrap" }}>
              <input type="checkbox" checked={!!ticks[m.id]} onChange={(e) => tick(m.id, e.target.checked)} style={{ accentColor: GREEN, width: 15, height: 15 }} /> Done
            </label>
          </div>
        ))}
      </section>
    </div>
  );
}
