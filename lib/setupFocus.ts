"use client";
/**
 * Setup focus: a page opened from the setup screen (e.g. "Add photos and publish") shows just that page,
 * with a Back to setup button, and returns to setup when its job is done.
 * It starts only from a ?setup=1 link. It survives one sign-in round trip (Google or Outlook coming back
 * to /inbox), and ends on any other visit, so a later normal visit always shows the full studio.
 */
const KEY = "bhcmo-setup-focus";
export const SETUP_PAGES = ["/hotel-page", "/inbox", "/campaigns"];
const TTL = 20 * 60_000;

export function readSetupFocus(path: string): boolean {
  if (typeof window === "undefined") return false;
  const base = "/" + (path.split("/")[1] || "");
  try {
    const q = new URLSearchParams(window.location.search);
    if (SETUP_PAGES.includes(base) && q.get("setup") === "1") { sessionStorage.setItem(KEY, JSON.stringify({ base, at: Date.now() })); return true; }
    const k = JSON.parse(sessionStorage.getItem(KEY) || "null") as { base?: string; at?: number } | null;
    const returning = !!k && k.base === base && Date.now() - (k.at || 0) < TTL && (q.has("ms") || q.has("g"));
    if (returning) return true;
    // Same page, still in focus (e.g. the URL was tidied after loading): keep it while on this page.
    if (k && k.base === base && Date.now() - (k.at || 0) < TTL && (window as unknown as { __bhcmoFocusBase?: string }).__bhcmoFocusBase === base) return true;
    sessionStorage.removeItem(KEY);
    return false;
  } catch { return false; }
}
/** Remember, for this page load only, that the current page is in setup focus. */
export function markFocusPage(path: string) { try { (window as unknown as { __bhcmoFocusBase?: string }).__bhcmoFocusBase = "/" + (path.split("/")[1] || ""); } catch {} }
export function leaveSetupFocus() { try { sessionStorage.removeItem(KEY); (window as unknown as { __bhcmoFocusBase?: string }).__bhcmoFocusBase = ""; } catch {} }
export function inSetupFocus() { try { return !!sessionStorage.getItem(KEY); } catch { return false; } }
