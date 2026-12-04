import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DocumentLanguage } from "@/components/DocumentLanguage";
import { LanguageLinks } from "@/components/LanguageLinks";
import { Logo } from "@/components/Logo";
import { eventSearchText, normalizeEventQuery } from "@/lib/eventSearch";
import { upcomingEvents } from "@/lib/eventsServer";
import { localizedCopy } from "@/lib/localized-copy";
import { languagePath, localizedAlternates, localizedPaths, locales, type Locale, type LocalizedPath } from "@/lib/locales";
import { BRAND, SITE, jsonLdScript } from "@/lib/seo";
import { photoUrl, stateName } from "@/lib/stays";
import { publishedListings } from "@/lib/staysServer";
import styles from "./localized.module.css";

type Query = Record<string, string | string[] | undefined>;
type Props = { params: Promise<{ locale: string; page?: string[] }>; searchParams: Promise<Query> };
type Copy = typeof localizedCopy[Locale];
const pageSize = 24;

export const revalidate = 300;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale, page: [] }));
}

function resolveRoute({ locale, page }: Awaited<Props["params"]>) {
  const language = locales.find((value) => value === locale);
  const path = localizedPaths.find((value) => value === `/${page?.join("/") ?? ""}`);
  if (!language || !path) notFound();
  return { locale: language, path, copy: localizedCopy[language] };
}

