"use client";
import { useState } from "react";
import { fmtDate, type CustomOccasion } from "@/lib/calendar";

const blank = { name: "", date: "", lead: 21, idea: "", yearly: true };
const show = (c: CustomOccasion) => { const [y, m, d] = c.date.split("-").map(Number); return fmtDate(new Date(y, m - 1, d), c.yearly ? { month: "long", day: "numeric" } : { month: "long", day: "numeric", year: "numeric" }); };

/** Add, edit and remove the hotel's own dates. Calls onChange with the full new list. */
export function CustomOccasions({ value, onChange, startOpen = false }: { value: CustomOccasion[]; onChange: (next: CustomOccasion[]) => void | Promise<unknown>; startOpen?: boolean }) {
  const [form, setForm] = useState<typeof blank | null>(startOpen ? blank : null);
  const [editId, setEditId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const sorted = [...value].sort((a, b) => a.date.slice(5).localeCompare(b.date.slice(5)));

  const submit = () => {
    if (!form) return;
    const name = form.name.trim();
    if (!name) return setErr("Give the occasion a name.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) return setErr("Pick a date.");
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const [y, m, d] = form.date.split("-").map(Number);
    if (!form.yearly && new Date(y, m - 1, d) < today) return setErr("That date has passed. Pick a future date or tick “Every year”.");
    const item: CustomOccasion = { id: editId || `o${Date.now().toString(36)}`, name, date: form.date, lead: Math.max(0, Math.min(120, Math.round(form.lead) || 0)), idea: form.idea.trim(), yearly: form.yearly };
    onChange([...value.filter((c) => c.id !== item.id), item]);
    setForm(null); setEditId(null); setErr("");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {sorted.map((c) => (
        <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", background: "#f6f4ee", borderRadius: 14, fontSize: 14 }}>
          <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
            <b style={{ fontWeight: 500 }}>{c.name}</b>
            <span className="muted" style={{ fontSize: 13 }}>{show(c)}{c.yearly ? " · every year" : ""} · send {c.lead} day{c.lead === 1 ? "" : "s"} before</span>
          </span>
          <button type="button" onClick={() => { setEditId(c.id); setForm({ name: c.name, date: c.date, lead: c.lead, idea: c.idea || "", yearly: !!c.yearly }); setErr(""); }} style={{ border: 0, background: "none", textDecoration: "underline", cursor: "pointer", fontSize: 13, color: "var(--lichen)" }}>Edit</button>
          <button type="button" onClick={() => onChange(value.filter((x) => x.id !== c.id))} style={{ border: 0, background: "none", textDecoration: "underline", cursor: "pointer", fontSize: 13, color: "var(--oxblood)" }}>Remove</button>
        </div>
      ))}

      {form ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: 16, border: "1.5px solid #e4e0d6", borderRadius: 16, background: "#fff" }}>
          <label className="field">Occasion name<input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Our 10th anniversary, Harvest festival, Wine weekend…" maxLength={60} /></label>
          <div className="grid-2" style={{ gap: 12 }}>
            <label className="field">Date<input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
            <label className="field">Send how many days before?<input className="input" type="number" min={0} max={120} value={form.lead} onChange={(e) => setForm({ ...form, lead: Number(e.target.value) })} /></label>
          </div>
          <label className="field">Note <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>optional, for your calendar</span><input className="input" value={form.idea} onChange={(e) => setForm({ ...form, idea: e.target.value })} placeholder="Live music in the courtyard, tasting menu" maxLength={80} /></label>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}><input type="checkbox" checked={form.yearly} onChange={(e) => setForm({ ...form, yearly: e.target.checked })} />Every year on this date</label>
          {err && <p className="error" style={{ fontSize: 13 }}>{err}</p>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-sm" onClick={submit}>{editId ? "Save date" : "Add date"}</button>
            <button type="button" className="btn btn-o btn-sm" onClick={() => { setForm(null); setEditId(null); setErr(""); }}>Cancel</button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-o btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => { setForm(blank); setEditId(null); }}>+ Add your own date</button>
      )}
    </div>
  );
}
