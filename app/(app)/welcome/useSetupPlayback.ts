"use client";

import { useEffect, useState } from "react";
import { setupMilestones, type SetupStatus } from "@/lib/setupStatus";

const stepTime = [1250, 1550, 1350, 1050, 1550];
const checkTime = 460;
export const SETUP_STEP_COUNT = stepTime.length;

export function firstSetupStep(status: SetupStatus) {
  if (status.phase === "building") return status.stage.filter(Boolean).length;
  if ((status.phase === "review" || status.phase === "live") && (status.events.state === "idle" || status.events.state === "searching")) return 4;
  return null;
}

type Playback = { step: number; checked: boolean; started: number; finished?: boolean };

/** Server milestones unlock each tick. The clock controls how long the UI holds that state. */
export function useSetupPlayback(status: SetupStatus | undefined) {
  const [playback, setPlayback] = useState<Playback>();
  const first = status ? firstSetupStep(status) : null;
  const restarting = !!playback?.finished && first === 4;
  const step = restarting ? first : playback?.step ?? first;
  const checked = !restarting && !!playback?.checked;
  const finished = !restarting && !!playback?.finished;
  const milestones = status ? setupMilestones(status) : [];
  const canTick = step !== null && !!milestones[step];
  const isTerminal = status?.phase === "review" || status?.phase === "live";
  const interrupted = isTerminal && step !== null && step < 4 && !canTick;
  const skippingEvent = step === 4 && status?.events.state === "needs-location";

  useEffect(() => {
    if (finished || step === null) return;
    if (interrupted || skippingEvent) {
      setPlayback({ step, checked: false, started: 0, finished: true });
      return;
    }
    if (!playback || restarting) {
      setPlayback({ step, checked: false, started: performance.now() });
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (step >= SETUP_STEP_COUNT) {
      const timer = setTimeout(() => setPlayback({ ...playback, finished: true }), reduced ? 0 : 950);
      return () => clearTimeout(timer);
    }
    if (!checked && !canTick) return;
    const delay = checked ? checkTime : Math.max(0, stepTime[step] - (performance.now() - playback.started));
    const timer = setTimeout(() => {
      setPlayback(checked ? { step: step + 1, checked: false, started: performance.now() } : { ...playback, checked: true });
    }, reduced ? 0 : delay);
    return () => clearTimeout(timer);
  }, [playback, step, checked, finished, canTick, interrupted, skippingEvent, restarting]);

  return { step, checked, visible: step !== null && !finished && !interrupted && !skippingEvent };
}
