"use client";
import { useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { parseGuests, useGuests } from "@/lib/store";

const tags = ["Past guest", "VIP", "Repeat", "Came via OTA", "Newsletter"];

export default function GuestsPage() {
  const { user } = useAuth();
  const [guests, save] = useGuests(user?.uid);
  const [text, setText] = useState("");
  const [tag, setTag] = useState(tags[0]);
  const [filter, setFilter] = useState("All");
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const file = useRef<HTMLInputElement>(null);

  const add = (raw: string) => {
    const { added, dup, bad } = parseGuests(raw, guests, tag);
    save([...guests, ...added]);
    setMsg(`${added.length} added` + (dup ? `, ${dup} already on your list` : "") + (bad ? `, ${bad} lines without a valid email` : "") + ".");
  };
  const counts = useMemo(() => Object.fromEntries(["All", ...tags].map((t) => [t, t === "All" ? guests.length : guests.filter((g) => g.tag === t).length])), [guests]);
  const list = guests.filter((g) => (filter === "All" || g.tag === filter) && (!q || (g.name + g.email).toLowerCase().includes(q.toLowerCase())));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      <section style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span className="label">Audience</span>
          <h1 style={{ fontSize: "clamp(40px,4.6vw,56px)", lineHeight: 1 }}>{guests.length.toLocaleString("en-US")} guests</h1>
          <span className="muted">People who stayed with you or asked to hear from you.</span>
        </div>
        {guests.length > 0 && <button type="button" className="btn btn-o" onClick={() => navigator.clipboard.writeText(guests.map((g) => g.email).join("\n")).then(() => setMsg("Emails copied"))}>Copy all emails</button>}
      </section>

      <section className="grid-2" style={{ gridTemplateColumns: "minmax(0,1.2fr) minmax(0,1fr)", alignItems: "start" }}>
        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14, background: "var(--mint)" }}>
          <h2 style={{ fontSize: 22 }}>Add guests</h2>
          <p className="muted" style={{ fontSize: 14 }}>Paste one per line, as an email or &quot;Name, email&quot;, or upload a CSV exported from your booking system.</p>
          <textarea className="input" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Sarah Kim, sarah.kim@gmail.com\njames.r@gmail.com"} />
          <div className="field"><span>Tag these guests as</span><div className="chips">{tags.map((t) => <button key={t} type="button" className="chip-btn" aria-pressed={t === tag} onClick={() => setTag(t)}>{t}</button>)}</div></div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="btn" onClick={() => { add(text); setText(""); }} disabled={!text.trim()}>Add to list</button>
            <button type="button" className="btn btn-o" onClick={() => file.current?.click()}>Upload CSV</button>
            <input ref={file} type="file" accept=".csv,.txt" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) f.text().then(add); e.target.value = ""; }} />
          </div>
          {msg && <p className="notice" role="status">{msg}</p>}
        </div>
        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10, background: "var(--butter)" }}>
          <h2 style={{ fontSize: 22 }}>Only email people who said yes</h2>
          <p style={{ fontSize: 14, color: "#6b4a0f", lineHeight: 1.45 }}>Add guests who stayed with you or signed up for your emails. Bought or scraped lists hurt your sender reputation and break US anti-spam rules. Every email includes an unsubscribe link.</p>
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
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 560 }}>
              <thead><tr style={{ textAlign: "left" }}>{["Guest", "Tag", "Added", ""].map((h) => <th key={h} className="label" style={{ padding: "10px 8px", fontWeight: 500 }}>{h}</th>)}</tr></thead>
              <tbody>
                {list.slice(0, 200).map((g) => (
                  <tr key={g.email} style={{ borderTop: "1px solid #f0eee8" }}>
                    <td style={{ padding: "12px 8px" }}><span style={{ display: "block", fontWeight: 500 }}>{g.name || "–"}</span><span className="muted" style={{ fontSize: 13 }}>{g.email}</span></td>
                    <td style={{ padding: "12px 8px" }}><span className="pill" style={{ background: "#f3f1ea" }}>{g.tag}</span></td>
                    <td className="muted" style={{ padding: "12px 8px", fontSize: 13 }}>{new Date(g.added).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</td>
                    <td style={{ padding: "12px 8px", textAlign: "right" }}><button type="button" className="icon-btn" aria-label={`Remove ${g.email}`} onClick={() => save(guests.filter((x) => x.email !== g.email))}>×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {list.length > 200 && <p className="muted" style={{ fontSize: 13, paddingTop: 10 }}>Showing 200 of {list.length}.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
