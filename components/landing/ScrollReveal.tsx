"use client";
import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { observeReveals } from "@/lib/reveal";

gsap.registerPlugin(ScrollTrigger);

export function ScrollReveal() {
  useEffect(() => {
    const media = gsap.matchMedia();
    const context = gsap.context(() => {
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const card = document.querySelector('.landing-shell [data-snap-card="2"]');
        const remaining = [...document.querySelectorAll<HTMLElement>(".landing-shell main > section")]
          .filter((section) => card && card.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING);
        const footer = document.querySelector<HTMLElement>(".landing-shell .site-footer");
        if (footer) remaining.push(footer);

        function reveal(items: Element[], heading = false) {
          const targets = items.filter((item) => item.getBoundingClientRect().top > window.innerHeight);
          if (!targets.length) return;
          const from = heading ? { yPercent: 100, clipPath: "inset(0% 0% 100% 0%)" } : { y: 28, opacity: 0 };
          const to = heading ? { yPercent: 0, clipPath: "inset(0% 0% 0% 0%)" } : { y: 0, opacity: 1, stagger: .08 };
          gsap.fromTo(targets, from, {
            ...to,
            duration: .64,
            ease: "power3.out",
            clearProps: "transform,opacity,clipPath",
            scrollTrigger: { trigger: targets[0], start: "top 96%", once: true },
          });
        }

        for (const section of remaining) {
          for (const heading of section.querySelectorAll("h2, [data-footer-heading]")) reveal([heading], true);
          for (const group of section.querySelectorAll(".pricing-grid, [data-footer-columns]")) reveal([...group.children]);
          for (const item of section.querySelectorAll("#faq details, [data-footer-cta] > :last-child, .fx-copy > :last-child")) reveal([item]);
        }

        return observeReveals([...document.querySelectorAll<HTMLElement>("[data-rv]")]);
      });
    });
    return () => {
      media.revert();
      context.revert();
    };
  }, []);
  return null;
}
