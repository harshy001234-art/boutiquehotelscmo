"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { Observer } from "gsap/Observer";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useReducedMotion } from "@/lib/useInView";

/**
 * Keeps the two real landing sections immediately after the showcase feeling
 * like one deliberate sequence. It never changes their markup or business copy.
 */
export function SnapSequence() {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const query = window.matchMedia("(min-width: 801px) and (min-height: 600px)");
    if (!query.matches) return;
    const cards = Array.from(document.querySelectorAll<HTMLElement>("[data-snap-card]"));
    if (cards.length < 2) return;

    gsap.registerPlugin(Observer, ScrollToPlugin, ScrollTrigger);
    let stop = () => {};
    const context = gsap.context(() => {
      let active = -1;
      let locked = false;
      let unlockTimer: ReturnType<typeof setTimeout> | undefined;
      const offset = 18;
      const yFor = (index: number) => Math.max(0, cards[index].getBoundingClientRect().top + window.scrollY - offset);
      const resume = () => window.dispatchEvent(new Event("platform-scroll-resume"));
      const lock = (y: number) => window.dispatchEvent(new CustomEvent("platform-scroll-lock", { detail: { y } }));

      const observer = Observer.create({
        type: "wheel,touch",
        preventDefault: true,
        allowClicks: true,
        tolerance: 15,
        onChangeY: (self) => {
          if (active < 0 || locked) return;
          const direction = Math.sign(self.deltaY);
          if (!direction) return;
          const next = active + direction;
          if (next < 0 || next >= cards.length) {
            observer.disable();
            active = -1;
            resume();
            return;
          }
          locked = true;
          clearTimeout(unlockTimer);
          const target = yFor(next);
          lock(target);
          gsap.to(window, {
            scrollTo: { y: target, autoKill: false },
            duration: 0.85,
            ease: "power3.inOut",
            overwrite: true,
            onComplete: () => {
              active = next;
              unlockTimer = setTimeout(() => { locked = false; resume(); }, 120);
            },
          });
        },
      });
      observer.disable();

      cards.forEach((card, index) => {
        ScrollTrigger.create({
          trigger: card,
          start: "top center",
          end: "bottom center",
          invalidateOnRefresh: true,
          onEnter: () => { active = index; observer.enable(); },
          onEnterBack: () => { active = index; observer.enable(); },
          onLeave: () => { if (active === index && !locked) observer.disable(); },
          onLeaveBack: () => { if (active === index && !locked) observer.disable(); },
        });
      });

      const requestSnap = (event: Event) => {
        const index = Math.max(0, Math.min(cards.length - 1, (event as CustomEvent<{ index?: number }>).detail?.index ?? 0));
        const target = yFor(index);
        locked = true;
        clearTimeout(unlockTimer);
        active = index;
        lock(target);
        observer.enable();
        gsap.to(window, { scrollTo: { y: target, autoKill: false }, duration: 0.85, ease: "power3.inOut", overwrite: true, onComplete: () => {
          unlockTimer = setTimeout(() => { locked = false; resume(); }, 120);
        } });
      };
      window.addEventListener("platform-snap-request", requestSnap);

      stop = () => {
        clearTimeout(unlockTimer);
        window.removeEventListener("platform-snap-request", requestSnap);
        observer.kill();
        resume();
      };
    });

    return () => { stop(); context.revert(); };
  }, [reduced]);

  return null;
}
