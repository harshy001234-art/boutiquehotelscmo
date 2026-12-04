"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

type Cmd = { label: string; hint: string; href: string; group: string; keys?: string };
const CMDS: Cmd[] = [
  { group: "Create", label: "New email", hint: "Write an email to past guests", href: "/campaigns/new", keys: "N" },
  { group: "Create", label: "Import guests", hint: "Add your past guest list", href: "/guests" },
  { group: "Create", label: "Email for an event", hint: "Pick a game, concert or show near you", href: "/events" },
  { group: "Go to", label: "Dashboard", hint: "Today at a glance", href: "/dashboard" },
  { group: "Go to", label: "Events calendar", hint: "Everything on near your hotel", href: "/events" },
  { group: "Go to", label: "Inbox", hint: "Guest enquiries and drafted replies", href: "/inbox" },
  { group: "Go to", label: "Emails", hint: "Drafts, sent and scheduled", href: "/campaigns" },
  { group: "Go to", label: "Email designs", hint: "Templates and fonts", href: "/templates" },
  { group: "Go to", label: "Guests", hint: "Your guest list", href: "/guests" },
  { group: "Go to", label: "Reviews", hint: "Reply to reviews", href: "/reviews" },
  { group: "Go to", label: "Hotel page", hint: "Your public page and booking link", href: "/hotel-page" },
  { group: "Go to", label: "Holidays & your dates", hint: "Every holiday with a send-by day", href: "/calendar" },
  { group: "Account", label: "Plan & billing", hint: "Your plan and invoices", href: "/billing" },
  { group: "Account", label: "Hotel setup", hint: "Rooms, prices, policies and brand", href: "/settings" },
  { group: "Account", label: "Help & support", hint: "Talk to us", href: "/contact" },
];

/** ⌘K / Ctrl+K: jump to any page or start any task from the keyboard. */
export function CommandMenu({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const results = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(!open); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, setOpen]);
  useEffect(() => {
    const panel = dialog.current;
    if (!open || !panel) return;
    const trigger = document.activeElement;
    setQ("");
    setI(0);
    panel.showModal();
    input.current?.focus();
    return () => {
      panel.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);
  const list = useMemo(() => { const t = q.trim().toLowerCase(); return t ? CMDS.filter((c) => `${c.label} ${c.hint}`.toLowerCase().includes(t)) : CMDS; }, [q]);
  useEffect(() => {
    if (open && document.activeElement === input.current) {
      results.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
    }
  }, [open, i, list]);
  if (!open) return null;
  const go = (c?: Cmd) => { if (!c) return; setOpen(false); router.push(c.href); };
  let last = "";
  return (
    <dialog
      ref={dialog}
      className="cmd-back"
      aria-label="Search"
      onKeyDown={(e) => { if (e.key === "Escape") e.stopPropagation(); }}
      onCancel={(e) => { e.preventDefault(); setOpen(false); }}
      onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
    >
      <div className="cmd">
        <div className="cmd-in">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input ref={input} aria-label="Search studio pages and actions" value={q} placeholder="Search or jump to…" onChange={(e) => { setQ(e.target.value); setI(0); }}
            onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); if (list.length) setI((x) => Math.min(list.length - 1, x + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); } else if (e.key === "Enter") { e.preventDefault(); go(list[i]); } }} />
          <kbd className="cmd-esc">Esc</kbd>
          <button type="button" className="cmd-x" onClick={() => setOpen(false)} aria-label="Close search"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg></button>
        </div>
        <div className="cmd-list" ref={results}>
          {list.length === 0 && <p className="muted" role="status" style={{ padding: "18px 16px", margin: 0, fontSize: 14 }}>Nothing found for “{q}”.</p>}
          {list.map((c, n) => {
            const head = c.group !== last ? (last = c.group) : null;
            return (
              <div key={c.label}>
                {head && <div className="cmd-group">{head}</div>}
                <button type="button" className="cmd-item" data-active={n === i} onMouseMove={() => setI(n)} onClick={() => go(c)}>
                  <span><b>{c.label}</b><span className="muted">{c.hint}</span></span><span aria-hidden className="cmd-go">↵</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}
