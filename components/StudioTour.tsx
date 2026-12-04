"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/Logo";
import styles from "./StudioTour.module.css";

const steps = [
  {
    label: "Hotel page",
    title: "See what travellers see",
    copy: "Review your photos, property details and direct booking link. Open the public preview to see how guests will find and book your hotel.",
    href: "/hotel-page",
    icon: "M4 4h16v16H4zM4 9h16M9 9v11",
    rows: [["Property photos", "Review the gallery"], ["Booking link", "Check where guests go to book"]],
  },
  {
    label: "Inbox",
    title: "Stay on top of guest enquiries",
    copy: "Connect your reservations inbox to find unanswered enquiries. You can review and edit drafted replies before sending them to guests.",
    href: "/inbox",
    icon: "M3 13l3-8h12l3 8v6H3zM3 13h5l1 2h6l1-2h5",
    rows: [["Reservations inbox", "Connect your email"], ["Drafted replies", "Review before sending"]],
  },
  {
    label: "Events",
    title: "Plan around nearby events",
    copy: "Use the event calendar to see what’s coming up near your hotel. Open an event to check the date, venue and nearby stays.",
    href: "/events",
    icon: "M4 6h16v15H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17.5h2",
    rows: [["Upcoming events", "Browse dates and venues"], ["Event pages", "See nearby stays"]],
  },
  {
    label: "Emails",
    title: "Give past guests a reason to return",
    copy: "Import your guest list, then draft an email for an occasion or offer. Choose who receives it and when it goes out.",
    href: "/campaigns",
    icon: "M4 6h16v12H4zM4 7l8 6 8-6",
    rows: [["Guest list", "Import from a CSV"], ["Email draft", "Choose an audience and send date"]],
  },
] as const;

type Outcome = "completed" | "skipped";

export function StudioTour({ onDismiss }: { onDismiss: (outcome: Outcome) => void }) {
  const panel = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const last = index === steps.length - 1;

  useEffect(() => {
    const dialog = panel.current;
    if (!dialog) return;
    dialog.showModal();
    title.current?.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={panel}
      className={styles.dialog}
      data-studio-tour
      aria-labelledby="studio-tour-title"
      onCancel={(event) => { event.preventDefault(); onDismiss("skipped"); }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <header className={styles.header}>
        <div className={styles.brand}><LogoMark size={29} /><span>Studio walkthrough</span></div>
        <button type="button" className={styles.skip} onClick={() => onDismiss("skipped")}>Skip tour</button>
      </header>

      <div className={styles.inner}>
        <h2 id="studio-tour-title" ref={title} tabIndex={-1}>Get to know your studio</h2>
        <nav aria-label="Walkthrough steps">
          <ol className={styles.steps}>
            {steps.map(({ label }, i) => (
              <li key={label}>
                <button type="button" onClick={() => setIndex(i)} aria-current={i === index ? "step" : undefined}>{label}</button>
              </li>
            ))}
          </ol>
        </nav>

        <div className={styles.content}>
          <div aria-live="polite" className={styles.copy}>
            <p className={styles.progress}>Step {index + 1} of {steps.length}</p>
            <h3>{step.title}</h3>
            <p>{step.copy}</p>
            <Link href={step.href} className={styles.sectionLink} onClick={() => onDismiss(last ? "completed" : "skipped")}>
              Open {step.label.toLowerCase()} <span aria-hidden>↗</span>
            </Link>
          </div>
          <div className={styles.preview} key={step.label} aria-label={`${step.label} preview`}>
            <div className={styles.previewHead}>
              <span className={styles.icon}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={step.icon} /></svg>
              </span>
              <strong>{step.label}</strong><small>Preview</small>
            </div>
            {step.rows.map(([label, detail]) => (
              <div className={styles.previewRow} key={label}><b>{label}</b><span>{detail}</span></div>
            ))}
          </div>
        </div>
      </div>

      <footer className={styles.footer}>
        <span>You can reopen the tour from your account menu.</span>
        <div className={styles.actions}>
          <button type="button" disabled={index === 0} className="btn btn-o btn-sm" onClick={() => setIndex(index - 1)}>Back</button>
          <button type="button" className="btn btn-sm" onClick={() => last ? onDismiss("completed") : setIndex(index + 1)}>
            {last ? "Finish tour" : "Next"} <span aria-hidden>→</span>
          </button>
        </div>
      </footer>
    </dialog>
  );
}
