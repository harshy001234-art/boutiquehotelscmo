"use client";
import Link from "next/link";
import type { Demand } from "@/lib/useDemand";

type Step = { id: string; done: boolean; title: string; short: string; why: string; meta: string; href: string; cta: string; external?: boolean };

/** Four steps from sign-up to a working studio: a stepper, then one panel for the next step only. */
export function GettingStarted({ d, inbox, emailed, skipped, onSkip, onHide }: {
  d: Demand | null; inbox: boolean; emailed: boolean; skipped: string[]; onSkip: (id: string) => void; onHide: () => void;
}) {
  if (!d) return null;
  const steps: Step[] = [
    { id: "page", done: d.published, short: "Publish hotel page", title: d.building ? "Building your hotel page…" : "Publish your hotel page",
      why: d.problems?.length && !d.building ? d.problems[0] : "Travellers find you through it and the event pages near you.", meta: "Built from your website", href: "/hotel-page", cta: "Finish my page" },
    { id: "booking", done: d.bookingUrl, short: "Add booking link", title: "Add your booking link",
      why: "So every traveller we send can book with you directly, with no OTA commission.", meta: "About 30 seconds", href: "/hotel-page#booking", cta: "Add booking link" },
    { id: "inbox", done: inbox, short: "Connect inbox", title: "Connect your inbox",
      why: "See guest enquiries that never got a reply, and what each could be worth at your rate.", meta: "About 1 minute · Gmail or Outlook", href: "/inbox", cta: "Connect inbox" },
    { id: "email", done: emailed, short: "Email past guests", title: "Email your past guests",
      why: "Bring past guests back with a short, well-designed email in your hotel's voice.", meta: "Ready in minutes", href: "/campaigns/new", cta: "Write my first email" },
  ];
  const n = steps.filter((s) => s.done).length;
  if (n === steps.length) return null;
  const open = steps.filter((s) => !s.done);
  // Next = first open step not skipped; when every open step was skipped, the one skipped longest ago.
  const next = open.find((s) => !skipped.includes(s.id)) || [...open].sort((a, b) => skipped.indexOf(a.id) - skipped.indexOf(b.id))[0];
  const idx = steps.indexOf(next);

  return (
    <section className="card gs2" aria-label="Getting started">
      <div className="gs2-head">
        <div>
          <span className="label">Getting started · {n} of {steps.length}</span>
          <h2 className="gs2-title">{n === 0 ? "Set up your studio" : n === steps.length - 1 ? "One step left" : "Nicely done. Keep going"}</h2>
        </div>
        <button type="button" className="auth-link" style={{ fontSize: 13 }} onClick={onHide}>Hide</button>
      </div>

      <ol className="gs2-steps" aria-label="Steps">
        {steps.map((s, i) => (
          <li key={s.id} className={s.done ? "is-done" : s === next ? "is-next" : ""}>
            <span className="gs2-dot" aria-hidden>{s.done ? "✓" : i + 1}</span>
            <span className="gs2-label">{s.short}</span>
          </li>
        ))}
      </ol>

      <div className="gs2-bar" aria-hidden>{steps.map((s) => <span key={s.id} className={s.done ? "is-done" : s === next ? "is-next" : ""} />)}</div>

      <div className="gs2-panel">
        <div className="gs2-copy">
          <span className="gs2-kicker">Step {idx + 1} of {steps.length} · Next</span>
          <b className="gs2-step">{next.title}</b>
          <span className="gs2-why">{next.why}</span>
          <span className="gs2-meta">{next.meta}</span>
        </div>
        <div className="gs2-cta">
          <Link href={next.href} className="btn">{next.cta} →</Link>
          {open.length > 1 && <button type="button" className="gs2-skip" onClick={() => onSkip(next.id)}>Skip for now</button>}
        </div>
      </div>
    </section>
  );
}
