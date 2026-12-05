"use client";
import { isWaiting } from "@/lib/inbox/waiting";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Logo, LogoMark, Wordmark } from "@/components/Logo";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { useUiFlags } from "@/lib/ui";
import { useSeedPhotos } from "@/lib/useSeedPhotos";
import { leaveSetupFocus, markFocusPage, readSetupFocus } from "@/lib/setupFocus";
import { BillingBanner, PlanBadge, PlanChip } from "@/components/BillingPanel";
import { PLAN_INFO, timeLeft, useBilling } from "@/lib/useBilling";
import { VerifyEmail } from "@/components/auth/VerifyEmail";
import { useDemand } from "@/lib/useDemand";
import { useGuests, useLeads } from "@/lib/store";
import { CommandMenu } from "@/components/CommandMenu";
import { StudioTour } from "@/components/StudioTour";

const I = {
  home: "M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z",
  events: "M4 6h16v15H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17.5h2",
  holidays: "M4 6h16v15H4zM4 10h16M8 3v4M16 3v4M12 12.6l1.1 2.2 2.4.35-1.75 1.7.4 2.4L12 18.1l-2.15 1.15.4-2.4-1.75-1.7 2.4-.35z",
  page: "M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  inbox: "M3 13l3-8h12l3 8v6H3zM3 13h5l1 2h6l1-2h5",
  emails: "M4 4l16 8-16 8 3-8zM7 12h13",
  guests: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3",
  reviews: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
  billing: "M3 6h18v12H3zM3 10h18M7 15h3",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1",
  template: "M4 4h16v16H4zM4 9h16M9 9v11",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.5V14M12 17.5v.01",
  site: "M3 11l9-7 9 7M5 10v10h14V10",
  out: "M11 4H5v16h6M9 12h11m-4-4 4 4-4 4",
  more: "M5 12h.01M12 12h.01M19 12h.01",
};
const Ico = ({ d, s = 18 }: { d: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden style={{ flex: "none" }}><path d={d} /></svg>;

type Item = { href: string; label: string; icon: string; badge?: "events" | "inbox" | "plan" };
const groups: { title: string; items: Item[] }[] = [
  { title: "", items: [{ href: "/dashboard", label: "Dashboard", icon: I.home }, { href: "/events", label: "Events", icon: I.events, badge: "events" }, { href: "/calendar", label: "Holidays & dates", icon: I.holidays }, { href: "/hotel-page", label: "Hotel page", icon: I.page }] },
  { title: "Guests", items: [{ href: "/inbox", label: "Inbox", icon: I.inbox, badge: "inbox" }, { href: "/campaigns", label: "Emails", icon: I.emails }, { href: "/email-template", label: "Email template", icon: I.template }, { href: "/guests", label: "Guests", icon: I.guests }, { href: "/reviews", label: "Reviews", icon: I.reviews }] },
  { title: "Account", items: [{ href: "/billing", label: "Plan & billing", icon: I.billing }, { href: "/settings", label: "Hotel setup", icon: I.settings }, { href: "/contact", label: "Help & support", icon: I.help }] },
];
const tabs = [groups[0].items[0], groups[0].items[1], groups[1].items[0], groups[1].items[1], groups[1].items[3]];
/** Pages that live under a tab without being one. */
const under: Record<string, string> = { "/templates": "/campaigns", "/welcome": "/dashboard", "/google": "/hotel-page", "/journey": "/campaigns" };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname() || "";
  const { user, loading, signOut, demo, needsVerification, getToken } = useAuth();
  const { profile, ready } = useProfile(user?.uid);
  const ui = useUiFlags(user?.uid);
  useSeedPhotos(user?.uid, getToken, path, !!needsVerification);
  // A hotel that came from the Stays pages: claim the 30-day, all-features trial once, right after signing up.
  const { billing, refresh: refreshBilling } = useBilling();
  useEffect(() => {
    if (!user || needsVerification) return;
    let mark: { at?: number } | null = null;
    try { mark = JSON.parse(localStorage.getItem("bhcmo-offer") || "null"); } catch {}
    if (!mark || Date.now() - (mark.at || 0) > 7 * 864e5) return;
    (async () => {
      try {
        const r = await fetch("/api/billing/offer", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken: await getToken() }) });
        if (r.ok || r.status === 401 || r.status === 403) { if (r.ok) localStorage.removeItem("bhcmo-offer"); refreshBilling?.(); }
      } catch {}
    })();
  }, [user, needsVerification, getToken, refreshBilling]);
  // Opened from the setup screen: show only that page, with a way back.
  const [focusRoute, setFocusRoute] = useState<{ path: string; active: boolean }>();
  const setupFocus = focusRoute?.path === path && focusRoute.active;
  useEffect(() => { const on = readSetupFocus(path); if (on) markFocusPage(path); else markFocusPage(""); setFocusRoute({ path, active: on }); }, [path]);
  const [menu, setMenu] = useState(false);
  const [cmd, setCmd] = useState(false);
  const [tourOwner, setTourOwner] = useState("");
  const dismissedTour = useRef("");
  const tourOpen = !!user?.uid && tourOwner === user.uid;
  const [mac, setMac] = useState(true);
  // Collapsed rail or full sidebar, remembered per browser.
  const [rail, setRail] = useState(false);
  useEffect(() => { try { setRail(localStorage.getItem("sb-rail") === "1"); } catch {} }, []);
  const toggleRail = () => setRail((r) => { try { localStorage.setItem("sb-rail", r ? "0" : "1"); } catch {} return !r; });
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)), []);
  const { d: demand } = useDemand();
  const [leads] = useLeads(user?.uid);
  const [guests] = useGuests(user?.uid);
  const acct = useRef<HTMLDivElement>(null);
  const accountTrigger = useRef<HTMLButtonElement>(null);
  const [side, setSide] = useState<{ left: number; bottom: number } | null>(null);
  useLayoutEffect(() => {
    if (!menu) { setSide(null); return; }
    const row = acct.current;
    const sidebar = row?.closest(".sb");
    if (!row || !sidebar) return;
    const place = () => {
      const anchor = row.getBoundingClientRect();
      const frame = sidebar.getBoundingClientRect();
      if (!anchor.width) { setSide(null); return; }
      if (anchor.bottom <= Math.max(0, frame.top) || anchor.top >= Math.min(frame.bottom, window.innerHeight)) {
        setMenu(false);
        return;
      }
      const left = Math.round(frame.right + 10);
      const bottom = Math.max(12, Math.min(window.innerHeight - 160, Math.round(window.innerHeight - Math.min(anchor.bottom, frame.bottom))));
      setSide((current) => current?.left === left && current.bottom === bottom ? current : { left, bottom });
    };
    place();
    window.addEventListener("resize", place); window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [menu, rail]);
  const navRef = useRef<HTMLElement>(null);
  const [mark, setMark] = useState<{ top: number; h: number } | null>(null);
  const leaving = useRef(false);
  const [closing, setClosing] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const toggleAccount = (event: React.MouseEvent<HTMLButtonElement>) => {
    accountTrigger.current = event.currentTarget;
    setSignOutError(false);
    setMenu((open) => !open);
  };
  const logOut = async () => {
    if (leaving.current) return;
    leaving.current = true;
    setClosing(true);
    setSignOutError(false);
    try {
      await signOut();
      window.location.replace("/");
    } catch {
      leaving.current = false;
      setClosing(false);
      setSignOutError(true);
    }
  };
  useEffect(() => {
    if (!menu) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Element && !event.target.closest("[data-acct]")) setMenu(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      setMenu(false);
      accountTrigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [menu]);
  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    if (!loading && !user && !leaving.current) router.replace(path && path !== "/dashboard" ? `/login?next=${encodeURIComponent(path)}` : "/login");
  }, [loading, user, router]);
  useEffect(() => {
    if (user && ready && !profile && !needsVerification) router.replace("/signup");
  }, [user, ready, profile, needsVerification, router]);

  const base = "/" + path.split("/")[1];
  const waitingForSetup = !!profile?.onboarding && !ui.ready;
  const setupPending = !!profile?.onboarding && ui.ready && !ui.flags.welcomeDone;
  const mustResumeSetup = setupPending && base !== "/welcome" && !setupFocus;
  const tourPending = ui.ready && ui.flags.studioTour === "pending";
  useEffect(() => {
    const uid = user?.uid;
    if (!uid || base !== "/dashboard" || !ready || !profile || needsVerification || setupPending || setupFocus || !tourPending || dismissedTour.current === uid) return;
    try { if (localStorage.getItem("bhcmo-studio-tour-" + uid)) return; } catch {}
    setCmd(false);
    setTourOwner(uid);
  }, [user?.uid, base, ready, profile, needsVerification, setupPending, setupFocus, tourPending]);
  useEffect(() => {
    if (ready && !needsVerification && mustResumeSetup && focusRoute?.path === path) router.replace("/welcome");
  }, [ready, needsVerification, mustResumeSetup, focusRoute, path, router]);
  const isActive = (href: string) => path === href || under[base] === href || (href !== "/dashboard" && base === href);
  // The highlight glides to the active link.
  useLayoutEffect(() => {
    const el = navRef.current?.querySelector<HTMLElement>('a[aria-current="page"]');
    setMark(el ? { top: el.offsetTop, h: el.offsetHeight } : null);
  }, [path, ready, profile, demand?.eventsCount, rail]);

  if (user && needsVerification) return <main className="vf-screen"><VerifyEmail /></main>;
  if (base === "/welcome") return (
    <div className="focus focus-setup">
      <header className="focus-top"><Logo href="/welcome" size={18} /></header>
      <main className="focus-main focus-mid">{children}</main>
    </div>
  );
  if (loading || !user || !ready || !profile || waitingForSetup || mustResumeSetup) {
    if (closing || leaving.current) return <div className="studio-signout-status" role="status">Signing out…</div>;
    return (
      <div className="shell" aria-busy="true">
        <aside className="sb sk-side" aria-hidden><span className="sk" style={{ width: 150, height: 22 }} /><span className="sk" style={{ height: 54, borderRadius: 16 }} />{[0, 1, 2, 3, 4, 5, 6].map((i) => <span key={i} className="sk" style={{ height: 18, width: `${60 + (i % 3) * 12}%`, margin: "8px 12px" }} />)}</aside>
        <main className="shell-main" aria-hidden><span className="sk" style={{ width: 180, height: 12 }} /><span className="sk" style={{ width: 360, height: 44, margin: "12px 0 30px" }} /><div className="sk-grid">{[0, 1, 2, 3].map((i) => <span key={i} className="sk" style={{ height: i === 3 ? 230 : 110, borderRadius: 18 }} />)}</div></main>
      </div>
    );
  }

  const hotelInitial = (profile.name.replace(/^the\s+/i, "") || "?").charAt(0).toUpperCase();
  // Names typed in capitals read as shouting in the sidebar.
  const hotelName = profile.name === profile.name.toUpperCase() ? profile.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : profile.name;
  const town = (demand?.town || profile.town || "").split(",")[0].trim();
  const waiting = leads.filter((l) => !l.ignored && isWaiting(l)).length;
  const badge = (b?: Item["badge"]) => {
    if (b === "events" && demand?.eventsCount) return <span className="sb-badge">{demand.eventsCount}</span>;
    if (b === "inbox" && waiting) return <span className="sb-badge hot">{waiting}</span>;
    return null;
  };
  const live = !!demand?.published;
  const paid = billing?.plan === "essential" || billing?.plan === "pro";
  const plan = billing?.enabled ? (paid ? PLAN_INFO[billing.plan as "essential" | "pro"] : PLAN_INFO.trial) : null;
  const used = plan ? Math.min(1, guests.length / plan.guests) : 0;
  const daysLeft = billing?.plan === "trial" && billing.trialEndsAt ? Math.max(0, Math.ceil((new Date(billing.trialEndsAt).getTime() - Date.now()) / 864e5)) : null;
  const planLine = !billing?.enabled ? "" : billing.plan === "expired" ? "Pilot ended" : billing.plan === "trial" ? timeLeft(billing.trialEndsAt) : billing.subscription?.cancelAtPeriodEnd ? `Ends ${billing.subscription.renewsAt ? new Date(billing.subscription.renewsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "soon"}` : billing.subscription?.renewsAt ? `Renews ${new Date(billing.subscription.renewsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "Monthly";

  // Keep the return path for existing links opened from setup.
  if (setupFocus) return (
    <div className="focus">
      <header className="focus-top focus-top-back">
        <Logo href="/welcome" size={18} />
        <div className="focus-acts">
          <button type="button" className="focus-back" onClick={() => { leaveSetupFocus(); router.push("/welcome"); }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M15 18l-6-6 6-6" /></svg>Back to setup</button>
        </div>
      </header>
      <main className="focus-main focus-wide"><div className="page-in">{children}</div></main>
    </div>
  );
  const avatar = (s: number) => <span className="sb-av" style={{ width: s, height: s, background: profile.color || "var(--forest)", fontSize: s * 0.46 }}>{hotelInitial}</span>;
  const dismissTour = (outcome: "completed" | "skipped") => {
    setTourOwner("");
    if (!tourPending) return;
    dismissedTour.current = user.uid;
    try { localStorage.setItem("bhcmo-studio-tour-" + user.uid, outcome); } catch {}
    void ui.set({ studioTour: outcome }).catch(() => {});
  };
  const menuBox = (id: string) => (
    <div id={id} role="group" aria-label="Account options" className="acct-menu sb-menu">
      <div className="sb-menu-me sb-menu-account">
        {avatar(38)}
        <span>
          <b>{user.name || profile.name}</b>
          <small>{user.email}</small>
        </span>
      </div>
      <div className="sb-menu-more">
        {[groups[0].items[2], groups[0].items[3], groups[1].items[2], groups[1].items[4], ...groups[2].items].map((it) => <Link key={it.href} href={it.href} onClick={() => setMenu(false)}><Ico d={it.icon} s={17} />{it.label}</Link>)}
      </div>
      <button type="button" onClick={() => {
        setMenu(false);
        setCmd(false);
        setTourOwner(user.uid);
      }}>
        <Ico d={I.help} s={16} />Product tour
      </button>
      <div className="sb-menu-session">
        <button type="button" className="sb-signout" onClick={logOut} disabled={closing}>
          <Ico d={I.out} s={16} />{closing ? "Signing out…" : "Sign out"}
        </button>
        {signOutError && <p role="alert">Couldn’t sign out. Please try again.</p>}
      </div>
    </div>
  );

  return (
    <div className={rail ? "shell is-rail" : "shell"}>
      <div className="shell-wide">
        {demo && <div style={{ background: "var(--butter)", color: "#6b4a0f", fontSize: 13, textAlign: "center", padding: "8px 16px" }}>Demo mode: add your Firebase keys to .env.local to turn on real accounts.</div>}
        <div className="mb-only"><BillingBanner billing={billing} /></div>
      </div>

      <aside className="sb" aria-label="Studio">
        <button type="button" className="sb-tog" onClick={toggleRail} aria-expanded={!rail} aria-label={rail ? "Expand sidebar" : "Collapse sidebar"} title={rail ? "Expand sidebar" : "Collapse sidebar"}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <div className="sb-in">
          <div className="sb-top">
            <a href="/" className="sb-logo" aria-label="boutiquehotelscmo home"><LogoMark size={28} /><span className="sb-fade"><Wordmark size={17} /></span></a>
            <button type="button" className="sb-find sb-fade" onClick={() => setCmd(true)} aria-label={`Search (${mac ? "⌘" : "Ctrl"} K)`} title={`Search · ${mac ? "⌘" : "Ctrl"} K`}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            </button>
          </div>
          <Link href="/hotel-page" className="sb-hotel" data-tip={hotelName}>
            {demand?.cover ? <span className="sb-photo" style={{ backgroundImage: `url(${demand.cover})` }} aria-hidden /> : <span className="sb-mono" aria-hidden>{hotelInitial}</span>}
            <span className="sb-fade" style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
              <b>{hotelName}</b>
              <span className={live ? "sb-live on" : "sb-live"}><i /><span className="sb-live-t">{live ? `Live${town ? ` · ${town}` : ""}` : "Page not live yet"}</span></span>
            </span>
          </Link>
          <nav ref={navRef} className="sb-nav" aria-label="App">
            {mark && <span className="sb-mark" style={{ transform: `translateY(${mark.top}px)`, height: mark.h }} aria-hidden />}
            {groups.map((g, gi) => (
              <div key={gi} className="sb-group">
                {g.title && <span className="sb-title"><span className="sb-fade">{g.title}</span></span>}
                {g.items.map((it) => {
                  const b = badge(it.badge);
                  return (
                    <Link key={it.href} href={it.href} className={b ? "sb-link has-dot" : "sb-link"} data-tour-nav={it.href} data-hot={it.badge === "inbox" ? "1" : undefined} data-tip={it.label} aria-current={isActive(it.href) ? "page" : undefined}>
                      <Ico d={it.icon} s={19} /><span className="sb-label sb-fade">{it.label}</span>{b && <span className="sb-fade">{b}</span>}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
          <div className="sb-foot">
            {plan && (
              <>
                <div className="sb-plancard sb-fade">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><b>{billing?.plan === "expired" ? "Pilot ended" : plan.name}</b>{planLine && billing?.plan !== "expired" && <span className={billing?.plan === "trial" ? "sb-left" : "muted"} style={{ fontSize: 12 }}>{planLine}</span>}</div>
                  <div className="sb-bar" title={`${guests.length.toLocaleString("en-US")} of ${plan.guests.toLocaleString("en-US")} guests`}><i style={{ width: `${Math.max(2, used * 100)}%` }} /></div>
                  <Link href="/billing" className={billing?.plan === "pro" ? "btn btn-o btn-sm" : "btn btn-teal btn-sm"} style={{ width: "100%" }}>{billing?.plan === "pro" ? "Manage plan" : "Upgrade plan"}</Link>
                </div>
                <Link href="/billing" className="sb-tile" data-tip={billing?.plan === "pro" ? "Manage plan" : "Upgrade plan"} aria-label={billing?.plan === "pro" ? "Manage plan" : `Upgrade plan${daysLeft != null ? `, ${daysLeft} days of trial left` : ""}`}>
                  {daysLeft != null ? <><b>{daysLeft}d</b><span>TRIAL</span></> : <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={I.billing} /></svg>}
                </Link>
              </>
            )}
            <div className="sb-me" data-acct ref={acct}>
              <div className={menu ? "sb-mebtn open" : "sb-mebtn"}>
                {rail ? <button type="button" className="sb-av-btn" onClick={toggleAccount} aria-controls={menu && side ? "studio-account-desktop" : undefined} aria-expanded={menu} aria-label="Account menu">{avatar(40)}</button> : avatar(40)}
                <span className="sb-fade" style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column", textAlign: "left", gap: 1 }}>
                  <b>{user.name || profile.name}</b><span className="muted">{user.email}</span>
                </span>
                {!rail && <button type="button" className="sb-fade sb-dots" onClick={toggleAccount} aria-controls={menu && side ? "studio-account-desktop" : undefined} aria-expanded={menu} aria-label="Account menu">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
                </button>}
              </div>
              {menu && side && <div className="sb-menu-side" style={{ left: side.left, bottom: side.bottom }}>{menuBox("studio-account-desktop")}</div>}
            </div>
          </div>
        </div>
      </aside>

      <header className="mb-top">
        <Logo href="/" size={17} />
        <button type="button" className="mb-search" onClick={() => setCmd(true)} aria-label="Search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg></button>
        <div data-acct style={{ position: "relative" }}>
          <button type="button" className="acct-btn" data-tour-nav="/hotel-page" onClick={toggleAccount} aria-controls={menu ? "studio-account-mobile" : undefined} aria-expanded={menu} aria-label="Account menu">
            <PlanBadge billing={billing} />{avatar(32)}
          </button>
          {menu && <div className="mb-menu">{menuBox("studio-account-mobile")}</div>}
        </div>
      </header>

      <main className="shell-main"><div className="dt-only"><BillingBanner billing={billing} /></div><div className="plan-chip-at dt-only"><PlanChip billing={billing} /></div><div key={base} className="page-in">{children}</div></main>
      {tourOpen ? <StudioTour key={user.uid} onDismiss={dismissTour} /> : <CommandMenu open={cmd} setOpen={setCmd} />}

      <nav className="mb-tabs" aria-label="App">
        {tabs.map((it) => (
          <Link key={it.href} href={it.href} data-tour-nav={it.href} aria-current={isActive(it.href) ? "page" : undefined}>
            <span className="mb-ico"><Ico d={it.icon} s={20} />{it.badge === "inbox" && waiting > 0 && <i />}</span>{it.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
