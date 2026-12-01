"use client";
import { useMemo, useState } from "react";
import type { Lead } from "@/lib/inbox/analyze";
import { fmtHours, pct, periods, results } from "@/lib/inbox/results";
import { fmtMoney } from "@/lib/rooms";

export function Results({ leads, cur }: { leads: Lead[]; cur: string }) {
  const usd = (n: number) => fmtMoney(n, cur);
  const ps = useMemo(() => periods(), []);
  const [which, setWhich] = useState<"month" | "last" | "90">("month");
  const r = useMemo(() => results(leads, ps[which]), [leads, ps, which]);
  const top = Math.max(1, ...r.funnel.map((f) => f.n));
  const card = (big: string, label: string, sub: string, tint = "#faf9f5") => (
    <div style={{ background: tint, borderRadius: 18, padding: 18, display: "flex", flexDirection: "column", gap: 4 }}>
      <span style={{ fontSize: 32, fontWeight: 500, letterSpacing: "-0.02em" }}>{big}</span>
      <span style={{ fontWeight: 500, fontSize: 14 }}>{label}</span>
      <span className="muted" style={{ fontSize: 13 }}>{sub}</span>
    </div>
  );
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h2 className="ov-h" style={{ fontSize: 17 }}>Results · {ps[which].label}</h2>
          <div className="ev-filters" role="group" aria-label="Period">
            {(["month", "last", "90"] as const).map((k) => <button key={k} type="button" className="ev-filter" aria-pressed={which === k} onClick={() => setWhich(k)}>{k === "month" ? "This month" : k === "last" ? "Last month" : "90 days"}</button>)}
          </div>
        </div>
        {r.enquiries === 0 ? (
          <div className="ib-rempty"><span>No enquiries in this period yet. Results fill in as enquiries arrive and you mark them Confirmed or Lost.</span>{which !== "90" && <button type="button" className="ov-ghost" onClick={() => setWhich("90")}>See the last 90 days</button>}</div>
        ) : (<>
          <div className="grid-4" style={{ gap: 12 }}>
            {card(usd(r.bookedValue), "Booked from enquiries", `${r.confirmed} confirmed of ${r.enquiries}`, "var(--meadow)")}
            {card(usd(r.recoveredValue), "Recovered", r.recoveredCount ? `${r.recoveredCount} booking${r.recoveredCount === 1 ? "" : "s"} that had been waiting or gone quiet` : "Bookings saved after a late reply or follow-up", "var(--lav)")}
            {card(pct(r.conversion), "Conversion", `Enquiries that became bookings${r.winRate !== null ? ` · ${pct(r.winRate)} of decided` : ""}`)}
            {card(fmtHours(r.medianReplyHours), "Typical reply time", r.repliedWithinDay !== null ? `${pct(r.repliedWithinDay)} answered within a day${r.instantReplies ? ` · ${r.instantReplies} instant repl${r.instantReplies === 1 ? "y" : "ies"}` : ""}` : "From enquiry to your first reply")}
          </div>

          <div className="grid-2" style={{ gap: 16, alignItems: "start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <b style={{ fontWeight: 500 }}>From enquiry to booking</b>
              {r.funnel.map((f) => (
                <div key={f.label} style={{ display: "grid", gridTemplateColumns: "110px 1fr 40px", alignItems: "center", gap: 10, fontSize: 14 }}>
                  <span className="muted">{f.label}</span>
                  <span style={{ background: "#f0eee8", borderRadius: 8, height: 14, overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${(f.n / top) * 100}%`, background: "var(--forest)", borderRadius: 8 }} /></span>
                  <b style={{ fontWeight: 500, textAlign: "right" }}>{f.n}</b>
                </div>
              ))}
              {r.open > 0 && <span className="muted" style={{ fontSize: 13 }}>{r.open} still open{r.openValue ? `, about ${usd(r.openValue)}` : ""}.</span>}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <b style={{ fontWeight: 500 }}>Why enquiries were lost</b>
              {r.reasons.length ? r.reasons.map(([why, n]) => (
                <div key={why} style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "6px 0", borderBottom: "1px solid #f0eee8" }}><span>{why}</span><b style={{ fontWeight: 500 }}>{n}</b></div>
              )) : <span className="muted" style={{ fontSize: 14 }}>Nothing marked Lost yet. When you mark an enquiry Lost, pick a reason and patterns show up here.</span>}
            </div>
          </div>

          <div>
            <b style={{ fontWeight: 500 }}>By type</b>
            <div style={{ overflowX: "auto" }} data-lenis-prevent>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, marginTop: 8 }}>
                <thead><tr className="muted" style={{ textAlign: "left" }}><th style={{ fontWeight: 400, padding: "6px 0" }}>Type</th><th style={{ fontWeight: 400 }}>Enquiries</th><th style={{ fontWeight: 400 }}>Booked</th><th style={{ fontWeight: 400, textAlign: "right" }}>Booked value</th></tr></thead>
                <tbody>{r.byType.map(([t, v]) => <tr key={t} style={{ borderTop: "1px solid #f0eee8" }}><td style={{ padding: "8px 0" }}>{t}</td><td>{v.n}</td><td>{v.booked}</td><td style={{ textAlign: "right" }}>{v.value ? usd(v.value) : "–"}</td></tr>)}</tbody>
              </table>
            </div>
          </div>
        </>)}
        <p className="muted" style={{ fontSize: 12 }}>Booked value comes from your room prices in Hotel setup × the nights and rooms each guest asked for. Mark enquiries Confirmed or Lost to keep these numbers true.</p>
      </div>
    </section>
  );
}
