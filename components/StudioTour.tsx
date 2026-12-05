"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./StudioTour.module.css";

const steps = [
  {
    label: "Dashboard", href: "/dashboard",
    title: "Start with today’s overview",
    copy: "See booking clicks, enquiries waiting for a reply and what’s coming up for your hotel.",
  },
  {
    label: "Hotel page", href: "/hotel-page",
    title: "Set up the page guests will see",
    copy: "Review your photos, property details and direct booking link before you publish.",
    mobile: "On mobile, open Account menu, then Hotel page.",
  },
  {
    label: "Inbox", href: "/inbox",
    title: "Reply to new enquiries",
    copy: "Connect your reservations email here. Review and edit drafted replies before sending them to guests.",
  },
  {
    label: "Events", href: "/events",
    title: "Plan for busy dates nearby",
    copy: "Search concerts, games and other nearby events. Open the calendar to see which dates may bring more guests.",
  },
  {
    label: "Emails", href: "/campaigns",
    title: "Bring past guests back",
    copy: "Start with New email, choose who should receive it, then save a draft or schedule it once it’s ready.",
  },
] as const;

type Outcome = "completed" | "skipped";
type Position = { left: number; top: number };
const mobileViewport = "(max-width: 999px)";

export function StudioTour({ onDismiss }: { onDismiss: (outcome: Outcome) => void }) {
  const [index, setIndex] = useState(0);
  const [position, setPosition] = useState<Position | null>(null);
  const panel = useRef<HTMLElement>(null);
  const highlighted = useRef<HTMLElement | null>(null);
  const step = steps[index];
  const next = steps[index + 1];

  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
  }, []);

  function dismiss(outcome: Outcome) {
    if (panel.current?.contains(document.activeElement) && highlighted.current?.getClientRects().length) {
      highlighted.current.focus({ preventScroll: true });
    }
    onDismiss(outcome);
  }

  useLayoutEffect(() => {
    const card = panel.current;
    const sidebar = document.querySelector<HTMLElement>(".shell .sb");
    const scroller = sidebar?.querySelector<HTMLElement>(".sb-in");
    if (!card || !sidebar || !scroller) return;

    const mobile = window.matchMedia(mobileViewport);
    const selector = `[data-tour-nav="${step.href}"]`;
    let frame = 0;

    function update() {
      frame = 0;
      if (!card || !sidebar || !scroller) return;
      const target = mobile.matches
        ? document.querySelector<HTMLElement>(`.mb-top ${selector}, .mb-tabs ${selector}`)
        : sidebar.querySelector<HTMLElement>(selector);

      if (highlighted.current !== target) {
        highlighted.current?.removeAttribute("data-tour-highlight");
        highlighted.current = target;
        target?.setAttribute("data-tour-highlight", "");
        if (target && !mobile.matches) {
          const bounds = target.getBoundingClientRect();
          const visible = scroller.getBoundingClientRect();
          if (bounds.top < visible.top + 12 || bounds.bottom > visible.bottom - 12) {
            scroller.scrollTop += bounds.top + bounds.height / 2 - (visible.top + visible.height / 2);
          }
        }
      }

      if (!target || mobile.matches) {
        setPosition(null);
        return;
      }

      const rect = target.getBoundingClientRect();
      const inset = 14;
      const left = Math.round(sidebar.getBoundingClientRect().right + inset);
      const top = Math.max(inset, Math.min(Math.round(rect.top - 12), window.innerHeight - card.offsetHeight - inset));
      setPosition((previous) => previous?.left === left && previous.top === top ? previous : { left, top });
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    const resize = new ResizeObserver(schedule);
    resize.observe(sidebar);
    resize.observe(card);
    mobile.addEventListener("change", schedule);
    scroller.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mobile.removeEventListener("change", schedule);
      scroller.removeEventListener("scroll", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      highlighted.current?.removeAttribute("data-tour-highlight");
      highlighted.current = null;
    };
  }, [step.href]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <section
      ref={panel}
      tabIndex={-1}
      aria-label="Studio walkthrough"
      className={styles.card}
      data-anchored={position ? "" : undefined}
      style={position ? { transform: `translate3d(${position.left}px, ${position.top}px, 0)` } : undefined}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        dismiss("skipped");
      }}
    >
      <header className={styles.header}>
        <span>Studio tour</span>
        <button type="button" className={styles.skip} onClick={() => dismiss("skipped")}>Skip tour</button>
      </header>
      <div className={styles.body} aria-live="polite">
        <div className={styles.stepLine}><strong>{step.label}</strong><span>{index + 1} of {steps.length}</span></div>
        <div className={styles.progress} aria-hidden>{steps.map(({ label }, i) => <span key={label} data-reached={i <= index} />)}</div>
        <div key={step.href} className={styles.message}>
          <h2>{step.title}</h2>
          <p>{step.copy}</p>
          {"mobile" in step && <p className={styles.mobileHint}>{step.mobile}</p>}
        </div>
      </div>
      <footer className={styles.footer}>
        <button type="button" className={styles.back} disabled={index === 0} onClick={() => setIndex(index - 1)}>Back</button>
        <button type="button" className="btn btn-sm" aria-label={next ? `Next: ${next.label}` : "Finish tour"}
          onClick={() => next ? setIndex(index + 1) : dismiss("completed")}>
          {next ? "Next" : "Finish tour"}
        </button>
      </footer>
    </section>, document.body,
  );
}