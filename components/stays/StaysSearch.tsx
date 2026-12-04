"use client";

import { useId, useState, type FormEvent, type KeyboardEvent } from "react";

export type StaySuggestion = {
  label: string;
  detail: string;
  href: string;
  keywords?: string;
};

const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "")
  .toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim();

export function StaysSearch({ suggestions, initialQuery }: { suggestions: StaySuggestion[]; initialQuery: string }) {
  const listId = useId();
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const cleaned = normalize(query);
  const words = cleaned.split(" ").filter(Boolean);
  const results = cleaned
    ? suggestions.flatMap((item) => {
        const label = normalize(item.label);
        const haystack = normalize([item.label, item.detail, item.keywords].join(" "));
        if (!words.every((word) => haystack.includes(word))) return [];
        const rank = label === cleaned ? 0 : label.startsWith(cleaned) ? 1 : label.includes(cleaned) ? 2 : 3;
        return [{ item, rank }];
      }).sort((a, b) => a.rank - b.rank).slice(0, 6).map(({ item }) => item)
    : suggestions.slice(0, 5);
  const showOptions = open && results.length > 0;
  const selected = showOptions ? results[active] : undefined;

  function navigate(destination: string) {
    setOpen(false);
    window.location.assign(destination);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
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
    <form action="/stays#hotels" method="get" className="sh-finder" role="search" aria-label="Find a stay" onSubmit={submit}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
          setActive(-1);
        }
      }}>
      <div className="sh-search">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input name="q" value={query} placeholder="City, state or hotel name" aria-label="City, state or hotel name"
          type="search" maxLength={100} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={showOptions}
          aria-controls={showOptions ? listId : undefined} aria-activedescendant={selected ? `${listId}-${active}` : undefined}
          onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={keys}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(-1); }} />
        <button type="submit" onFocus={() => setActive(-1)}>Search</button>
      </div>
      {showOptions && (
        <div className="sh-suggest">
          <div className="sh-suggest-title" aria-hidden>{cleaned ? "Matches" : "Explore destinations"}</div>
          <ul role="listbox" id={listId} aria-label={cleaned ? "Search suggestions" : "Suggested destinations"}>
            {results.map((item, index) => (
              <li key={item.href} id={`${listId}-${index}`} role="option" aria-selected={active === index}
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
        <p className="sh-search-note" role="status">No suggestions. Select Search to see all results.</p>
      )}
    </form>
  );
}
