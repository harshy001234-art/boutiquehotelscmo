"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { LogoMark } from "@/components/Logo";
import styles from "./StudioTour.module.css";

const steps = [
  {
    label: "Dashboard", href: "/dashboard", target: "booking-clicks",
    title: "See who clicked through to book",
    copy: "Booking clicks counts visits sent to your booking engine. Check this card to see interest from your hotel page and nearby events.",
  },
  {
    label: "Quick actions", href: "/dashboard", target: "quick-actions",
    title: "Start from the top of the dashboard",
    copy: "Open the envelope for enquiries, use Import guests to add a list, or start a draft with New email.",
  },
  {
    label: "Hotel page", href: "/hotel-page", target: "hotel-details",
    title: "Check what travellers see first",
    copy: "Start with Basics to review your property details and booking link. Add photos further down, then use View page when your listing is live.",
  },
  {
    label: "Inbox", href: "/inbox", target: "inbox-controls",
    title: "Find enquiries that need a reply",
    copy: "Connect the email address that receives reservations. Once connected, the Inbox shows guest enquiries and drafts you can review before sending.",
  },
  {
    label: "Events", href: "/events", target: "event-filters",
    title: "Find the dates worth planning for",
    copy: "Search for an event or venue, then switch to the calendar to see how dates line up. Use Write email on an event to start an offer around it.",
  },
  {
    label: "Emails", href: "/campaigns", target: "new-email",
    title: "Build an email for your guests",
    copy: "New email starts a draft. Choose an audience, preview the message, then decide when to send it. Drafts stay here until you’re ready.",
  },
] as const;

type Outcome = "completed" | "skipped";
type Box = { left: number; top: number; width: number; height: number };
type Placement = { target: Box | null; card: { left: number; top: number } | null };

function place(target: HTMLElement | null, panel: HTMLElement): Placement {
  const margin = 14;
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const rect = target?.getBoundingClientRect();
  if (!rect || !rect.width || !rect.height || rect.bottom <= 0 || rect.top >= height || rect.right <= 0 || rect.left >= width) {
    return { target: null, card: null };
  }

  const left = Math.max(4, Math.floor(rect.left - 5));
  const top = Math.max(4, Math.floor(rect.top - 5));
  const right = Math.min(width - 4, Math.ceil(rect.right + 5));
  const bottom = Math.min(height - 4, Math.ceil(rect.bottom + 5));
  const box = { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  const { offsetWidth: cardWidth, offsetHeight: cardHeight } = panel;
  const x = Math.max(margin, Math.min(left, width - cardWidth - margin));
  const y = Math.max(margin, Math.min(top, height - cardHeight - margin));
  // Try the open space next to the target first on desktop, then above or below.
  const card =
    width >= 780 && right + margin + cardWidth <= width - margin ? { left: right + margin, top: y } :
    width >= 780 && left - margin - cardWidth >= margin ? { left: left - margin - cardWidth, top: y } :
    bottom + margin + cardHeight <= height - margin ? { left: x, top: bottom + margin } :
    top - margin - cardHeight >= margin ? { left: x, top: top - margin - cardHeight } :
    null;
  return { target: box, card };
}

export function StudioTour({ path, onDismiss }: { path: string; onDismiss: (outcome: Outcome) => void }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [placement, setPlacement] = useState<Placement>({ target: null, card: null });
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[index];
  const next = steps[index + 1];

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("dialog:modal") &&
          (panel.current?.contains(document.activeElement) || document.activeElement === document.body)) {
        onDismiss("skipped");
      }
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [onDismiss]);

  useLayoutEffect(() => {
    const card = panel.current;
    if (!card) return;
    let frame = 0;
    let target: HTMLElement | null = null;
    let revealed = false;
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const resize = new ResizeObserver(queue);
    const update = () => {
      frame = 0;
      const current = path === step.href
        ? document.querySelector<HTMLElement>(`[data-tour-target="${step.target}"]`)
          ?? Array.from(document.querySelectorAll<HTMLElement>(".sb-nav a[aria-current='page'], .mb-tabs a[aria-current='page']"))
            .find((link) => link.getClientRects().length) ?? null
        : null;
      if (current !== target) {
        if (target) resize.unobserve(target);
        target = current;
        revealed = false;
        if (target) resize.observe(target);
      }
      if (target && !revealed) {
        revealed = true;
        const bounds = target.getBoundingClientRect();
        if (bounds.top < 64 || bounds.bottom > window.innerHeight - 120) {
          target.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
        }
      }
      const positioned = place(target, card);
      setPlacement((previous) => {
        const a = previous.target, b = positioned.target;
        if (a?.left === b?.left && a?.top === b?.top && a?.width === b?.width && a?.height === b?.height &&
            previous.card?.left === positioned.card?.left && previous.card?.top === positioned.card?.top) return previous;
        return positioned;
      });
    };
    resize.observe(card);
    const observer = new MutationObserver(queue);
    const main = document.querySelector(".shell-main");
    if (main) observer.observe(main, { childList: true, subtree: true });
    window.addEventListener("scroll", queue, { capture: true, passive: true });
    window.addEventListener("resize", queue);
    queue();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener("scroll", queue, true);
      window.removeEventListener("resize", queue);
    };
  }, [path, step]);

  function goTo(destination: number) {
    setIndex(destination);
    const href = steps[destination].href;
    if (path !== href) router.push(href);
  }

  if (typeof document === "undefined") return null;
  return createPortal(
    <>
      {placement.target && <span aria-hidden className={styles.spotlight} style={placement.target} />}
      <section ref={panel} className={styles.card} data-anchored={placement.card ? "" : undefined} style={placement.card ?? undefined} aria-label="Studio walkthrough">
        <header className={styles.header}>
          <span><LogoMark size={23} dark />Studio tour</span>
          <button type="button" className={styles.skip} onClick={() => onDismiss("skipped")}>Skip tour</button>
        </header>
        <div className={styles.body}>
          <div className={styles.stepLine}><span>{step.label}</span><span>{index + 1} / {steps.length}</span></div>
          <div className={styles.progress} aria-hidden>{steps.map(({ label }, i) => <span key={label} data-reached={i <= index} />)}</div>
          <h2 ref={heading} tabIndex={-1}>{step.title}</h2>
          <p>{step.copy}</p>
          {path !== step.href && <button className={styles.show} type="button" onClick={() => router.push(step.href)}>Show {step.label.toLowerCase()}</button>}
        </div>
        <footer className={styles.footer}>
          <button type="button" className={styles.back} disabled={index === 0} onClick={() => goTo(index - 1)}>Back</button>
          <button type="button" className="btn btn-sm" aria-label={next ? `Next: ${next.label}` : "Finish tour"}
            onClick={() => next ? goTo(index + 1) : onDismiss("completed")}>
            {next ? "Next" : "Finish tour"} <span aria-hidden>{next ? "→" : "✓"}</span>
          </button>
        </footer>
      </section>
    </>, document.body,
  );
}
