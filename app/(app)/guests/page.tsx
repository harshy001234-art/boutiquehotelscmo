"use client";
import { useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { parseGuests, useGuests, type Guest } from "@/lib/store";
import { PLAN_INFO, useBilling } from "@/lib/useBilling";

const tags = ["Past guest", "Booked", "VIP", "Repeat", "Came via OTA", "Newsletter"];
const plural = (n: number, w: string) => `${n.toLocaleString("en-US")} ${w}${n === 1 ? "" : "s"}`;
const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export default function GuestsPage() {
  const { user } = useAuth();
  const [guests, save] = useGuests(user?.uid);
  const { billing } = useBilling();
  const limit = billing?.enabled && billing.plan !== "expired" ? PLAN_INFO[billing.plan].guests : null;
  const [text, setText] = useState("");
  const [tag, setTag] = useState(tags[0]);
  const [filter, setFilter] = useState("All");
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const file = useRef<HTMLInputElement>(null);

  const preview = useMemo(() => (text.trim() ? parseGuests(text, guests, tag) : null), [text, guests, tag]);
  const add = (raw: string) => {
    const { added, dup, bad } = parseGuests(raw, guests, tag);
    if (added.length) save([...guests, ...added]);
    setMsg((added.length ? `${plural(added.length, "guest")} added` : "No new guests added") + (dup ? `, ${dup} already on your list` : "") + (bad ? `, ${plural(bad, "line")} without a valid email` : "") + ".");
  };
  const counts = useMemo(() => Object.fromEntries(["All", ...tags].map((t) => [t, t === "All" ? guests.length : guests.filter((g) => g.tag === t).length])), [guests]);
  const list = guests
    .filter((g) => (filter === "All" || g.tag === filter) && (!q || (g.name + g.email).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.added.localeCompare(a.added));
  const retag = (g: Guest, t: string) => save(guests.map((x) => (x.email === g.email ? { ...x, tag: t } : x)));
  const exportCsv = () => {
    const rows = [["Name", "Email", "Tag", "Added"], ...guests.map((g) => [g.name, g.email, g.tag, g.added.slice(0, 10)])];
    const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = "guests.csv"; a.click(); URL.revokeObjectURL(url);
  };
  const ready = preview?.added.length ?? 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      <section style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span className="label">Audience</span>
          <h1 style={{ fontSize: "clamp(40px,4.6vw,56px)", lineHeight: 1 }}>{plural(guests.length, "guest")}</h1>
          <span className="muted">People who stayed with you or asked to hear from you.</span>
        </div>
        {guests.length > 0 && (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-o" onClick={() => navigator.clipboard.writeText(guests.map((g) => g.email).join("\n")).then(() => setMsg("All emails copied."))}>Copy emails</button>
            <button type="button" className="btn btn-o" onClick={exportCsv}>Download CSV</button>
          </div>
        )}
      </section>

      {limit !== null && guests.length > limit && (
        <p className="notice" role="status">Your {PLAN_INFO[billing!.plan as keyof typeof PLAN_INFO].name} plan sends to up to {limit.toLocaleString("en-US")} guests at a time. Send to one tag at a time, or <a href="/billing" style={{ color: "inherit", fontWeight: 600 }}>upgrade your plan</a>.</p>
      )}
      <section className="grid-2" style={{ gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1fr)", alignItems: "stretch" }}>
        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14, background: "var(--mint)" }}>
          <h2 style={{ fontSize: 22 }}>Add guests</h2>
          <p className="muted" style={{ fontSize: 14 }}>Paste one guest per line, as an email or &quot;Name, email&quot;. Or upload the CSV your booking system exports.</p>
          <textarea className="input" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={"e.g.  Sarah Kim, sarah.kim@gmail.com\n        james.r@gmail.com"} />
          {preview && (
            <span style={{ fontSize: 13, color: ready ? "var(--forest)" : "var(--slate)" }}>
              {ready ? `✓ ${plural(ready, "new guest")} found` : "No new email addresses found yet"}
              {preview.dup ? ` · ${preview.dup} already on your list` : ""}{preview.bad ? ` · ${plural(preview.bad, "line")} without an email` : ""}
            </span>
          )}
          <div className="field"><span>Tag them as</span><div className="chips">{tags.map((t) => <button key={t} type="button" className="chip-btn" aria-pressed={t === tag} onClick={() => setTag(t)}>{t}</button>)}</div></div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: "auto" }}>
            <button type="button" className="btn" onClick={() => { add(text); setText(""); }} disabled={!ready}>{ready ? `Add ${plural(ready, "guest")}` : "Add to list"}</button>
            <button type="button" className="btn btn-o" onClick={() => file.current?.click()}>Upload CSV</button>
            <input ref={file} type="file" accept=".csv,.txt" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) f.text().then(add); e.target.value = ""; }} />
          </div>
          {msg && <p className="notice" role="status">{msg}</p>}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 8, background: "var(--surface-2)", boxShadow: "none", border: "1px solid var(--line)" }}>
            <h2 style={{ fontSize: 20 }}>Only email people who said yes</h2>
            <p style={{ fontSize: 14, color: "var(--slate)", lineHeight: 1.45 }}>Add guests who stayed with you or signed up. Bought lists break US anti-spam rules and land you in spam. Every email has an unsubscribe link.</p>
          </div>
          <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10, flex: 1 }}>
            <h2 style={{ fontSize: 20 }}>Your list by tag</h2>
            {tags.map((t) => {
              const n = counts[t] as number, w = guests.length ? (n / guests.length) * 100 : 0;
              return (
                <button key={t} type="button" onClick={() => setFilter(t)} style={{ border: 0, background: "none", padding: 0, textAlign: "left", cursor: "pointer", display: "flex", flexDirection: "column", gap: 5, font: "inherit", color: "inherit" }}>
                  <span style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}><span>{t}</span><b style={{ fontWeight: 500 }}>{n}</b></span>
                  <span style={{ height: 6, borderRadius: 3, background: "#f0eee8", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${w}%`, background: "var(--forest)", borderRadius: 3, transition: "width .4s ease" }} /></span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
          <div className="chips" role="group" aria-label="Segments">{["All", ...tags].map((t) => <button key={t} type="button" className="chip-btn chip-dark" aria-pressed={t === filter} onClick={() => setFilter(t)}>{t} <span style={{ opacity: 0.6 }}>{counts[t]}</span></button>)}</div>
          <label className="input-wrap" style={{ flex: "0 1 280px", paddingLeft: 12 }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5c7070" strokeWidth="1.8" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg><input type="search" aria-label="Search guests" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        </div>
        {list.length === 0 ? (
          <p className="muted" style={{ padding: "24px 0" }}>{guests.length ? "No guests match." : "Your list is empty. Paste a few guests above to get started."}</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {list.slice(0, 200).map((g) => (
              <div key={g.email} className="guest-row">
                <span style={{ flex: "none", width: 36, height: 36, borderRadius: "50%", background: "var(--surface-2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 500 }}>{(g.name || g.email).charAt(0).toUpperCase()}</span>
                <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                  <span style={{ fontWeight: 500 }}>{g.name || <span className="muted">No name</span>}</span>
                  <span className="muted" style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.email}</span>
                </span>
                <select className="tag-select" aria-label={`Tag for ${g.email}`} value={g.tag} onChange={(e) => retag(g, e.target.value)}>{tags.map((t) => <option key={t}>{t}</option>)}</select>
                <span className="muted hide-sm" style={{ width: 70, fontSize: 13 }}>{new Date(g.added).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                <button type="button" className="icon-btn" title="Remove guest" aria-label={`Remove ${g.email}`} onClick={() => { save(guests.filter((x) => x.email !== g.email)); setMsg(`Removed ${g.email}.`); }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
                </button>
              </div>
            ))}
            {list.length > 200 && <p className="muted" style={{ fontSize: 13, paddingTop: 10 }}>Showing 200 of {list.length}. Search to find someone.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
