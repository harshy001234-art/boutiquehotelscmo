"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useAuth } from "@/lib/auth";
import { fmtDate, upcoming } from "@/lib/calendar";
import { useProfile } from "@/lib/profile";
import { useCampaigns, useGuests } from "@/lib/store";

export default function Dashboard() {
  const { user } = useAuth();
  const { profile } = useProfile(user?.uid);
  const [guests] = useGuests(user?.uid);
  const [campaigns] = useCampaigns(user?.uid);
  const occ = useMemo(() => upcoming(), []);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const due = occ.filter((o) => o.sendBy <= today).slice(0, 2);
  const next = occ.find((o) => o.sendBy > today);
  const first = (user?.name || "").split(" ")[0];
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const kpis = [
    { l: "Guests on your list", v: guests.length.toLocaleString("en-US"), d: guests.length ? "Ready to email" : "Import your first list", bg: "var(--mint)", href: "/guests" },
    { l: "Campaigns drafted", v: String(campaigns.length), d: campaigns.length ? "Saved in your studio" : "Write your first one", bg: "var(--lime)", href: "/campaigns/new" },
    { l: "Due now", v: String(due.length), d: due.length ? due.map((o) => o.name.split(" ")[0]).join(", ") : "You're on schedule", bg: "var(--lav)", href: "/calendar" },
    { l: "Next send date", v: next ? fmtDate(next.sendBy) : "–", d: next ? next.name : "", bg: "var(--blush)", href: "/calendar" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <section style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span className="label">{fmtDate(new Date(), { weekday: "long", month: "long", day: "numeric" })} · {profile?.name}</span>
          <h1 style={{ fontSize: "clamp(40px,4.6vw,56px)", lineHeight: 1 }}>{greet}{first ? `, ${first}` : ""}</h1>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/guests" className="btn btn-o">Import guests</Link>
          <Link href="/campaigns/new" className="btn">+ New campaign</Link>
        </div>
      </section>

      {due.length > 0 && (
        <section className="fade-up" style={{ background: "var(--ink)", color: "#fff", borderRadius: 29, padding: "32px 36px", display: "flex", flexWrap: "wrap", gap: 20, alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: "1 1 420px" }}>
            <span className="pill" style={{ background: "var(--meadow)", color: "var(--forest)", alignSelf: "flex-start", gap: 8 }}>
              <span style={{ position: "relative", width: 8, height: 8 }}><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--forest)" }} /><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--forest)", animation: "ping 1.6s ease-out infinite" }} /></span>Send this week
            </span>
            <span style={{ fontSize: 28, fontWeight: 500, letterSpacing: "-0.02em" }}>{due.map((o) => o.name).join(" and ")} {due.length > 1 ? "are" : "is"} due now</span>
            <span style={{ color: "#b9cbc9" }}>Guests book {due[0].lead >= 35 ? "four to six weeks" : "a few weeks"} out. Write it today and it can go out tomorrow morning.</span>
          </div>
          <Link href={`/campaigns/new?occasion=${encodeURIComponent(due[0].name)}`} className="btn btn-meadow">Write the {due[0].name.split(" ")[0]} email →</Link>
        </section>
      )}

      <section className="grid-4">
        {kpis.map((k, i) => (
          <Link key={k.l} href={k.href} className="lift" style={{ background: k.bg, borderRadius: 20, padding: 20, display: "flex", flexDirection: "column", gap: 8, textDecoration: "none", animation: `fadeUp .5s ease both ${i * 0.08}s` }}>
            <span className="label" style={{ color: "var(--slate)" }}>{k.l}</span>
            <span style={{ fontSize: 40, fontWeight: 500, letterSpacing: "-0.024em", lineHeight: 1 }}>{k.v}</span>
            <span style={{ fontSize: 13, color: "var(--slate)" }}>{k.d}</span>
          </Link>
        ))}
      </section>

      <div className="grid-2" style={{ gridTemplateColumns: "minmax(0,1.4fr) minmax(0,1fr)", alignItems: "start" }}>
        <section className="card" style={{ padding: 26 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}><h2 style={{ fontSize: 24 }}>Your campaigns</h2><Link href="/campaigns" style={{ fontSize: 14, fontWeight: 500 }}>All campaigns →</Link></div>
          {campaigns.length === 0 ? (
            <div style={{ padding: "28px 0", display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
              <p className="muted">No campaigns yet. Pick an occasion and the studio will write the first draft in your voice.</p>
              <Link href="/campaigns/new" className="btn btn-sm">Write your first email</Link>
            </div>
          ) : (
            campaigns.slice().reverse().slice(0, 6).map((c) => (
              <Link key={c.id} href={`/campaigns/new?draft=${c.id}`} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "14px 0", borderTop: "1px solid #f0eee8", textDecoration: "none" }}>
                <span style={{ display: "flex", flexDirection: "column", gap: 2 }}><span style={{ fontWeight: 500 }}>{c.subject}</span><span className="muted" style={{ fontSize: 13 }}>{c.occasion} · {c.audience}</span></span>
                <span className="pill" style={{ background: "#f3f1ea", alignSelf: "center" }}>Draft · {fmtDate(new Date(c.savedAt))}</span>
              </Link>
            ))
          )}
        </section>
        <section className="card" style={{ padding: 26, display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}><h2 style={{ fontSize: 24 }}>Coming up</h2><Link href="/calendar" style={{ fontSize: 14, fontWeight: 500 }}>Calendar →</Link></div>
          {occ.slice(0, 5).map((o) => (
            <Link key={o.name} href={`/campaigns/new?occasion=${encodeURIComponent(o.name)}`} style={{ display: "flex", gap: 14, alignItems: "center", padding: "12px 0", borderTop: "1px solid #f0eee8", textDecoration: "none" }}>
              <span style={{ width: 48, textAlign: "center" }}><span className="label" style={{ display: "block" }}>{fmtDate(o.date, { month: "short" })}</span><span style={{ fontSize: 22, fontWeight: 500 }}>{o.date.getDate()}</span></span>
              <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}><span style={{ fontWeight: 500 }}>{o.name}</span><span className="muted" style={{ fontSize: 13 }}>{o.sendBy <= today ? "Send now" : `Send by ${fmtDate(o.sendBy)}`}</span></span>
              <span aria-hidden>→</span>
            </Link>
          ))}
        </section>
      </div>
    </div>
  );
}
