"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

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

  const go = (href: string) => { dirtyRef.current = false; setTo(null); router.push(href); };
  const dialog = to ? (
    <div className="uv-bg" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setTo(null); }}>
      <div className="uv" role="alertdialog" aria-modal="true" aria-labelledby="uv-t" aria-describedby="uv-d">
        <h2 id="uv-t">Save your changes?</h2>
        <p id="uv-d">You have changes on this page that aren&apos;t saved yet.</p>
        <div className="uv-acts">
          <button type="button" className="btn btn-sm" disabled={busy} autoFocus onClick={async () => { setBusy(true); const ok = await onSave(); setBusy(false); if (ok !== false) go(to); }}>{busy ? "Saving…" : "Save and continue"}</button>
          <button type="button" className="btn btn-o btn-sm" disabled={busy} onClick={() => go(to)}>Discard</button>
          <button type="button" className="uv-keep" disabled={busy} onClick={() => setTo(null)}>Keep editing</button>
        </div>
      </div>
    </div>
  ) : null;
  return dialog;
}

/** The status line and Save button used at the bottom of editing pages. */
export function SaveBar({ dirty, saving, saved, error, onSave, label = "Save changes", children }: { dirty: boolean; saving: boolean; saved: boolean; error?: string; onSave: () => void; label?: string; children?: React.ReactNode }) {
  // Ctrl/Cmd + S saves, like a document.
  const ref = useRef({ dirty, saving, onSave }); ref.current = { dirty, saving, onSave };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (ref.current.dirty && !ref.current.saving) ref.current.onSave(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  return (
    <div className={dirty ? "sv-bar dirty" : "sv-bar"} role="region" aria-label="Save">
      <span className="sv-st" role="status" aria-live="polite">
        <i aria-hidden />
        {error ? <span className="sv-err">{error}</span> : saving ? "Saving…" : dirty ? "Unsaved changes" : saved ? "All changes saved" : "No changes"}
      </span>
      <span className="sv-acts">
        {children}
        <button type="button" className="btn btn-sm" onClick={onSave} disabled={!dirty || saving}>{saving ? "Saving…" : dirty ? label : "Saved"}</button>
      </span>
    </div>
  );
}
