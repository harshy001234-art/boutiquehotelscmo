"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { fmtDate, upcoming, type CustomOccasion } from "@/lib/calendar";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { PageHeader } from "@/components/PageHeader";
import { CustomOccasions } from "@/components/CustomOccasions";

type Filter = "all" | "soon" | "mine";

/** Holidays and the hotel's own dates for the next 12 months, each with the day the email should go out. */
export default function CalendarPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { profile, save } = useProfile(user?.uid);
  const occ = useMemo(() => upcoming(new Date(), profile?.leadDays, profile?.customOccasions), [profile?.leadDays, profile?.customOccasions]);
  const [f, setF] = useState<Filter>("all");
  const [saved, setSaved] = useState<"" | "saving" | "saved" | "error">("");
  const [addKey, setAddKey] = useState(0);
  const mineRef = useRef<HTMLElement>(null);

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const soon = new Date(today); soon.setDate(soon.getDate() + 21);
  const counts = { all: occ.length, soon: occ.filter((o) => o.sendBy <= soon).length, mine: occ.filter((o) => o.customId).length };
  const list = f === "all" ? occ : f === "soon" ? occ.filter((o) => o.sendBy <= soon) : occ.filter((o) => o.customId);
  const months = useMemo(() => {
    const m = new Map<string, typeof list>();
    list.forEach((o) => { const k = fmtDate(o.date, { month: "long", year: "numeric" }); m.set(k, [...(m.get(k) || []), o]); });
    return [...m.entries()];
  }, [list]);

  // Close goes back to Events: the page this one belongs to.
  const close = () => { if (window.history.length > 1 && document.referrer.includes("/events")) router.back(); else router.push("/events"); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target as HTMLElement)?.closest?.("input,textarea,select")) close(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const saveMine = async (next: CustomOccasion[]) => {
    if (!profile) return;
    setSaved("saving");
    try { await save({ ...profile, customOccasions: next }); setSaved("saved"); setTimeout(() => setSaved((s) => (s === "saved" ? "" : s)), 2200); }
    catch { setSaved("error"); }
  };
  const addDate = () => { setAddKey((n) => n + 1); mineRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };

  return (
    <div className="hd">
      <div className="hd-top">
        <Link href="/events" className="hd-crumb"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 6l-6 6 6 6" /></svg>Events</Link>
        <button type="button" className="hd-x" onClick={close} aria-label="Close and go back to Events" title="Close (Esc)">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>

      <PageHeader title="Holidays & your dates"
        status={<><b>{counts.all}</b> dates in the next 12 months{counts.soon ? <> · <b>{counts.soon}</b> to send in the next 3 weeks</> : null}</>}
        actions={<button type="button" className="btn btn-teal btn-sm" onClick={addDate}>Add your own date</button>} />

      <div className="ev-filters" role="group" aria-label="Filter dates">
        {([["all", "All"], ["soon", "Send soon"], ["mine", "Your dates"]] as const).map(([k, label]) => (
          <button key={k} type="button" className="ev-filter" aria-pressed={f === k} onClick={() => setF(k)}>{k === "soon" && <i className="hol" aria-hidden />}{label}<em>{counts[k]}</em></button>
        ))}
      </div>

      <div className="hd-cols">
        <section className="hd-list" aria-label="Dates">
          {months.length === 0 ? (
            <div className="card hd-empty">
              <b>{f === "mine" ? "No dates of your own yet" : "Nothing to send in the next 3 weeks"}</b>
              <span>{f === "mine" ? "Add an anniversary, a local festival or a wine weekend. We'll remind you when to send." : "You're up to date. The next one shows here three weeks before its send day."}</span>
              {f === "mine" && <button type="button" className="btn btn-teal btn-sm" onClick={addDate}>Add your own date</button>}
            </div>
          ) : months.map(([month, items]) => (
            <div key={month} className="card hd-month">
              <h2 className="hd-mh">{month}<span>{items.length}</span></h2>
              <ul>
                {items.map((o) => {
                  const now = o.sendBy <= today, near = !now && o.sendBy <= soon;
                  return (
                    <li key={o.name + +o.date} className="hd-row">
                      <span className="hd-date" aria-hidden><b>{o.date.getDate()}</b><small>{fmtDate(o.date, { weekday: "short" })}</small></span>
                      <span className="hd-text">
                        <span className="hd-name">{o.name}{o.customId && <span className="hd-mine">Your date</span>}</span>
                        <span className="hd-idea">{fmtDate(o.date, { weekday: "long", month: "long", day: "numeric" })} · {o.idea}</span>
                      </span>
                      <span className={now ? "hd-when now" : near ? "hd-when near" : "hd-when"}>{now ? "Send now" : `Send by ${fmtDate(o.sendBy)}`}</span>
                      <Link href={`/campaigns/new?occasion=${encodeURIComponent(o.name)}`} className={now || near ? "btn btn-sm btn-teal hd-go" : "ov-ghost hd-go"} aria-label={`Write an email for ${o.name}`}>Write email</Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>

        <aside ref={mineRef} className="card hd-mine-card" aria-labelledby="hd-mine-h">
          <div className="hd-mine-hd">
            <h2 id="hd-mine-h" className="ov-h">Your own dates</h2>
            <span className={`hd-save ${saved}`} role="status" aria-live="polite">{saved === "saving" ? "Saving…" : saved === "saved" ? "✓ Saved" : saved === "error" ? "Couldn't save. Try again." : ""}</span>
          </div>
          <p className="ov-sub">Anniversaries, local festivals, a harvest weekend. Each one is saved as soon as you add it.</p>
          {profile ? <CustomOccasions key={addKey} startOpen={addKey > 0} value={profile.customOccasions || []} onChange={saveMine} /> : <div className="db-skel" />}
          <p className="hd-note">Holidays follow the US calendar. Send-by days are set so guests have time to book.</p>
        </aside>
      </div>
    </div>
  );
}
