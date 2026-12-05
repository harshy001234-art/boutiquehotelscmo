"use client";

import Link from "next/link";
import { useState } from "react";
import styles from "./StudioSetup.module.css";

export type SetupTask = {
  title: string; detail: string; action: string; href: string;
  done: boolean | undefined; optional?: boolean;
};

const check = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 4 4L19 6" /></svg>;

export function StudioSetup({ tasks, hidden, onHidden }: {
  tasks: SetupTask[]; hidden: boolean; onHidden: (hidden: boolean) => void;
}) {
  const [showTasks, setShowTasks] = useState(false);
  const completed = tasks.filter(({ done }) => done).length;
  const essentials = tasks.filter(({ optional }) => !optional);
  const essentialsReady = essentials.every(({ done }) => done);
  const next = essentials.find(({ done }) => done === false)
    ?? (essentialsReady ? tasks.find(({ done }) => done === false) : undefined)
    ?? essentials.find(({ done }) => done === undefined)
    ?? tasks.find(({ done }) => done === undefined);
  const finished = completed === tasks.length;

  return (
    <section id="studio-setup" className={`${styles.card}${hidden || finished ? ` ${styles.compact}` : ""}`} aria-labelledby="studio-setup-title">
      <header className={styles.header}>
        <div>
          <h2 id="studio-setup-title">{finished ? "Studio setup complete" : "Get your hotel ready for direct bookings"}</h2>
          <span className={styles.count} aria-live="polite">{completed} of {tasks.length} tasks complete</span>
        </div>
        {hidden
          ? <button type="button" className={styles.textButton} onClick={() => onHidden(false)}>Show checklist</button>
          : <button type="button" className={styles.textButton} onClick={() => onHidden(true)}>Hide checklist</button>}
      </header>
      {!hidden && (
        <>
          <progress className={styles.progress} value={completed} max={tasks.length} aria-label="Studio setup progress" />
          {next && <div className={styles.next}>
            <div>
              <span className={styles.kicker}>{next.optional ? "Optional next step" : "Recommended next step"}</span>
              <h3>{next.title}</h3>
              <p>{next.detail}</p>
            </div>
            <Link href={next.href} className="btn btn-sm">{next.action} <span aria-hidden>→</span></Link>
          </div>}
          <button type="button" className={styles.textButton} aria-expanded={showTasks} aria-controls="studio-setup-tasks"
            onClick={() => setShowTasks((open) => !open)}>{showTasks ? "Hide tasks" : "View all tasks"}</button>
          <ol hidden={!showTasks} id="studio-setup-tasks" className={styles.tasks}>
            {tasks.map((task) => (
              <li key={task.title}>
                <span className={styles.status} data-done={task.done === true} aria-label={task.done ? "Complete" : undefined}>{task.done ? check : <span aria-hidden>○</span>}</span>
                <div><strong>{task.title}</strong><p>{task.done ? "Complete" : task.optional ? "Optional" : "Required for direct bookings"}</p></div>
                {!task.done && <Link href={task.href}>{task.action}</Link>}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
