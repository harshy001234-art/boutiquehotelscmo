"use client";

import { useEffect, useRef } from "react";
import { languagePath, languages, type LocalizedPath, type SiteLanguage } from "@/lib/locales";

export function LanguageLinks({ path, current = "en", label = "Language", page = 1, footer = false, currentHref }: {
  path: LocalizedPath; current?: SiteLanguage; label?: string; page?: number; footer?: boolean; currentHref?: string;
}) {
  const disclosure = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      const menu = disclosure.current;
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  const links = (Object.keys(languages) as SiteLanguage[]).map((language) => (
    <a key={language} lang={language} hrefLang={language} aria-current={language === current ? "page" : undefined}
      href={(language === current && currentHref) || languagePath(language, path) + (page > 1 ? `?page=${page}` : "")}>{languages[language]}</a>
  ));

  return (
    <details className={`language-menu${footer ? " language-menu-footer" : ""}`} ref={disclosure}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.preventDefault();
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }}>
      <summary aria-label={`${label} · ${languages[current]}`}>
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" />
        </svg>
        <span aria-hidden="true">{footer ? languages[current] : current.toUpperCase()}</span>
        {footer && <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m4 10 4-4 4 4" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </summary>
      <nav className="language-menu-options" aria-label={label}>{links}</nav>
    </details>
  );
}
