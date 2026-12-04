"use client";

import { useEffect } from "react";
import type { Locale } from "@/lib/locales";

export function DocumentLanguage({ locale }: { locale: Locale }) {
  useEffect(() => {
    const html = document.documentElement;
    const previous = html.lang;
    const translate = html.translate;
    html.lang = locale;
    html.translate = true;
    return () => {
      html.lang = previous;
      html.translate = translate;
    };
  }, [locale]);
  return null;
}
