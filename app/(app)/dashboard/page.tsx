"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useAuth } from "@/lib/auth";
import { fmtDate, upcoming, type Occasion } from "@/lib/calendar";
import { useProfile } from "@/lib/profile";
import { useCampaigns, useGuests, useLeads, useReviews, type Campaign } from "@/lib/store";
import { useHotelDoc } from "@/lib/db";
import { useUiFlags } from "@/lib/ui";
import { InboxWelcome } from "@/components/InboxWelcome";
import { DemandEngine } from "@/components/DemandEngine";
import { GettingStarted } from "@/components/GettingStarted";
import { useDemand } from "@/lib/useDemand";

const dayMs = 86_400_000;

export default function Dashboard() {
  const { user } = useAuth();
  const { profile } = useProfile(user?.uid);
  const [guests] = useGuests(user?.uid);
  const [campaigns] = useCampaigns(user?.uid);
  const [reviews] = useReviews(user?.uid);
  const [leads] = useLeads(user?.uid);
  const { value: inbox, ready: inboxReady } = useHotelDoc<{ email?: string }>(user?.uid, { sub: ["meta", "inbox"], localName: "inbox" });
  const ui = useUiFlags(user?.uid);
  const { d: demand } = useDemand();
  const { value: gTicks } = useHotelDoc<Record<string, boolean>>(user?.uid, { sub: ["meta", "google"], localName: "google" });
  const waiting = leads.filter((l) => !l.ignored && (l.state === "needs-reply" || l.state === "follow-up"));
  const waitingValue = waiting.filter((l) => l.stage !== "confirmed" && l.stage !== "lost").reduce((t, l) => t + (l.value || 0), 0);
  const occ = useMemo(() => upcoming(new Date(), profile?.leadDays, profile?.customOccasions), [profile?.leadDays, profile?.customOccasions]);
  const today = new Date(); today.setHours(0, 0, 0, 0);

  const sentList = campaigns.filter((c) => c.status === "sent" || c.status === "scheduled");
  /** A campaign for this occasion already went out (or is scheduled) this season. */
  const doneFor = (o: Occasion) => sentList.find((c) => c.occasion === o.name && c.sentAt && +new Date(c.sentAt) >= +o.sendBy - 30 * dayMs && +new Date(c.sentAt) <= +o.date);
  const due = occ.filter((o) => o.sendBy <= today && !doneFor(o));
  const next = occ.find((o) => o.sendBy > today && !doneFor(o));
  const first = (user?.name || "").split(" ")[0];
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const emailsSent = sentList.filter((c) => c.status === "sent").reduce((a, c) => a + (c.recipients ?? 0), 0);
  const lastSent = sentList.map((c) => c.sentAt!).filter(Boolean).sort().pop();
  const drafts = campaigns.filter((c) => !c.status || c.status === "draft").length;
  const toPost = reviews.filter((r) => r.status !== "posted").length;

  const kpis = [
    { l: "Guests on your list", v: guests.length.toLocaleString("en-US"), d: guests.length ? "Ready to email" : "Import your first list", bg: "#2f9fa8", href: "/guests" },
    { l: "Emails sent", v: emailsSent.toLocaleString("en-US"), d: lastSent ? `Last sent ${fmtDate(new Date(lastSent))}` : "Nothing sent yet", bg: "#8aa21f", href: "/campaigns" },
    { l: "Drafts", v: String(drafts), d: drafts ? "Waiting to be sent" : "All caught up", bg: "#6b55c7", href: "/campaigns" },
    { l: "Review replies", v: String(toPost), d: toPost ? "Written, not posted yet" : reviews.length ? "All posted" : "Reply to your first review", bg: "#c2477e", href: "/reviews" },
  ];
  const statusPill = (c: Campaign) => c.status === "sent" ? ["Sent", "var(--meadow)", "var(--forest)", c.sentAt] : c.status === "scheduled" ? ["Scheduled", "var(--lav)", "var(--iris)", c.sentAt] : ["Draft", "#f3f1ea", "var(--slate)", c.savedAt];
  const recent = campaigns.slice().sort((a, b) => +new Date(b.sentAt ?? b.savedAt) - +new Date(a.sentAt ?? a.savedAt)).slice(0, 5);

  const googleDone = !!gTicks && ["found", "claimed", "links"].every((k) => gTicks[k]);
  const showSteps = ui.ready && !ui.flags.gettingStartedHidden && !!demand;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <section style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span className="label">{fmtDate(new Date(), { weekday: "long", month: "long", day: "numeric" })} · {profile?.name}</span>
          <h1 style={{ fontSize: "clamp(40px,4.6vw,56px)", lineHeight: 1 }}>{greet}{first ? `, ${first}` : ""}</h1>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/guests" className="btn btn-o">Import guests</Link>
          <Link href="/campaigns/new" className="btn">+ New email</Link>
        </div>
      </section>

      {showSteps && <GettingStarted d={demand} inbox={!!inbox?.email} googleDone={googleDone} emailed={sentList.some((c) => c.status === "sent")} onHide={() => ui.set({ gettingStartedHidden: true })} />}

      {inboxReady && (inbox?.email ? (waiting.length > 0 && (
        <Link href="/inbox" className="lift" style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between", background: "#fff", border: "1.5px solid #e0566a", borderRadius: 24, padding: "22px 28px", textDecoration: "none" }}>
          <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontSize: 22, fontWeight: 500, letterSpacing: "-0.01em" }}>{waiting.length} guest{waiting.length === 1 ? " is" : "s are"} waiting for a reply{waitingValue ? ` · about $${Math.round(waitingValue).toLocaleString("en-US")}` : ""}</span>
            <span className="muted">{waiting.filter((l) => l.state === "needs-reply").length} need a reply · {waiting.filter((l) => l.state === "follow-up").length} quotes to follow up. Drafts are ready to check.</span>
          </span>
          <span className="btn">Open inbox →</span>
        </Link>
      )) : ui.ready && !ui.flags.inboxCardHidden && !showSteps && (
        <div style={{ position: "relative" }}>
          <Link href="/inbox" className="lift" style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between", background: "#fff", border: "1px solid var(--line)", borderRadius: 24, padding: "22px 56px 22px 28px", textDecoration: "none" }}>
            <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={{ fontSize: 22, fontWeight: 500, letterSpacing: "-0.01em" }}>Find guests who never got a reply</span>
              <span className="muted">Connect your reservations email. It takes about a minute and is read-only.</span>
            </span>
            <span className="btn">Connect inbox →</span>
          </Link>
          <button type="button" aria-label="Hide this" onClick={() => ui.set({ inboxCardHidden: true, inboxPromptDone: true })} style={{ position: "absolute", top: 12, right: 14, width: 32, height: 32, borderRadius: "50%", border: 0, background: "var(--surface-2)", cursor: "pointer", fontSize: 16 }}>×</button>
        </div>
      ))}
      {inboxReady && !inbox?.email && ui.ready && !ui.flags.inboxPromptDone && !showSteps && <InboxWelcome onClose={() => ui.set({ inboxPromptDone: true })} />}

      {due.length > 0 ? (
        <section className="fade-up" style={{ background: "var(--ink)", color: "#fff", borderRadius: 29, padding: "32px 36px", display: "flex", flexWrap: "wrap", gap: 20, alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: "1 1 420px" }}>
            <span className="pill" style={{ background: "var(--meadow)", color: "var(--forest)", alignSelf: "flex-start", gap: 8 }}>
              <span style={{ position: "relative", width: 8, height: 8 }}><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--forest)" }} /><span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "var(--forest)", animation: "ping 1.6s ease-out infinite" }} /></span>Send this week
            </span>
            <span style={{ fontSize: 28, fontWeight: 500, letterSpacing: "-0.02em" }}>Your {due[0].name} email is due</span>
            <span style={{ color: "#b9cbc9" }}>{due[0].name} is {fmtDate(due[0].date, { month: "long", day: "numeric" })}. Guests plan {due[0].lead >= 35 ? "four to six weeks" : "a few weeks"} ahead, so send it today.{due.length > 1 ? ` Also due: ${due.slice(1, 3).map((o) => o.name).join(", ")}.` : ""}</span>
          </div>
          <Link href={`/campaigns/new?occasion=${encodeURIComponent(due[0].name)}`} className="btn btn-meadow">Write it now →</Link>
        </section>
      ) : next ? (
        <section className="fade-up" style={{ background: "var(--meadow)", borderRadius: 29, padding: "26px 32px", display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: "1 1 380px" }}>
            <span style={{ fontSize: 24, fontWeight: 500, letterSpacing: "-0.02em", color: "var(--forest)" }}>✓ You&apos;re on schedule</span>
            <span style={{ color: "var(--forest)" }}>Next up: {next.name}, send by {fmtDate(next.sendBy, { month: "long", day: "numeric" })}.</span>
          </div>
          <Link href={`/campaigns/new?occasion=${encodeURIComponent(next.name)}`} className="btn">Write it early →</Link>
        </section>
      ) : null}



      <DemandEngine />

      <section className="grid-4">
        {kpis.map((k, i) => (
          <Link key={k.l} href={k.href} className="stat lift" style={{ ["--dot" as string]: k.bg, animation: `fadeUp .5s ease both ${i * 0.08}s` }}>
            <span className="stat-label">{k.l}</span>
            <span className="stat-value">{k.v}</span>
            <span className="stat-note">{k.d}</span>
          </Link>
        ))}
      </section>

      <div className="grid-2" style={{ gridTemplateColumns: "minmax(0,1.4fr) minmax(0,1fr)", alignItems: "start" }}>
        <section className="card" style={{ padding: 26 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}><h2 style={{ fontSize: 24 }}>Your emails</h2><Link href="/campaigns" style={{ fontSize: 14, fontWeight: 500 }}>All emails →</Link></div>
          {campaigns.length === 0 ? (
            <div style={{ padding: "28px 0", display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
              <p className="muted">No emails yet. Pick an occasion and we write the first draft for you.</p>
              <Link href="/campaigns/new" className="btn btn-sm">Write your first email</Link>
            </div>
          ) : (
            recent.map((c) => {
              const [label, bg, fg, at] = statusPill(c);
              return (
                <Link key={c.id} href={c.status === "sent" || c.status === "scheduled" ? "/campaigns" : `/campaigns/new?draft=${c.id}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "14px 0", borderTop: "1px solid #f0eee8", textDecoration: "none" }}>
                  <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}><span style={{ fontWeight: 500 }}>{c.subject}</span><span className="muted" style={{ fontSize: 13 }}>{c.occasion} · {c.status === "sent" || c.status === "scheduled" ? `${(c.recipients ?? 0).toLocaleString("en-US")} guest${c.recipients === 1 ? "" : "s"}` : c.audience}</span></span>
                  <span className="pill" style={{ flex: "none", background: bg, color: fg, fontSize: 12 }}>{label}{at ? ` · ${fmtDate(new Date(at))}` : ""}</span>
                </Link>
              );
            })
          )}
        </section>
        <section className="card" style={{ padding: 26, display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}><h2 style={{ fontSize: 24 }}>Coming up</h2><Link href="/calendar" style={{ fontSize: 14, fontWeight: 500 }}>Calendar →</Link></div>
          {occ.slice(0, 5).map((o) => (
            <Link key={o.name} href={`/campaigns/new?occasion=${encodeURIComponent(o.name)}`} style={{ display: "flex", gap: 14, alignItems: "center", padding: "12px 0", borderTop: "1px solid #f0eee8", textDecoration: "none" }}>
              <span style={{ width: 48, textAlign: "center" }}><span className="label" style={{ display: "block" }}>{fmtDate(o.date, { month: "short" })}</span><span style={{ fontSize: 22, fontWeight: 500 }}>{o.date.getDate()}</span></span>
              <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}><span style={{ fontWeight: 500 }}>{o.name}</span>{(() => { const d = doneFor(o); return d ? <span style={{ fontSize: 13, color: "var(--forest)" }}>✓ {d.status === "scheduled" ? "Scheduled" : "Sent"} {fmtDate(new Date(d.sentAt!))}</span> : o.sendBy <= today ? <span style={{ fontSize: 13, color: "var(--oxblood)", fontWeight: 500 }}>Send now</span> : <span className="muted" style={{ fontSize: 13 }}>Send by {fmtDate(o.sendBy)}</span>; })()}</span>
              <span aria-hidden>→</span>
            </Link>
          ))}
        </section>
      </div>
    </div>
  );
}
