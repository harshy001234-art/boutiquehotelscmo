"use client";
import { CampaignTabs } from "@/components/CampaignTabs";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useBrevo } from "@/components/BrevoSend";
import { useAuth } from "@/lib/auth";
import { useCampaigns, type Campaign } from "@/lib/store";

type Stat = { status: string; sent: number; delivered: number; opens: number; clicks: number; unsubscribes: number; bounces: number };
const filters = ["All", "Sent", "Scheduled", "Drafts"] as const;
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");

export default function CampaignsPage() {
  const { user, getToken } = useAuth();
  const [campaigns, save] = useCampaigns(user?.uid);
  const [own] = useBrevo(user?.uid);
  const [f, setF] = useState<(typeof filters)[number]>("All");
  const [stats, setStats] = useState<Record<number, Stat>>({});
  const [loading, setLoading] = useState(false);

  const sent = useMemo(() => campaigns.filter((c) => c.brevoId), [campaigns]);
  const refresh = async () => {
    if (!sent.length) return;
    setLoading(true);
    const out: Record<number, Stat> = {};
    const groups: [Campaign["via"], Campaign[]][] = [["platform", sent.filter((c) => c.via !== "own")], ["own", sent.filter((c) => c.via === "own")]];
    for (const [via, list] of groups) {
      if (!list.length || (via === "own" && !own)) continue;
      const body = via === "own" ? { mode: "own", apiKey: own!.apiKey } : { mode: "platform", idToken: await getToken() };
      try {
        const r = await fetch("/api/brevo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "stats", ...body, ids: list.map((c) => c.brevoId) }) });
        const d = await r.json();
        Object.assign(out, d.stats || {});
      } catch {}
    }
    setStats(out); setLoading(false);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { refresh(); }, [sent.length]);

  const status = (c: Campaign) => (c.status === "scheduled" && stats[c.brevoId!]?.status === "sent" ? "sent" : c.status ?? "draft");
  const rows = campaigns.slice().sort((a, b) => +new Date(b.sentAt ?? b.savedAt) - +new Date(a.sentAt ?? a.savedAt))
    .filter((c) => f === "All" || (f === "Sent" && status(c) === "sent") || (f === "Scheduled" && status(c) === "scheduled") || (f === "Drafts" && status(c) === "draft"));
  const totals = sent.reduce((t, c) => { const s = stats[c.brevoId!]; t.sent += Math.max(s?.sent ?? 0, c.recipients ?? 0); if (s) { t.opens += s.opens; t.clicks += s.clicks; } return t; }, { sent: 0, opens: 0, clicks: 0 });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
      <section style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span className="label">Campaigns</span>
          <h1 style={{ fontSize: "clamp(36px,4.4vw,52px)", lineHeight: 1 }}>Your emails</h1>
          <CampaignTabs />
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          {sent.length > 0 && <button type="button" className="btn btn-o" onClick={refresh} disabled={loading}>{loading ? "Updating…" : "Refresh stats"}</button>}
          <Link href="/campaigns/new" className="btn">+ New email</Link>
        </div>
      </section>

      <section className="grid-4">
        {[
          ["Emails sent", totals.sent.toLocaleString("en-US"), `${sent.length} campaign${sent.length === 1 ? "" : "s"}`, "var(--mint)"],
          ["Open rate", totals.sent ? pct(totals.opens, totals.sent) : "–", totals.sent ? `${totals.opens.toLocaleString("en-US")} of ${totals.sent.toLocaleString("en-US")} opened` : "No sends yet", "var(--lime)"],
          ["Click rate", totals.sent ? pct(totals.clicks, totals.sent) : "–", totals.sent ? `${totals.clicks.toLocaleString("en-US")} clicked a link` : "No sends yet", "var(--lav)"],
          ["Drafts", String(campaigns.filter((c) => status(c) === "draft").length), "Not sent yet", "var(--petal)"],
        ].map(([l, v, d, bg]) => (
          <div key={l} className="card" style={{ background: bg, padding: 22, display: "flex", flexDirection: "column", gap: 8 }}><span className="label">{l}</span><span style={{ fontSize: 40, fontWeight: 500, letterSpacing: "-0.024em", lineHeight: 1 }}>{v}</span><span style={{ fontSize: 13, color: "var(--slate)" }}>{d}</span></div>
        ))}
      </section>

      <section className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "16px 20px", borderBottom: "1px solid #f0eee8", flexWrap: "wrap" }}>
          <div className="chips" role="group" aria-label="Filter">{filters.map((x) => <button key={x} type="button" className="chip-btn chip-dark" aria-pressed={f === x} onClick={() => setF(x)}>{x}</button>)}</div>
          <span className="muted" style={{ fontSize: 13 }}>{rows.length} email{rows.length === 1 ? "" : "s"}</span>
        </div>
        {rows.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center", display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
            <p className="muted">{campaigns.length ? "Nothing here yet." : "You haven't written an email yet."}</p>
            <Link href="/campaigns/new" className="btn btn-sm">Write your first email</Link>
          </div>
        ) : rows.map((c) => {
          const st = status(c), s = c.brevoId ? stats[c.brevoId] : undefined;
          const pill = st === "sent" ? ["Sent", "var(--meadow)", "var(--forest)"] : st === "scheduled" ? ["Scheduled", "var(--lav)", "#3b2a6b"] : ["Draft", "#f3f1ea", "var(--slate)"];
          return (
            <div key={c.id} className="campaign-row">
              <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><span className="pill" style={{ background: pill[1], color: pill[2], fontSize: 12 }}>{pill[0]}</span><span className="muted" style={{ fontSize: 13 }}>{st === "draft" ? `Edited ${when(c.savedAt)}` : `${st === "scheduled" ? "Goes out" : "Sent"} ${when(c.sentAt)} · ${(c.recipients ?? 0).toLocaleString("en-US")} guests`}</span></span>
                <b style={{ fontWeight: 500, fontSize: 17, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.subject}</b>
                <span className="muted" style={{ fontSize: 13 }}>{c.occasion} · {c.audience}</span>
              </div>
              <div className="campaign-stats">
                {st === "draft" ? null : [["Delivered", s && s.sent ? pct(s.delivered, s.sent) : "…"], ["Opened", s && s.sent ? pct(s.opens, s.sent) : "…"], ["Clicked", s && s.sent ? pct(s.clicks, s.sent) : "…"], ["Unsubscribed", s ? String(s.unsubscribes) : "…"]].map(([l, v]) => (
                  <span key={l} style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}><b style={{ fontWeight: 500, fontSize: 18 }}>{st === "scheduled" ? "–" : v}</b><span className="muted" style={{ fontSize: 11 }}>{l}</span></span>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <Link href={`/campaigns/new?draft=${c.id}`} className="btn btn-o btn-sm" style={{ minHeight: 36 }}>{st === "draft" ? "Edit" : "View"}</Link>
                {st === "draft" && <button type="button" className="btn btn-o btn-sm" style={{ minHeight: 36 }} onClick={() => confirm("Delete this draft?") && save(campaigns.filter((x) => x.id !== c.id))}>Delete</button>}
              </div>
            </div>
          );
        })}
      </section>
      {sent.length > 0 && <p className="muted" style={{ fontSize: 13 }}>Opens and clicks can take a few minutes to update after a send. Bounced: {Object.values(stats).reduce((a, s) => a + s.bounces, 0)}.</p>}
    </div>
  );
}
