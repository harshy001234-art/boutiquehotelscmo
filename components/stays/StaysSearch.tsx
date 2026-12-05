"use client";

import { useEffect, useId, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";

export type StaySuggestion = {
  label: string;
  detail: string;
  href: string;
  keywords?: string;
};

const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "")
  .toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim();

export function StaysSearch({
  suggestions, initialQuery, action = "/stays#hotels", label = "City, state or hotel name",
  button = "Search", title = "Explore destinations", lookupUrl, children,
}: {
  suggestions: StaySuggestion[]; initialQuery: string; action?: string; label?: string;
  button?: string; title?: string; lookupUrl?: string; children?: ReactNode;
}) {
  const listId = useId();
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [remote, setRemote] = useState<{ query: string; items: StaySuggestion[]; failed?: boolean }>();
  const cleaned = normalize(query);
  const words = cleaned.split(" ").filter(Boolean);
  const local = cleaned
    ? suggestions.flatMap((item) => {
        const label = normalize(item.label);
        const haystack = normalize([item.label, item.detail, item.keywords].join(" "));
        if (!words.every((word) => haystack.includes(word))) return [];
        const rank = label === cleaned ? 0 : label.startsWith(cleaned) ? 1 : label.includes(cleaned) ? 2 : 3;
        return [{ item, rank }];
      }).sort((a, b) => a.rank - b.rank).slice(0, 6).map(({ item }) => item)
    : suggestions.slice(0, 5);
  const term = query.trim();
  const waitingForLookup = !!lookupUrl && open && cleaned.length >= 2 && remote?.query !== term;
  const results = lookupUrl && cleaned.length >= 2 ? (remote?.query === term ? remote.items : []) : local;
  const showOptions = open && results.length > 0;
  useEffect(() => {
    if (!lookupUrl || !open || cleaned.length < 2) return;
    const request = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`${lookupUrl}?${new URLSearchParams({ q: term })}`, { signal: request.signal });
        if (!response.ok) throw new Error("Suggestions unavailable");
        const items: StaySuggestion[] = await response.json();
        if (!request.signal.aborted) setRemote({ query: term, items });
      } catch {
        if (!request.signal.aborted) setRemote({ query: term, items: [], failed: true });
      }
    }, 160);
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [lookupUrl, open, term, cleaned]);
  const selected = showOptions ? results[active] : undefined;
  const submitButton = <button type="submit" className={children ? "btn" : undefined} onFocus={() => { setActive(-1); setOpen(false); }}>{button}</button>;

  function navigate(destination: string) {
    setOpen(false);
    window.location.assign(destination);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    if (action !== "/stays#hotels") return;
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/stays?${new URLSearchParams({ q: value })}#hotels` : "/stays#hotels");
  }

  function keys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && selected) {
      event.preventDefault();
      navigate(selected.href);
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
      return;
    }
    if (!results.length || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    event.preventDefault();
    const forward = event.key === "ArrowDown";
    const next = !open || active < 0 ? (forward ? 0 : results.length - 1) : (active + (forward ? 1 : -1) + results.length) % results.length;
    setOpen(true);
    setActive(next);
    requestAnimationFrame(() => document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" }));
  }

  return (
    <form action={action} method="get" className="sh-finder" role="search" aria-label={lookupUrl ? "Find events" : "Find a stay"} onSubmit={submit}>
      <div className="sh-query" onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
          setActive(-1);
        }
      }}>
      <div className="sh-search">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input name="q" value={query} placeholder={children ? label : "City or hotel name"} aria-label={label}
          type="search" maxLength={100} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={showOptions}
          aria-controls={showOptions ? listId : undefined} aria-activedescendant={selected ? `${listId}-${active}` : undefined}
          onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={keys}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(-1); }} />
        {!children && submitButton}
      </div>
      {showOptions && (
        <div className="sh-suggest">
          <div className="sh-suggest-title" aria-hidden>{cleaned ? "Suggestions" : title}</div>
          <ul role="listbox" id={listId} aria-label={cleaned ? "Search suggestions" : title}>
            {results.map((item, index) => (
              <li key={item.href} id={`${listId}-${index}`} role="option" aria-selected={active === index}
                onMouseMove={() => { if (active !== index) setActive(index); }}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => navigate(item.href)}>
                <span><strong>{item.label}</strong><small>{item.detail}</small></span>
                <span aria-hidden>↗</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {open && cleaned && !results.length && (
        <p className="sh-search-note" role="status">{waitingForLookup ? "Looking for matches…" : remote?.query === term && remote.failed ? `Suggestions are temporarily unavailable. Select ${button} to search.` : `No suggestions. Select ${button} to see all results.`}</p>
      )}
      </div>
      {children}
      {children && <div className="sh-submit">{submitButton}</div>}
    </form>
  );
}
