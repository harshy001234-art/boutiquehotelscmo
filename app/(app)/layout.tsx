"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/profile";
import { BillingBanner, PlanBadge } from "@/components/BillingPanel";
import { PLAN_INFO, timeLeft, useBilling } from "@/lib/useBilling";
import { VerifyEmail } from "@/components/auth/VerifyEmail";
import { useDemand } from "@/lib/useDemand";
import { useGuests, useLeads } from "@/lib/store";
import { CommandMenu } from "@/components/CommandMenu";
import { Chevron } from "@/components/ui/Button";

const I = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  events: "M4 6h16v15H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17.5h2",
  page: "M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  inbox: "M3 13l3-8h12l3 8v6H3zM3 13h5l1 2h6l1-2h5",
  emails: "M4 4l16 8-16 8 3-8zM7 12h13",
  guests: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3",
  reviews: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
  billing: "M3 6h18v12H3zM3 10h18M7 15h3",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.5V14M12 17.5v.01",
  site: "M3 11l9-7 9 7M5 10v10h14V10",
  out: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  more: "M5 12h.01M12 12h.01M19 12h.01",
};
const Ico = ({ d, s = 18 }: { d: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden style={{ flex: "none" }}><path d={d} /></svg>;

type Item = { href: string; label: string; icon: string; badge?: "events" | "inbox" | "plan" };
const groups: { title: string; items: Item[] }[] = [
  { title: "Grow", items: [{ href: "/dashboard", label: "Home", icon: I.home }, { href: "/events", label: "Events", icon: I.events, badge: "events" }, { href: "/hotel-page", label: "Hotel page", icon: I.page }] },
  { title: "Guests", items: [{ href: "/inbox", label: "Inbox", icon: I.inbox, badge: "inbox" }, { href: "/campaigns", label: "Emails", icon: I.emails }, { href: "/guests", label: "Guests", icon: I.guests }, { href: "/reviews", label: "Reviews", icon: I.reviews }] },
  { title: "Account", items: [{ href: "/billing", label: "Plan & billing", icon: I.billing, badge: "plan" }, { href: "/settings", label: "Settings", icon: I.settings }] },
];
const tabs = [groups[0].items[0], groups[0].items[1], groups[1].items[0], groups[1].items[1], groups[1].items[2]];
/** Pages that live under a tab without being one. */
const under: Record<string, string> = { "/templates": "/campaigns", "/welcome": "/dashboard", "/calendar": "/events", "/google": "/hotel-page", "/journey": "/campaigns" };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname() || "";
  const { user, loading, signOut, demo, needsVerification } = useAuth();
  const { profile, ready } = useProfile(user?.uid);
  const [menu, setMenu] = useState(false);
  const [cmd, setCmd] = useState(false);
  const [mac, setMac] = useState(true);
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)), []);
  const { billing } = useBilling();
  const { d: demand } = useDemand();
  const [leads] = useLeads(user?.uid);
  const [guests] = useGuests(user?.uid);
  const acct = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [mark, setMark] = useState<{ top: number; h: number } | null>(null);
  const leaving = useRef(false);
  const [closing, setClosing] = useState(false);
  const logOut = async () => { leaving.current = true; setClosing(true); setMenu(false); try { await signOut(); } finally { window.location.replace("/"); } };
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target as Element).closest?.("[data-acct]")) setMenu(false); };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [menu]);
  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    if (!loading && !user && !leaving.current) router.replace(path && path !== "/dashboard" ? `/login?next=${encodeURIComponent(path)}` : "/login");
  }, [loading, user, router]);
  useEffect(() => {
    if (user && ready && !profile && !needsVerification) router.replace("/signup");
  }, [user, ready, profile, router]);

  const base = "/" + path.split("/")[1];
  const isActive = (href: string) => path === href || under[base] === href || (href !== "/dashboard" && base === href);
  // The highlight glides to the active link.
  useLayoutEffect(() => {
    const el = navRef.current?.querySelector<HTMLElement>('a[aria-current="page"]');
    setMark(el ? { top: el.offsetTop, h: el.offsetHeight } : null);
  }, [path, ready, profile, demand?.eventsCount]);

  if (user && needsVerification) return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}><VerifyEmail /></div>;
  if (loading || !user || !ready || !profile) {
    if (closing || leaving.current) return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}><span className="muted">Closing your studio…</span></div>;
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
  const waiting = leads.filter((l) => !l.ignored && (l.state === "needs-reply" || l.state === "follow-up")).length;
  const badge = (b?: Item["badge"]) => {
    if (b === "events" && demand?.eventsCount) return <span className="sb-badge">{demand.eventsCount}</span>;
    if (b === "inbox" && waiting) return <span className="sb-badge hot">{waiting}</span>;
    if (b === "plan") return <span className="sb-plan"><PlanBadge billing={billing} /></span>;
    return null;
  };
  const live = !!demand?.published;
  const paid = billing?.plan === "essential" || billing?.plan === "pro";
  const plan = billing?.enabled ? (paid ? PLAN_INFO[billing.plan as "essential" | "pro"] : PLAN_INFO.trial) : null;
  const used = plan ? Math.min(1, guests.length / plan.guests) : 0;
  const planLine = !billing?.enabled ? "" : billing.plan === "expired" ? "Trial ended" : billing.plan === "trial" ? timeLeft(billing.trialEndsAt) : billing.subscription?.cancelAtPeriodEnd ? `Ends ${billing.subscription.renewsAt ? new Date(billing.subscription.renewsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "soon"}` : billing.subscription?.renewsAt ? `Renews ${new Date(billing.subscription.renewsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "Monthly";

  // The welcome screen is a focused room: no menu to wander off into while the page is being built.
  if (base === "/welcome") return (
    <div className="focus">
      <header className="focus-top"><Logo href="/welcome" size={18} /></header>
      <main className="focus-main"><div className="page-in">{children}</div></main>
    </div>
  );
  const avatar = (s: number) => <span className="sb-av" style={{ width: s, height: s, background: profile.color || "var(--forest)", fontSize: s * 0.46 }}>{hotelInitial}</span>;
  const menuBox = (
    <div role="menu" className="card acct-menu sb-menu">
      <div style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 12px 12px" }}>
        {avatar(38)}
        <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
          <b style={{ fontWeight: 500, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.name || profile.name}</b>
          <span className="muted" style={{ fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.email}</span>
        </span>
      </div>
      <div style={{ height: 1, background: "#f0eee8", margin: "0 4px 6px" }} />
      <div className="sb-menu-more">
        {[groups[0].items[2], groups[1].items[3], ...groups[2].items].map((it) => <Link key={it.href} role="menuitem" href={it.href} onClick={() => setMenu(false)}><Ico d={it.icon} s={17} />{it.label}</Link>)}
        <div style={{ height: 1, background: "#f0eee8", margin: "6px 4px" }} />
      </div>
      <Link role="menuitem" href="/settings" onClick={() => setMenu(false)}><Ico d={I.settings} s={17} />Hotel profile</Link>
      <Link role="menuitem" href="/" onClick={() => setMenu(false)}><Ico d={I.site} s={17} />Go to website</Link>
      <Link role="menuitem" href="/contact" onClick={() => setMenu(false)}><Ico d={I.help} s={17} />Help &amp; support</Link>
      <div style={{ height: 1, background: "#f0eee8", margin: "6px 4px" }} />
      <button role="menuitem" type="button" onClick={logOut} style={{ color: "var(--oxblood)" }}><Ico d={I.out} s={17} />Log out</button>
    </div>
  );

  return (
    <div className="shell">
      <div className="shell-wide">
        {demo && <div style={{ background: "var(--butter)", color: "#6b4a0f", fontSize: 13, textAlign: "center", padding: "8px 16px" }}>Demo mode: add your Firebase keys to .env.local to turn on real accounts.</div>}
        <div className={billing?.plan === "trial" ? "mb-only" : undefined}><BillingBanner billing={billing} /></div>
      </div>

      <aside className="sb" aria-label="Studio">
        <div className="sb-top"><Logo href="/" size={17} /></div>
        <Link href="/hotel-page" className="sb-hotel">
          {demand?.cover ? <span className="sb-photo" style={{ backgroundImage: `url(${demand.cover})` }} aria-hidden /> : <span className="sb-mono" aria-hidden>{hotelInitial}</span>}
          <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
            <b>{hotelName}</b>
            <span className={live ? "sb-live on" : "sb-live"}><i />{live ? `Live${town ? ` · ${town}` : ""}` : "Page not live yet"}</span>
          </span>
        </Link>
        <button type="button" className="sb-search" onClick={() => setCmd(true)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <span>Search or jump to…</span><kbd>{mac ? "⌘" : "Ctrl"} K</kbd>
        </button>
        <nav ref={navRef} className="sb-nav" aria-label="App">
          {mark && <span className="sb-mark" style={{ transform: `translateY(${mark.top}px)`, height: mark.h }} aria-hidden />}
          {groups.map((g) => (
            <div key={g.title} className="sb-group">
              <span className="sb-title">{g.title}</span>
              {g.items.map((it) => (
                <Link key={it.href} href={it.href} className="sb-link" aria-current={isActive(it.href) ? "page" : undefined}>
                  <Ico d={it.icon} /><span className="sb-label">{it.label}</span>{badge(it.badge)}
                </Link>
              ))}
            </div>
          ))}
          <a href="/contact" className="sb-link"><Ico d={I.help} /><span className="sb-label">Help &amp; support</span></a>
        </nav>
        <div className="sb-foot">
          {plan && (
            <div className="sb-plancard">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}><b>{billing?.plan === "expired" ? "No plan" : plan.name}</b><span className="muted" style={{ fontSize: 12 }}>{planLine}</span></div>
              <div className="sb-use"><span>Guests</span><span><b>{guests.length.toLocaleString("en-US")}</b> of {plan.guests.toLocaleString("en-US")}</span></div>
              <div className="sb-bar"><i style={{ width: `${Math.max(2, used * 100)}%` }} /></div>
              <Link href="/billing" className={billing?.plan === "pro" ? "btn btn-o btn-sm" : "btn btn-meadow btn-sm"} style={{ width: "100%" }}>{billing?.plan === "pro" ? "Manage plan" : "Upgrade plan"}</Link>
            </div>
          )}
          <div className="sb-me" data-acct ref={acct}>
            <button type="button" className="sb-mebtn" onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu}>
              {avatar(32)}
              <span style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column", textAlign: "left" }}>
                <b>{user.name || profile.name}</b><span className="muted">{user.email}</span>
              </span>
              <Chevron />
            </button>
            {menu && <div className="sb-menu-up">{menuBox}</div>}
          </div>
        </div>
      </aside>

      <header className="mb-top">
        <Logo href="/" size={17} />
        <button type="button" className="mb-search" onClick={() => setCmd(true)} aria-label="Search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg></button>
        <div data-acct style={{ position: "relative" }}>
          <button type="button" className="acct-btn" onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu}>
            <PlanBadge billing={billing} />{avatar(32)}<Chevron />
          </button>
          {menu && <div className="mb-menu">{menuBox}</div>}
        </div>
      </header>

      <main className="shell-main"><div key={base} className="page-in">{children}</div></main>
      <CommandMenu open={cmd} setOpen={setCmd} />

      <nav className="mb-tabs" aria-label="App">
        {tabs.map((it) => (
          <Link key={it.href} href={it.href} aria-current={isActive(it.href) ? "page" : undefined}>
            <span className="mb-ico"><Ico d={it.icon} s={20} />{it.badge === "inbox" && waiting > 0 && <i />}</span>{it.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
