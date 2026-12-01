"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/lib/auth";
import { parseGuests, useGuests, type Guest } from "@/lib/store";
import { PLAN_INFO, effectivePlan, useBilling } from "@/lib/useBilling";

const tags = ["Past guest", "Booked", "VIP", "Repeat", "Came via OTA", "Newsletter"];
const plural = (n: number, w: string) => `${n.toLocaleString("en-US")} ${w}${n === 1 ? "" : "s"}`;
const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const PAGE = 100;

async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); return true; } catch {}
  try { const a = document.createElement("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); const ok = document.execCommand("copy"); a.remove(); return ok; } catch { return false; }
}

/** The hotel's opted-in guest list: add from a paste or a booking-system CSV (checked before adding), tag, search, act in bulk. */
export default function GuestsPage() {
  const { user } = useAuth();
  const [guests, save, { ready }] = useGuests(user?.uid);
  const { billing } = useBilling();
  const eff = effectivePlan(billing);
  const limit = billing?.enabled && eff !== "expired" ? PLAN_INFO[eff].guests : null;
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [tag, setTag] = useState(tags[0]);
  const [filter, setFilter] = useState("All");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [shown, setShown] = useState(PAGE);
  const [drop, setDrop] = useState(false);
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [toast, setToast] = useState<{ t: string; undo?: () => void } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { setSel(new Set()); setShown(PAGE); }, [filter, q]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || (e.target as HTMLElement)?.closest?.("input,textarea,select")) return;
      e.preventDefault(); search.current?.focus();
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);

  const preview = useMemo(() => (text.trim() ? parseGuests(text, guests, tag) : null), [text, guests, tag]);
  const ready2 = preview?.added.length ?? 0;
  const counts = useMemo(() => Object.fromEntries(["All", ...tags].map((t) => [t, t === "All" ? guests.length : guests.filter((g) => g.tag === t).length])), [guests]);
  const needle = q.trim().toLowerCase();
  const list = useMemo(() => guests
    .filter((g) => (filter === "All" || g.tag === filter) && (!needle || `${g.name} ${g.email}`.toLowerCase().includes(needle)))
    .sort((a, b) => b.added.localeCompare(a.added)), [guests, filter, needle]);
  const visible = list.slice(0, shown);
  const allSel = visible.length > 0 && visible.every((g) => sel.has(g.email));

  const readFile = async (f?: File | null) => {
    if (!f) return;
    if (!/\.(csv|txt|tsv)$/i.test(f.name) && !/text|csv/.test(f.type)) { setErr("That file isn't a CSV. Export your guest list as CSV from your booking system."); return; }
    if (f.size > 5_000_000) { setErr("That file is over 5 MB. Split it into smaller files."); return; }
    setErr(""); setFileName(f.name); setText(await f.text());
  };
  const add = async () => {
    if (!preview || !ready2) return;
    setAdding(true); setErr("");
    const ok = await save([...guests, ...preview.added]);
    setAdding(false);
    if (!ok) { setErr("Couldn't save. Check your connection and try again."); return; }
    setToast({ t: `${plural(ready2, "guest")} added${preview.dup ? `, ${preview.dup} already on your list` : ""}.` });
    setText(""); setFileName("");
  };
  const update = (next: Guest[], t: string, before = guests) => { save(next); setToast({ t, undo: () => save(before) }); };
  const removeOne = (g: Guest) => update(guests.filter((x) => x.email !== g.email), `Removed ${g.name || g.email}`);
  const retag = (emails: Set<string>, t: string) => { const n = emails.size; update(guests.map((x) => (emails.has(x.email) ? { ...x, tag: t } : x)), `${plural(n, "guest")} tagged ${t}`); setSel(new Set()); };
  const removeMany = (emails: Set<string>) => { const n = emails.size; update(guests.filter((x) => !emails.has(x.email)), `${plural(n, "guest")} removed`); setSel(new Set()); };
  const rename = (g: Guest, name: string) => { setEditing(null); if (name.trim() !== g.name) save(guests.map((x) => (x.email === g.email ? { ...x, name: name.trim() } : x))); };
  const exportCsv = (rowsOf: Guest[]) => {
    const rows = [["Name", "Email", "Tag", "Added"], ...rowsOf.map((g) => [g.name, g.email, g.tag, g.added.slice(0, 10)])];
    const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = filter === "All" ? "guests.csv" : `guests-${filter.toLowerCase().replace(/\W+/g, "-")}.csv`; a.click(); URL.revokeObjectURL(url);
  };
  const copyEmails = async (rowsOf: Guest[]) => setToast({ t: (await copyText(rowsOf.map((g) => g.email).join("\n"))) ? `${plural(rowsOf.length, "email")} copied` : "Couldn't copy. Download the CSV instead." });
  const toggle = (e: string) => setSel((s) => { const n = new Set(s); if (n.has(e)) n.delete(e); else n.add(e); return n; });

  if (!ready) return (
    <div className="gx" aria-busy="true">
      <div className="hp-skh"><span className="ov-sk" style={{ width: 60, height: 12 }} /><span className="ov-sk" style={{ width: 220, height: 36 }} /></div>
      <span className="ov-sk" style={{ height: 240, borderRadius: 16 }} />
      <span className="ov-sk" style={{ height: 320, borderRadius: 16 }} />
    </div>
  );

  return (
    <div className="gx">
      <PageHeader kicker="Guests" title="Guests"
        status={guests.length ? <><b>{guests.length.toLocaleString("en-US")}</b> people who stayed with you or asked to hear from you.</> : "People who stayed with you or asked to hear from you."}
        actions={guests.length > 0 ? <>
          <button type="button" className="ov-ghost gx-act" onClick={() => copyEmails(list)}>Copy {filter === "All" && !needle ? "all" : list.length.toLocaleString("en-US")} emails</button>
          <button type="button" className="ov-ghost gx-act" onClick={() => exportCsv(list)}>Download CSV</button>
        </> : undefined} />

      {limit !== null && guests.length > limit && (
        <p className="notice" role="status">Your {PLAN_INFO[billing!.plan as keyof typeof PLAN_INFO].name} plan sends to up to {limit.toLocaleString("en-US")} guests at a time. Send to one tag at a time, or <Link href="/billing" style={{ color: "inherit", fontWeight: 600 }}>upgrade your plan</Link>.</p>
      )}

      <section className={drop ? "card gx-add drop" : "card gx-add"} aria-labelledby="gx-add-h"
        onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDrop(true); } }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrop(false); }}
        onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); setDrop(false); readFile(e.dataTransfer.files[0]); } }}>
        <div className="gx-add-l">
          <div className="hp-h"><h2 id="gx-add-h">Add guests</h2><p>Paste one per line (&quot;Name, email&quot; or just the email), or drop the CSV your booking system exports. You check them before they&apos;re added.</p></div>
          <label className="field"><span className="sr-only">Guests to add</span>
            <textarea className="input gx-ta" rows={5} value={text} onChange={(e) => { setText(e.target.value); setFileName(""); }} placeholder={"Sarah Kim, sarah.kim@gmail.com\njames.r@gmail.com"} spellCheck={false} />
          </label>
          <div className="gx-row">
            <button type="button" className="ov-ghost gx-act" onClick={() => file.current?.click()}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 16V4M7 9l5-5 5 5M5 20h14" /></svg>Upload CSV</button>
            {fileName && <span className="gx-file" title={fileName}>{fileName}</span>}
            <input ref={file} type="file" accept=".csv,.txt,.tsv,text/csv" hidden onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
          {err && <p className="hp-help bad" role="alert" style={{ margin: 0 }}>{err}</p>}
        </div>

        <div className="gx-add-r">
          {!preview ? (
            <div className="gx-consent">
              <b>Only people who said yes</b>
              <span>Guests who stayed with you or signed up. Bought lists break anti-spam rules and land your emails in spam. Every email has an unsubscribe link.</span>
            </div>
          ) : (
            <div className="gx-prev" aria-live="polite">
              <div className="gx-prev-h">
                <b>{ready2 ? `${plural(ready2, "new guest")} to add` : "No new guests found"}</b>
                <span>{[preview.dup ? `${preview.dup} already on your list` : "", preview.bad ? `${plural(preview.bad, "line")} without an email, skipped` : ""].filter(Boolean).join(" · ") || "Check the names before adding."}</span>
              </div>
              {ready2 > 0 && (
                <ul className="gx-prev-l">
                  {preview.added.slice(0, 6).map((g) => <li key={g.email}><span className={g.name ? "" : "dim"} title={g.name}>{g.name || "No name"}</span><em title={g.email}>{g.email}</em></li>)}
                  {ready2 > 6 && <li className="more">and {plural(ready2 - 6, "more")}</li>}
                </ul>
              )}
              {ready2 > 0 && <div className="field"><span className="gx-k">Tag them as</span>
                <div className="ev-filters gx-tags" role="radiogroup" aria-label="Tag for new guests">{tags.map((t) => <button key={t} type="button" role="radio" className="ev-filter" aria-checked={t === tag} aria-pressed={t === tag} onClick={() => setTag(t)}>{t}</button>)}</div>
              </div>}
              <div className="gx-row">
                {ready2 > 0 && <button type="button" className="btn btn-teal btn-sm" onClick={add} disabled={adding}>{adding ? "Adding…" : `Add ${plural(ready2, "guest")}`}</button>}
                <button type="button" className="ov-ghost gx-act" onClick={() => { setText(""); setFileName(""); setErr(""); }}>Clear</button>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="card gx-list" aria-label="Your guests">
        <div className="gx-bar">
          <div className="ev-filters evx-kinds" role="group" aria-label="Filter by tag">
            {["All", ...tags].filter((t) => t === "All" || counts[t] || t === filter).map((t) => <button key={t} type="button" className="ev-filter" aria-pressed={t === filter} onClick={() => setFilter(t)}>{t}<em>{counts[t]}</em></button>)}
          </div>
          {guests.length > 0 && (
            <label className="evx-search gx-search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <span className="sr-only">Search guests</span>
              <input ref={search} type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { setQ(""); e.currentTarget.blur(); } }} placeholder="Search name or email" autoComplete="off" />
              {q ? <button type="button" className="evx-clear" onClick={() => setQ("")} aria-label="Clear search">×</button> : <kbd aria-hidden>/</kbd>}
            </label>
          )}
        </div>

        {sel.size > 0 && (
          <div className="gx-bulk" role="region" aria-label="Selected guests">
            <b>{plural(sel.size, "guest")} selected</b>
            <label className="gx-bulk-tag">Tag as
              <select className="input" value="" onChange={(e) => e.target.value && retag(sel, e.target.value)} aria-label="Tag selected guests"><option value="">Choose…</option>{tags.map((t) => <option key={t}>{t}</option>)}</select>
            </label>
            <button type="button" className="ov-ghost gx-act" onClick={() => copyEmails(guests.filter((g) => sel.has(g.email)))}>Copy emails</button>
            <button type="button" className="ov-ghost gx-act cp-del" onClick={() => removeMany(sel)}>Remove</button>
            <button type="button" className="ov-ghost gx-act" onClick={() => setSel(new Set())}>Cancel</button>
          </div>
        )}

        {list.length === 0 ? (
          <div className="cp-none">
            {guests.length ? <><span>No guests match{needle ? <> “{q.trim()}”</> : ` ${filter}`}.</span><button type="button" className="ov-ghost" onClick={() => { setQ(""); setFilter("All"); }}>Show all guests</button></>
              : <><b className="gx-empty-b">Your list is empty</b><span>Paste a few guests above, or drop your booking system&apos;s CSV. Then your emails have someone to go to.</span></>}
          </div>
        ) : (
          <ul className="gx-rows">
            <li className="gx-head">
              <label className="gx-cb"><input type="checkbox" checked={allSel} onChange={() => setSel(allSel ? new Set() : new Set(visible.map((g) => g.email)))} aria-label={allSel ? "Unselect all" : `Select all ${visible.length} shown`} /></label>
              <span>Guest</span><span className="gx-hide-s">Tag</span><span className="gx-hide-s">Added</span><span />
            </li>
            {visible.map((g) => (
              <li key={g.email} className={sel.has(g.email) ? "gx-r on" : "gx-r"}>
                <label className="gx-cb"><input type="checkbox" checked={sel.has(g.email)} onChange={() => toggle(g.email)} aria-label={`Select ${g.name || g.email}`} /></label>
                <span className="gx-who">
                  <span className="gx-av" aria-hidden>{(g.name || g.email).charAt(0).toUpperCase()}</span>
                  <span className="gx-nm">
                    {editing === g.email
                      ? <input className="input gx-edit" autoFocus defaultValue={g.name} aria-label={`Name for ${g.email}`} onBlur={(e) => rename(g, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setEditing(null); }} />
                      : <button type="button" className={g.name ? "gx-name" : "gx-name dim"} onClick={() => setEditing(g.email)} title="Edit name">{g.name || "Add name"}</button>}
                    <span className="gx-mail" title={g.email}>{g.email}</span>
                  </span>
                </span>
                <select className="gx-tag" aria-label={`Tag for ${g.email}`} value={g.tag} onChange={(e) => retag(new Set([g.email]), e.target.value)}>{tags.map((t) => <option key={t}>{t}</option>)}</select>
                <span className="gx-date gx-hide-s ov-num">{new Date(g.added).toLocaleDateString("en-US", { month: "short", day: "numeric", year: new Date(g.added).getFullYear() === new Date().getFullYear() ? undefined : "numeric" })}</span>
                <button type="button" className="gx-del" aria-label={`Remove ${g.name || g.email}`} title="Remove" onClick={() => removeOne(g)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
                </button>
              </li>
            ))}
          </ul>
        )}
        {list.length > shown && <div className="evx-more"><button type="button" className="btn btn-o btn-sm" onClick={() => setShown((n) => n + PAGE)}>Show more <span className="ov-num">({list.length - shown} left)</span></button></div>}
      </section>

      {toast && <div className="hd-toast" role="status" aria-live="polite"><span>{toast.t}</span>{toast.undo && <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>}<button type="button" className="hd-toast-x" onClick={() => setToast(null)} aria-label="Dismiss">×</button></div>}
    </div>
  );
}