function read(value: Query[string]) {
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

function pageNumber(query: Query) {
  const value = read(query.page);
  return /^\d{1,5}$/.test(value) ? Math.max(1, Number(value)) : 1;
}

function getSeo(copy: Copy, path: LocalizedPath) {
  if (path === "/") return [copy.productTitle, copy.productDescription];
  return path === "/stays" ? [copy.staysTitle, copy.staysDescription] : [copy.eventsTitle, copy.eventsDescription];
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, path, copy } = resolveRoute(await params);
  const query = path === "/" ? {} : await searchParams;
  const filters = path === "/stays" ? ["q"] : ["q", "s", "category"];
  const filtered = filters.some((key) => read(query[key]));
  const page = path === "/stays/events" && !filtered ? pageNumber(query) : 1;
  const [name, description] = getSeo(copy, path);
  const title = page > 1 ? `${name} · ${page}` : name;
  const alternates = localizedAlternates(path, locale, page);
  return {
    title,
    description,
    keywords: null,
    alternates: filtered ? { canonical: alternates.canonical } : alternates,
    openGraph: { siteName: BRAND, type: "website", locale: copy.localeTag, title, description, url: alternates.canonical },
    twitter: { card: "summary_large_image", title, description },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

function Search({ copy, path, query, suggestions, children }: {
  copy: Copy; path: string; query: string; suggestions: string[]; children?: React.ReactNode;
}) {
  const label = children ? copy.searchEvents : copy.searchStays;
  return (
    <form className={styles.finder} action={path + "#results"} role="search" aria-label={label}>
      <label className={styles.searchInput}>{label}
        <input name="q" type="search" defaultValue={query} list="search-suggestions" />
        <datalist id="search-suggestions">{suggestions.map((name) => <option key={name} value={name} />)}</datalist>
      </label>
      {children}
      <button className="btn" type="submit">{copy.search}</button>
    </form>
  );
}

function Empty({ title, copy, reset }: { title: string; copy: Copy; reset?: string }) {
  return <div className={styles.empty}><h3>{title}</h3>{reset && <><p>{copy.tryAgain}</p><Link href={reset}>{copy.clear}</Link></>}</div>;
}

function Product({ copy }: { copy: Copy }) {
  return (
    <>
      <section className={styles.productHero}>
        <span className="badge">{copy.badge}</span>
        <h1>{copy.headline}</h1>
        <p>{copy.productIntro}</p>
        <div className={styles.actions}>
          <Link className="btn" href="/signup">{copy.trial} <small>({copy.english})</small></Link>
          <a className="btn btn-o" href="#features">{copy.featureNav}</a>
        </div>
      </section>
      <section id="features" className="container">
        <h2>{copy.featuresHeading}</h2>
        <div className={styles.grid}>
          {copy.features.map(([name, description]) => <article className={styles.card} key={name}><h3>{name}</h3><p>{description}</p></article>)}
        </div>
      </section>
      <section id="faq" className={`container ${styles.questions}`}>
        <h2>{copy.faqHeading}</h2>
        <dl>{copy.faq.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
      </section>
    </>
  );
}

function TravelHeading({ title, description, href, label }: { title: string; description: string; href: string; label: string }) {
  return <section className={styles.travelHero}><h1>{title}</h1><p>{description}</p><Link className="btn btn-meadow" href={href}>{label} <span aria-hidden>→</span></Link></section>;
}

function countryLabels(locale: Locale) {
  const names = new Intl.DisplayNames([locale], { type: "region", fallback: "none" });
  return (country = "US") => /^[a-z]{2}$/i.test(country) ? names.of(country.toUpperCase()) ?? country : country;
}
const choices = (values: string[]) => [...new Set(values.filter(Boolean))].slice(0, 100);

async function Stays({ locale, copy, query }: { locale: Locale; copy: Copy; query: Query }) {
  const hotels = await publishedListings();
  const search = read(query.q);
  const terms = normalizeEventQuery(search).split(" ").filter(Boolean);
  const countryLabel = countryLabels(locale);
  const place = (hotel: typeof hotels[number]) => [hotel.town, hotel.state, countryLabel(hotel.country)].filter(Boolean).join(", ");
  const results = terms.length ? hotels.filter((hotel) => {
    const text = normalizeEventQuery([hotel.name, hotel.area, place(hotel), stateName(hotel.state)].filter(Boolean).join(" "));
    return terms.every((term) => text.includes(term));
  }) : hotels;
  const path = languagePath(locale, "/stays");
  return (
    <div className="container">
      <TravelHeading title={copy.staysTitle} description={copy.staysIntro} href={languagePath(locale, "/stays/events")} label={copy.nearby} />
      <Search copy={copy} path={path} query={search} suggestions={choices(hotels.flatMap((hotel) => [hotel.name, hotel.town, countryLabel(hotel.country)]))} />
      <section id="results" className={styles.results}>
        <h2>{copy.results} <small>{results.length.toLocaleString(locale)}</small></h2>
        <p>{copy.rates}</p>
        {results.length ? <><p className={styles.notice}>{copy.detailsLanguage}</p><div className={styles.grid}>
          {results.map((hotel) => (
            <article key={hotel.slug} className={styles.card}>
              {hotel.photos[0] && (
                // Photos use the public Stays image route, including its cache-busting version.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoUrl(hotel.slug, hotel.photos[0])} alt="" loading="lazy" width={600} height={400} className={styles.cover} />
              )}
              <p>{place(hotel)}</p>
              <h3>{hotel.name}</h3>
              <Link href={`/stays/hotel/${hotel.slug}`} title={hotel.name}>{copy.viewHotel} <small>({copy.english})</small> <span aria-hidden>↗</span></Link>
            </article>
          ))}
        </div></> : <Empty title={copy.noHotels} copy={copy} reset={search ? path + "#results" : undefined} />}
      </section>
    </div>
  );
}

function localDate(locale: Locale, date: string) {
  const time = new Date(date.slice(0, 10) + "T12:00:00Z");
  return Number.isFinite(time.getTime()) ? new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(time) : date;
}

async function Events({ locale, copy, query }: { locale: Locale; copy: Copy; query: Query }) {
  const events = (await upcomingEvents()).filter((event) => event.at > Date.now());
  const search = read(query.q), selectedRegion = read(query.s), selectedCategory = read(query.category);
  const countryLabel = countryLabels(locale);
  const region = (event: typeof events[number]) => !event.country || event.country === "US" ? event.state : "c-" + event.country;
  const regionName = (value: string) => value.startsWith("c-") ? countryLabel(value.slice(2)) : stateName(value);
  const categories: Record<string, string> = copy.categories;
  const categoryName = (value: string) => categories[value] || value;
  const terms = normalizeEventQuery(search).split(" ").filter(Boolean);
  const results = events.filter((event) => {
    if ((selectedRegion && region(event) !== selectedRegion) || (selectedCategory && event.segment !== selectedCategory)) return false;
    if (!terms.length) return true;
    const searchable = `${eventSearchText(event)} ${normalizeEventQuery([regionName(region(event)), categoryName(event.segment), localDate(locale, event.date)].join(" "))}`;
    return terms.every((term) => searchable.includes(term));
  });
  const path = languagePath(locale, "/stays/events");
  const page = pageNumber(query);
  const last = Math.max(1, Math.ceil(results.length / pageSize));
  if (page > last) notFound();
  const visible = results.slice((page - 1) * pageSize, page * pageSize);
  function pageHref(number: number) {
    const next = new URLSearchParams();
    if (search) next.set("q", search);
    if (selectedRegion) next.set("s", selectedRegion);
    if (selectedCategory) next.set("category", selectedCategory);
    if (number > 1) next.set("page", String(number));
    return `${path}${next.size ? `?${next}` : ""}#results`;
  }
  return (
    <div className="container">
      <TravelHeading title={copy.eventsTitle} description={copy.eventsIntro} href={languagePath(locale, "/stays")} label={copy.hotelDirectory} />
      <Search copy={copy} path={path} query={search} suggestions={choices([...new Set(events.map((event) => event.city)), ...events.flatMap((event) => [event.name, event.venue])])}>
        <label>{copy.region}
          <select name="s" defaultValue={selectedRegion}>
            <option value="">{copy.anyRegion}</option>
            {[...new Set(events.map(region))].filter(Boolean).sort((a, b) => regionName(a).localeCompare(regionName(b), locale)).map((value) => <option key={value} value={value}>{regionName(value)}</option>)}
          </select>
        </label>
        <label>{copy.category}
          <select name="category" defaultValue={selectedCategory}>
            <option value="">{copy.anyCategory}</option>
            {[...new Set(events.map((event) => event.segment))].filter(Boolean).sort((a, b) => categoryName(a).localeCompare(categoryName(b), locale)).map((value) => <option key={value} value={value}>{categoryName(value)}</option>)}
          </select>
        </label>
      </Search>
      <section id="results" className={styles.results}>
        <h2>{copy.results} <small>{results.length.toLocaleString(locale)}</small></h2>
        {visible.length ? <><p className={styles.notice}>{copy.detailsLanguage}</p><div className={styles.grid}>
          {visible.map((event) => (
            <article className={styles.card} key={event.slug}>
              <time dateTime={event.date}>{localDate(locale, event.date)}</time>
              <h3>{event.name}</h3>
              <p>{[event.venue, event.city].filter(Boolean).join(" · ")}</p>
              <Link href={`/stays/events/${event.slug}`} title={event.name}>{copy.viewEvent} <small>({copy.english})</small> <span aria-hidden>↗</span></Link>
            </article>
          ))}
        </div></> : <Empty title={copy.noEvents} copy={copy} reset={search || selectedRegion || selectedCategory ? path + "#results" : undefined} />}
        {last > 1 && <nav className={styles.actions} aria-label={copy.results}>
          {page > 1 && <Link className="btn btn-o btn-sm" href={pageHref(page - 1)}>{copy.previous}</Link>}
          <span>{page} / {last}</span>
          {page < last && <Link className="btn btn-o btn-sm" href={pageHref(page + 1)}>{copy.next}</Link>}
        </nav>}
      </section>
    </div>
  );
}

export default async function LocalizedPage({ params, searchParams }: Props) {
  const { locale, path, copy } = resolveRoute(await params);
  const query = path === "/" ? {} : await searchParams;
  const page = path === "/stays/events" && !read(query.q) && !read(query.s) && !read(query.category) ? pageNumber(query) : 1;
  const url = localizedAlternates(path, locale, page).canonical;
  const [name, description] = getSeo(copy, path);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": path === "/" ? "WebPage" : "CollectionPage", "@id": url + "#page", url, name, description, inLanguage: locale, isPartOf: { "@id": SITE + "/#website" }, ...(path === "/" ? { about: { "@id": SITE + "/#app" } } : {}) },
      ...(path === "/" ? [{ "@type": "FAQPage", "@id": url + "#faq", inLanguage: locale, mainEntity: copy.faq.map(([question, answer]) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) }] : []),
    ],
  };
  return (
    <div lang={locale} translate="yes" className={styles.shell}>
      <DocumentLanguage locale={locale} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(schema)} />
      <header className={styles.header}>
        <div className={`container ${styles.headerInner}`}>
          <Logo href={languagePath(locale, "/")} size={19} />
          <nav aria-label={copy.navigation}>
            {[["/", copy.home], ["/stays", copy.stays], ["/stays/events", copy.events]].map(([target, label]) =>
              <Link key={target} aria-current={target === path ? "page" : undefined} href={languagePath(locale, target as LocalizedPath)}>{label}</Link>)}
          </nav>
          <LanguageLinks path={path} current={locale} label={copy.language} page={page} />
        </div>
      </header>
      <main className={styles.main}>
        {path === "/" ? <Product copy={copy} /> : path === "/stays" ? <Stays locale={locale} copy={copy} query={query} /> : <Events locale={locale} copy={copy} query={query} />}
      </main>
      <footer className={styles.footer}>
        <div className={`container ${styles.headerInner}`}>
          <span>© {new Date().getUTCFullYear()} {BRAND}</span>
          <Link href="/contact">{copy.contact} <small>({copy.english})</small></Link>
          <Link href="/login">{copy.signIn} <small>({copy.english})</small></Link>
          <LanguageLinks path={path} current={locale} label={copy.language} page={page} />
        </div>
      </footer>
    </div>
  );
}
