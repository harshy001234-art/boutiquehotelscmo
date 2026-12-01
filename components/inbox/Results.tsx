"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Lead } from "@/lib/inbox/analyze";
import { fmtHours, pct, periods, results } from "@/lib/inbox/results";
import { fmtMoney } from "@/lib/rooms";

type Which = "month" | "last" | "90";

/** What the inbox brought in for a period: value booked, conversion, reply speed, the funnel and why enquiries were lost. */
export function Results({ leads, cur, priced }: { leads: Lead[]; cur: string; priced: boolean }) {
  const money = (n: number) => fmtMoney(n, cur);
  const ps = useMemo(() => periods(), []);
  const [which, setWhich] = useState<Which>("month");
  const r = useMemo(() => results(leads, ps[which]), [leads, ps, which]);
  const top = Math.max(1, ...r.funnel.map((f) => f.n));
  // Without room prices there is no value to show: say so instead of a misleading $0.
  const noPrice = <Link href="/settings#rooms" className="ov-link">Add room prices</Link>;

  const stats: { k: string; v: string; label: string; foot: React.ReactNode }[] = [
    { k: "booked", v: priced ? money(r.bookedValue) : String(r.confirmed), label: priced ? "Booked from enquiries" : "Bookings from enquiries", foot: priced ? `${r.confirmed} confirmed of ${r.enquiries}` : <>{r.confirmed} of {r.enquiries} confirmed. {noPrice} to see value.</> },
    { k: "rec", v: priced ? money(r.recoveredValue) : String(r.recoveredCount), label: "Recovered", foot: r.recoveredCount ? `${r.recoveredCount} saved after a late reply or follow-up` : "Bookings saved after a late reply or follow-up" },
    { k: "conv", v: pct(r.conversion), label: "Conversion", foot: `Enquiries that became bookings${r.winRate !== null ? ` · ${pct(r.winRate)} of decided` : ""}` },
    { k: "time", v: fmtHours(r.medianReplyHours), label: "Typical reply time", foot: r.repliedWithinDay !== null ? `${pct(r.repliedWithinDay)} answered within a day${r.instantReplies ? ` · ${r.instantReplies} instant` : ""}` : "From enquiry to your first reply" },
  ];

  return (
    <section className="card rs" aria-labelledby="rs-h">
      <div className="rs-head">
        <div><h2 id="rs-h" className="ov-h">Results</h2><p className="ov-sub">{ps[which].label}{r.enquiries ? ` · ${r.enquiries} enquir${r.enquiries === 1 ? "y" : "ies"}` : ""}</p></div>
        <div className="ev-filters" role="group" aria-label="Period">
          {(["month", "last", "90"] as const).map((k) => <button key={k} type="button" className="ev-filter" aria-pressed={which === k} onClick={() => setWhich(k)}>{k === "month" ? "This month" : k === "last" ? "Last month" : "90 days"}</button>)}
        </div>
      </div>

      {r.enquiries === 0 ? (
        <div className="rs-empty">
          <b>No enquiries in {which === "90" ? "the last 90 days" : ps[which].label}</b>
          <span>Results fill in as enquiries arrive and you mark them Confirmed or Lost.</span>
          {which !== "90" && <button type="button" className="ov-ghost" onClick={() => setWhich("90")}>See the last 90 days</button>}
        </div>
      ) : (<>
        <div className="rs-stats">
          {stats.map((s) => (
            <div key={s.k} className="rs-stat">
              <span className="rs-l">{s.label}</span>
              <span className="rs-v ov-num">{s.v}</span>
              <span className="rs-f">{s.foot}</span>
            </div>
          ))}
        </div>

        <div className="rs-two">
          <div>
            <h3 className="rs-h3">From enquiry to booking</h3>
            <ul className="rs-funnel">
              {r.funnel.map((f, i) => (
                <li key={f.label}>
                  <span>{f.label}</span>
                  <span className="rs-bar" aria-hidden><i style={{ width: `${(f.n / top) * 100}%`, animationDelay: `${i * 0.06}s` }} /></span>
                  <b className="ov-num">{f.n}</b>
                </li>
              ))}
            </ul>
            {r.open > 0 && <p className="rs-note">{r.open} still open{priced && r.openValue ? `, about ${money(r.openValue)}` : ""}.</p>}
          </div>
          <div>
            <h3 className="rs-h3">Why enquiries were lost</h3>
            {r.reasons.length ? (
              <ul className="rs-list">{r.reasons.map(([why, n]) => <li key={why}><span>{why}</span><b className="ov-num">{n}</b></li>)}</ul>
            ) : <p className="rs-note">Nothing marked Lost yet. Pick a reason when you mark one Lost and patterns show here.</p>}
          </div>
        </div>

        <div>
          <h3 className="rs-h3">By type</h3>
          <div className="rs-table" data-lenis-prevent>
            <table>
              <thead><tr><th>Type</th><th className="n">Enquiries</th><th className="n">Booked</th>{priced && <th className="n">Booked value</th>}</tr></thead>
              <tbody>{r.byType.map(([t, v]) => <tr key={t}><td>{t}</td><td className="n ov-num">{v.n}</td><td className="n ov-num">{v.booked}</td>{priced && <td className="n ov-num">{v.value ? money(v.value) : "—"}</td>}</tr>)}</tbody>
            </table>
          </div>
        </div>
      </>)}

      <p className="rs-foot">{priced ? "Booked value is your room price × the nights and rooms each guest asked for." : <>Values show once your rooms have prices. {noPrice}.</>} Mark enquiries Confirmed or Lost to keep these numbers true.</p>
    </section>
  );
}
