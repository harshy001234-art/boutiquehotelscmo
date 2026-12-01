"use client";
import { forwardRef, useEffect, useRef, useState } from "react";

/**
 * One button for the whole studio. Every button gets default, hover, focus, pressed and disabled from CSS (.btn).
 * The extra states are opt-in, so each button only carries what it needs:
 *  - async onClick → loading (spinner, same width, extra clicks ignored) → success ("Sent ✓") or error (message beside it)
 *  - progress (0–100) → the button fills and reads "Uploading · 64%"
 *  - cooldown (seconds) → after a success, "Resend in 0:29"
 *  - confirm → risky: the first tap arms it ("Tap again to delete"), it disarms after 4 s
 *  - hold (ms) → riskiest: press and hold while a fill grows; letting go cancels
 *  - disabledReason → shown next to a disabled button: why, and what to do
 */
type Variant = "primary" | "outline" | "meadow" | "danger" | "quiet";
export type ButtonProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  variant?: Variant; size?: "md" | "sm"; block?: boolean;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => unknown;
  loadingLabel?: string; successLabel?: string; errorText?: (e: unknown) => string;
  progress?: number | null; progressLabel?: string;
  cooldown?: number; cooldownLabel?: (s: string) => string;
  confirm?: string; hold?: number; holdLabel?: string;
  disabledReason?: React.ReactNode; icon?: React.ReactNode;
};

