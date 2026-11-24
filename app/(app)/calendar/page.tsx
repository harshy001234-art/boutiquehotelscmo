"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { fmtDate, upcoming } from "@/lib/calendar";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { CustomOccasions } from "@/components/CustomOccasions";

export default function CalendarPage() {
  const { user } = useAuth();
  const { profile, save } = useProfile(user?.uid);
  const occ = useMemo(() => upcoming(new Date(), profile?.leadDays, profile?.customOccasions), [profile?.leadDays, profile?.customOccasions]);
  const [f, setF] = useState<"all" | "now">("all");
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const soon = new Date(today); soon.setDate(soon.getDate() + 21);
  const list = f === "all" ? occ : occ.filter((o) => o.sendBy <= soon);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <span className="label">{fmtDate(occ[0]?.date ?? today, { month: "short", year: "numeric" })} – {fmtDate(occ[occ.length - 1]?.date ?? today, { month: "short", year: "numeric" })}</span>
        <h1 style={{ fontSize: "clamp(40px,4.6vw,56px)", lineHeight: 1 }}>Your year of campaigns</h1>
        <span className="muted">Every US occasion, plus your own dates, with a send date that leaves guests time to plan and book.</span>
      </section>
      {profile && (
        <section className="card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 10, background: "var(--mint)" }}>
          <h2 style={{ fontSize: 20 }}>Your own dates</h2>
          <p className="muted" style={{ fontSize: 14 }}>An anniversary, a local festival, a harvest weekend: anything worth an email.</p>
          <CustomOccasions value={profile.customOccasions || []} onChange={(list) => save({ ...profile, customOccasions: list })} />
        </section>
      )}
      <div className="chips">
        <button type="button" className="chip-btn chip-dark" aria-pressed={f === "all"} onClick={() => setF("all")}>All {occ.length}</button>
        <button type="button" className="chip-btn chip-dark" aria-pressed={f === "now"} onClick={() => setF("now")}>Needs action soon</button>
      </div>
      <div className="grid-3">
        {list.map((o, i) => {
          const now = o.sendBy <= today, near = !now && o.sendBy <= soon;
          const [bg, fg, label] = now ? ["var(--ink)", "#fff", "Send now"] : near ? ["var(--meadow)", "var(--forest)", `Send by ${fmtDate(o.sendBy)}`] : ["var(--lime)", "var(--olive)", `Send by ${fmtDate(o.sendBy)}`];
          return (
            <article key={o.name + i} className="card lift" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14, animation: `fadeUp .5s ease both ${Math.min(i, 8) * 0.05}s`, boxShadow: now ? "0 0 0 2px var(--ink)" : undefined }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <span style={{ display: "flex", alignItems: "baseline", gap: 8 }}><span style={{ fontSize: 44, fontWeight: 500, lineHeight: 1, letterSpacing: "-0.03em" }}>{o.date.getDate()}</span><span className="label">{fmtDate(o.date, { month: "short" })}</span></span>
                <span style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}><span className="pill" style={{ background: bg, color: fg }}>{label}</span>{o.customId && <span className="pill" style={{ background: "var(--butter)", color: "#6b4a0f", fontSize: 12 }}>Your date</span>}</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={{ fontSize: 19, fontWeight: 500 }}>{o.name}</span><span className="muted" style={{ fontSize: 14 }}>{o.idea}</span></div>
              <Link href={`/campaigns/new?occasion=${encodeURIComponent(o.name)}`} style={{ marginTop: "auto", paddingTop: 12, borderTop: "1px solid #f0eee8", display: "flex", justifyContent: "space-between", textDecoration: "none", fontWeight: 500, fontSize: 14 }}>Write email<span>→</span></Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}
