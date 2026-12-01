"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Stops someone leaving a page with unsaved edits: the browser asks on reload/close, and links
 * inside the app open a small dialog to save, discard or keep editing.
 */
export function useUnsaved(dirty: boolean, onSave: () => Promise<boolean | void> | boolean | void) {
  const router = useRouter();
  const [to, setTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dirtyRef = useRef(dirty); dirtyRef.current = dirty;

  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => { if (dirtyRef.current) { e.preventDefault(); e.returnValue = ""; } };
    const click = (e: MouseEvent) => {
      if (!dirtyRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
      e.preventDefault(); e.stopPropagation();
      setTo(u.pathname + u.search + u.hash);
    };
    window.addEventListener("beforeunload", before);
    document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", before); document.removeEventListener("click", click, true); };
  }, []);

  // While the dialog is open: Esc keeps editing, Tab stays inside it, the page behind doesn't scroll.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!to) return;
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) { e.preventDefault(); setTo(null); return; }
      if (e.key !== "Tab" || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLButtonElement>("button:not([disabled])")];
      if (!f.length) return;
      const i = f.indexOf(document.activeElement as HTMLButtonElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("keydown", key, true); document.body.style.overflow = overflow; prev?.focus?.(); };
  }, [to, busy]);

  const go = (href: string) => { dirtyRef.current = false; setTo(null); router.push(href); };
  // Rendered on <body>: inside the page an animated parent would trap the overlay in the content area.
  const dialog = to && typeof document !== "undefined" ? createPortal(
    <div className="uv-bg" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setTo(null); }}>
      <div ref={box} className="uv" role="alertdialog" aria-modal="true" aria-labelledby="uv-t" aria-describedby="uv-d">
        <h2 id="uv-t">Save your changes?</h2>
        <p id="uv-d">You have changes on this page that aren&apos;t saved yet.</p>
        <div className="uv-acts">
          <button type="button" className="btn btn-sm" disabled={busy} autoFocus onClick={async () => { setBusy(true); const ok = await onSave(); setBusy(false); if (ok !== false) go(to); }}>{busy ? "Saving…" : "Save and continue"}</button>
          <button type="button" className="btn btn-o btn-sm" disabled={busy} onClick={() => go(to)}>Discard</button>
          <button type="button" className="uv-keep" disabled={busy} onClick={() => setTo(null)}>Keep editing</button>
        </div>
      </div>
    </div>,
    document.body,
  ) : null;
  return dialog;
}

/** The status line and Save button used at the bottom of editing pages. */
/**
 * A floating save control. Hidden while there's nothing to save; slides up with Discard and Save when
 * something changes; confirms "Saved" for a moment after saving; keeps errors on screen with Retry.
 */
export function SaveBar({ dirty, saving, saved, error, onSave, onDiscard, label = "Save changes", children }: { dirty: boolean; saving: boolean; saved: boolean; error?: string; onSave: () => void; onDiscard?: () => void; label?: string; children?: React.ReactNode }) {
  // Ctrl/Cmd + S saves, like a document.
  const ref = useRef({ dirty, saving, onSave }); ref.current = { dirty, saving, onSave };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (ref.current.dirty && !ref.current.saving) ref.current.onSave(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  // "Saved" shows briefly after a save, then the bar gets out of the way.
  const [flash, setFlash] = useState(false);
  const was = useRef(saving);
  useEffect(() => {
    if (was.current && !saving && saved && !error) { setFlash(true); const t = setTimeout(() => setFlash(false), 2200); was.current = saving; return () => clearTimeout(t); }
    was.current = saving;
  }, [saving, saved, error]);
  const mode = error ? "error" : saving ? "saving" : dirty ? "dirty" : flash ? "saved" : "idle";
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  return (
    <div className={`sv sv-${mode}`} role="region" aria-label="Save changes" aria-hidden={mode === "idle"}>
      <div className="sv-pill">
        <span className="sv-st" role="status" aria-live="polite">
          {mode === "saved" ? <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5 9-10" /></svg> : mode === "saving" ? <i className="sv-spin" aria-hidden /> : <i aria-hidden />}
          {mode === "error" ? <span className="sv-err">{error}</span> : mode === "saving" ? "Saving…" : mode === "dirty" ? "Unsaved changes" : mode === "saved" ? "All changes saved" : ""}
        </span>
        {(mode === "dirty" || mode === "error" || mode === "saving") && (
          <span className="sv-acts">
            {children}
            {onDiscard && mode !== "saving" && <button type="button" className="sv-btn ghost" onClick={onDiscard}>Discard</button>}
            <button type="button" className="sv-btn" onClick={onSave} disabled={saving} aria-keyshortcuts="Control+S Meta+S">
              {saving ? "Saving…" : error ? "Try again" : label}
              {!saving && !error && <kbd aria-hidden>{mac ? "⌘S" : "Ctrl S"}</kbd>}
            </button>
          </span>
        )}
      </div>
    </div>
  );
}
