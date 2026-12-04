import { SITE } from "./seo";

export const languages = { en: "English", es: "Español", fr: "Français", de: "Deutsch" } as const;
export type SiteLanguage = keyof typeof languages;
export type Locale = Exclude<SiteLanguage, "en">;
export const locales = ["es", "fr", "de"] as const;
export const localizedPaths = ["/", "/stays", "/stays/events"] as const;
export type LocalizedPath = (typeof localizedPaths)[number];

export function languagePath(language: SiteLanguage, path: LocalizedPath) {
  return language === "en" ? path : `/${language}${path === "/" ? "" : path}`;
}

export function localizedAlternates(path: LocalizedPath, language: SiteLanguage = "en", page = 1) {
  const suffix = page > 1 ? `?page=${page}` : "";
  const url = (lang: SiteLanguage) => SITE + languagePath(lang, path) + suffix;
  return {
    canonical: url(language),
    languages: { en: url("en"), es: url("es"), fr: url("fr"), de: url("de"), "x-default": url("en") },
  };
}