const Spinner = () => <span className="b-spin" aria-hidden />;
const Check = () => <svg className="b-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(props, fwd) {
  const { variant = "primary", size = "md", block, onClick, loadingLabel, successLabel, errorText, progress, progressLabel, cooldown, cooldownLabel,
    confirm, hold, holdLabel, disabledReason, icon, className, children, disabled, style, type, ...rest } = props;
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [err, setErr] = useState("");
  const [armed, setArmed] = useState(false);
  const [left, setLeft] = useState(0);
  const [holding, setHolding] = useState(false);
  const me = useRef<HTMLButtonElement | null>(null);
  const timers = useRef<number[]>([]);
  const holdTimer = useRef<number | null>(null);
  const setRef = (el: HTMLButtonElement | null) => { me.current = el; if (typeof fwd === "function") fwd(el); else if (fwd) fwd.current = el; };
  useEffect(() => () => { timers.current.forEach(clearTimeout); if (holdTimer.current) clearTimeout(holdTimer.current); }, []);

  useEffect(() => {
    if (!left) return;
    const t = window.setTimeout(() => setLeft((x) => Math.max(0, x - 1)), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const busy = state === "loading" || progress != null;
  const off = !!disabled || busy || left > 0;

  const run = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (off || !onClick) return;
    setErr("");
    let r: unknown;
    try { r = onClick(e); } catch (x) { setState("error"); setErr(errorText ? errorText(x) : (x as Error).message || "Something went wrong. Please try again."); return; }
    if (!(r instanceof Promise)) return;
    setState("loading");
    try {
      const v = await r;
      if (v === false) { setState("idle"); return; }
      setState(successLabel ? "success" : "idle");
      if (successLabel) timers.current.push(window.setTimeout(() => setState("idle"), 2200));
      if (cooldown) setLeft(cooldown);
    } catch (x) {
      setState("error");
      setErr(errorText ? errorText(x) : (x as Error).message || "Something went wrong. Please try again.");
    }
  };
  const click = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (hold) return; // hold buttons act on pointer events only
    if (confirm && !armed) { setArmed(true); timers.current.push(window.setTimeout(() => setArmed(false), 4000)); return; }
    setArmed(false); run(e);
  };
  const startHold = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!hold || off) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setHolding(true);
    holdTimer.current = window.setTimeout(() => { setHolding(false); run(e as unknown as React.MouseEvent<HTMLButtonElement>); }, hold);
  };
  const endHold = () => { if (holdTimer.current) clearTimeout(holdTimer.current); holdTimer.current = null; setHolding(false); };
  const keyHold = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!hold || off || (e.key !== " " && e.key !== "Enter") || e.repeat) return;
    e.preventDefault(); setHolding(true);
    holdTimer.current = window.setTimeout(() => { setHolding(false); run(e as unknown as React.MouseEvent<HTMLButtonElement>); }, hold);
  };

  const label = progress != null ? `${progressLabel || "Working"} · ${Math.round(progress)}%`
    : state === "loading" ? (loadingLabel || children)
    : state === "success" ? successLabel
    : left > 0 ? (cooldownLabel ? cooldownLabel(mmss(left)) : `Again in ${mmss(left)}`)
    : armed ? confirm
    : holding ? (holdLabel || "Keep holding…")
    : hold ? (holdLabel ? children : children) : children;

  const extra = !!(loadingLabel || successLabel || confirm || hold || cooldown || progressLabel || onClick);
  const sizes = [children, loadingLabel, successLabel, confirm, holdLabel, cooldown ? (cooldownLabel ? cooldownLabel("0:00") : "Again in 0:00") : null, progressLabel ? `${progressLabel} · 100%` : null].filter((x) => x != null && x !== "");
  const cls = ["btn", variant === "outline" ? "btn-o" : variant === "meadow" ? "btn-meadow" : variant === "danger" ? "btn-danger" : variant === "quiet" ? "btn-quiet" : "", size === "sm" ? "btn-sm" : "", block ? "btn-block" : "",
    state === "loading" ? "is-loading" : "", state === "success" ? "is-success" : "", state === "error" ? "is-error" : "", armed ? "is-armed" : "", holding ? "is-holding" : "", hold ? "is-hold" : "", progress != null ? "is-progress" : "", className || ""].filter(Boolean).join(" ");

  const btn = (
    <button ref={setRef} type={type || "button"} className={cls} disabled={!!disabled || left > 0} aria-disabled={busy || undefined} aria-busy={busy || undefined}
      onClick={click} onPointerDown={startHold} onPointerUp={endHold} onPointerLeave={endHold} onPointerCancel={endHold} onKeyDown={keyHold} onKeyUp={endHold}
      style={{ ...(hold ? { ["--hold" as string]: `${hold}ms` } : {}), ...(progress != null ? { ["--p" as string]: `${Math.max(0, Math.min(100, progress))}%` } : {}), ...style }} {...rest}>
      {(hold || progress != null) && <span className="b-fill" aria-hidden />}
      {/* Every label this button can show, invisible and stacked: the button is as wide as the longest, so nothing jumps. */}
      <span className="b-sizer" aria-hidden>{sizes.map((t, i) => <span key={i} className="b-in">{extra || icon ? <span className="b-ico-slot" /> : null}{t}</span>)}</span>
      <span className="b-in b-now">
        {state === "loading" ? <Spinner /> : state === "success" ? <Check /> : armed ? <span aria-hidden className="b-warn">⚠</span> : icon}
        <span className="b-label">{label}</span>
      </span>
    </button>
  );
  const note = state === "error" && err ? <span className="b-msg is-err" role="alert"><span aria-hidden>✕</span> {err}</span>
    : disabled && disabledReason ? <span className="b-msg">{disabledReason}</span>
    : armed ? <span className="b-msg is-warn" role="status">This can&apos;t be undone.</span>
    : hold && !holding ? null : null;
  // Buttons that can show a note keep one wrapper the whole time: swapping it in would remount the button and drop keyboard focus.
  const mayNote = !!(confirm || errorText || disabledReason);
  return note || mayNote ? <span className={block ? "b-wrap b-block" : "b-wrap"}>{btn}{note}</span> : btn;
});

/** Two-state toggle: both labels are laid out on top of each other, so the width never changes. */
export function Toggle({ on, onChange, labelOn, labelOff, size = "sm", className }: { on: boolean; onChange: (v: boolean) => void; labelOn: string; labelOff: string; size?: "sm" | "md"; className?: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={() => onChange(!on)} className={`btn ${on ? "" : "btn-o"} ${size === "sm" ? "btn-sm" : ""} b-toggle ${className || ""}`}>
      <span className="b-stack" aria-hidden><span>{on ? "✓ " : "+ "}{labelOn}</span><span>{"+ "}{labelOff}</span></span>
      <span className="b-cur">{on ? <>✓ {labelOn}</> : <>+ {labelOff}</>}</span>
    </button>
  );
}

/** A chevron that flips with aria-expanded on its button. */
export const Chevron = () => <svg className="b-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 9l6 6 6-6" /></svg>;
