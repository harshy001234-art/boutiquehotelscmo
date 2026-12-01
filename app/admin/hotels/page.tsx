"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";

type Row = { slug: string; name: string; place: string; published: boolean; updatedAt: number };

/** Every hotel page on the site, with a switch to hide any of them. */
export default function AdminHotels() {
  const { user, getToken } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const call = useCallback(async (body: object) => {
    setErr("");
    const r = await fetch("/api/admin/listings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken: await getToken(), ...body }) }).catch(() => null);
    const j = (await r?.json().catch(() => ({}))) as { rows?: Row[]; error?: string };
    if (j?.rows) setRows(j.rows.sort((a, b) => Number(b.published) - Number(a.published) || b.updatedAt - a.updatedAt)); else setErr(j?.error || "Couldn't load.");
  }, [getToken]);
  useEffect(() => { if (user) call({}); }, [user, call]);
  const live = rows?.filter((r) => r.published).length || 0;
  const [dbMsg, setDbMsg] = useState("");
  const dbCall = async (action: string) => {
    setBusy(action); setDbMsg("");
    const r = await fetch("/api/admin/db", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken: await getToken(), action }) }).catch(() => null);
    const j = (await r?.json().catch(() => ({}))) as { error?: string; docs?: number; live?: boolean; copied?: number };
    setDbMsg(j?.error ? `✕ ${j.error}` : action === "check" ? `✓ Connected · ${j.docs} documents · ${j.live ? "the site is using our database" : "the site still uses Firestore"}` : action === "fresh" ? "✓ Switched. The site uses our database within a minute." : `✓ Copied ${j.copied} documents. The site switches to our database within a minute.`);
    setBusy("");
  };
  return (
    <main className="container" style={{ padding: "40px 24px 80px", display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div><span className="label">Admin</span><h1 style={{ fontSize: 40 }}>Hotel pages</h1><span className="muted">{rows ? `${rows.length} pages · ${live} live` : "Loading…"}</span></div>
        {live > 0 && <button className="btn" disabled={!!busy} onClick={async () => { if (!confirm(`Hide all ${live} live hotel pages?`)) return; setBusy("all"); await call({ action: "hideAll" }); setBusy(""); }}>{busy === "all" ? "Hiding…" : `Hide all ${live} live pages`}</button>}
      </div>
      <section className="card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
        <b style={{ fontWeight: 500 }}>Our own database (MySQL)</b>
        <span className="muted" style={{ fontSize: 13.5 }}>Hotel pages, events and stats move here from Firestore, so they no longer count against Firestore&apos;s daily limit. Check the connection first, then copy once.</span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-o btn-sm" disabled={!!busy} onClick={() => dbCall("check")}>{busy === "check" ? "Checking…" : "Check connection"}</button>
          <button className="btn btn-sm" disabled={!!busy} onClick={() => { if (confirm("Switch the site to our database now, starting empty? Hotel pages made before this will need to be built again.")) dbCall("fresh"); }}>{busy === "fresh" ? "Switching…" : "Switch now (start fresh)"}</button>
          <button className="btn btn-o btn-sm" disabled={!!busy} onClick={() => { if (confirm("Copy hotel pages, events and stats into our database and switch the site to it?")) dbCall("migrate"); }}>{busy === "migrate" ? "Copying…" : "Copy data and switch"}</button>
        </div>
        {dbMsg && <p className={dbMsg.startsWith("✕") ? "error" : "notice"} style={{ margin: 0 }}>{dbMsg}</p>}
      </section>
      {err && <p className="error">{err}</p>}
      <section className="card" style={{ padding: 8 }}>
        {(rows || []).map((r) => (
          <div key={r.slug} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 14px", borderTop: "1px solid #f0eee8" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: r.published ? "#2f8f55" : "#c9cccc", flex: "none" }} />
            <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}><b style={{ fontWeight: 500 }}>{r.name}</b><span className="muted" style={{ fontSize: 13 }}>{r.place || "—"} · {r.slug}</span></span>
            {r.published ? <>
              <a href={`/stays/hotel/${r.slug}`} target="_blank" rel="noopener" style={{ fontSize: 13 }}>View ↗</a>
              <button className="btn btn-o btn-sm" disabled={!!busy} onClick={async () => { setBusy(r.slug); await call({ action: "hide", slug: r.slug }); setBusy(""); }}>{busy === r.slug ? "Hiding…" : "Hide"}</button>
            </> : <span className="muted" style={{ fontSize: 13 }}>Hidden</span>}
          </div>
        ))}
      </section>
    </main>
  );
}
