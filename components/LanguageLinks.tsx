import { languagePath, languages, type LocalizedPath, type SiteLanguage } from "@/lib/locales";

export function LanguageLinks({ path, current = "en", label = "Language", page = 1 }: {
  path: LocalizedPath; current?: SiteLanguage; label?: string; page?: number;
}) {
  return (
    <nav className="language-links" aria-label={label}>
      <span>{label}</span>
      {(Object.keys(languages) as SiteLanguage[]).map((language) => (
        <a key={language} lang={language} hrefLang={language} aria-current={language === current ? "page" : undefined}
          href={languagePath(language, path) + (page > 1 ? `?page=${page}` : "")}>{languages[language]}</a>
      ))}
    </nav>
  );
}
