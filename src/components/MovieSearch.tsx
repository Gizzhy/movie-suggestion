'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { buildSearchIndex, searchTitles } from '@/lib/search';
import { industryLabel } from '@/lib/taxonomy';
import type { Movie } from '@/types/movie';

/**
 * The "what have you watched lately?" search.
 *
 * Built as an ARIA combobox so it works from the keyboard alone: arrows move
 * through the list, Enter picks, Escape closes, and `aria-activedescendant`
 * keeps focus in the input the whole time, which is what lets a screen reader
 * announce the highlighted option without the caret ever leaving the field.
 *
 * The last row of the list is always an invitation to add the film. It is a
 * real option — arrowed to, announced, chosen with Enter — because an escape
 * hatch that only a mouse can reach is not an escape hatch. It is never the
 * option highlighted first while there are matches: someone typing a title
 * and hitting Enter wants the film, not a form.
 */

export interface MovieSearchProps {
  movies: readonly Movie[];
  /** Ids already picked. They stay out of the suggestions. */
  pickedIds: readonly string[];
  onPick: (movie: Movie) => void;
  /** Opens the add-a-film form. Omit to hide the invitation entirely. */
  onAdd?: (title: string) => void;
}

const MAX_RESULTS = 7;

/**
 * Below this, the invitation stays hidden. One or two letters is someone
 * still typing, and "Add \"th\"" is never what they want.
 */
const MIN_ADD_LENGTH = 2;

export default function MovieSearch({
  movies,
  pickedIds,
  onPick,
  onAdd,
}: MovieSearchProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeRaw, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const optionId = (i: number) => `${listboxId}-option-${i}`;

  const picked = useMemo(() => new Set(pickedIds), [pickedIds]);

  // Normalising 154 titles on every keystroke is waste; do it once.
  const index = useMemo(() => buildSearchIndex(movies), [movies]);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return searchTitles(index, query, MAX_RESULTS + picked.size)
      .filter((hit) => !picked.has(hit.item.id))
      .slice(0, MAX_RESULTS);
  }, [index, query, picked]);

  const typed = query.trim();
  const canAdd = Boolean(onAdd) && typed.length >= MIN_ADD_LENGTH;

  /** Index of the add row, or -1. Always last, so it never displaces a film. */
  const addIndex = canAdd ? results.length : -1;
  const optionCount = results.length + (canAdd ? 1 : 0);

  /**
   * Keep the highlight inside the list as it shrinks under the user.
   *
   * Derived during render rather than corrected in an effect: an effect would
   * leave one frame in which `aria-activedescendant` names an option that is
   * no longer there, which is exactly the moment a screen reader reads it.
   */
  const active =
    optionCount === 0 ? 0 : Math.min(activeRaw, optionCount - 1);

  /**
   * Adopt anything typed before React attached.
   *
   * The page is server-rendered, so the input is real and focusable long
   * before the bundle arrives. Someone on a slow connection can type a whole
   * title into it while this component does not yet exist. React then
   * hydrates, sees a controlled input whose value should be the empty string,
   * and sets it back — silently throwing their text away.
   *
   * This effect runs after hydration but before that reset lands, so the DOM
   * still holds what they typed. Reading it here and feeding it into state is
   * what makes the reset a no-op instead of a loss.
   *
   * It must stay an effect rather than a `useState` initialiser: the
   * initialiser also runs on the server, where there is no input to read, and
   * a non-empty first render would not match the server's HTML.
   */
  useEffect(() => {
    const typedBeforeHydration = inputRef.current?.value ?? '';
    if (!typedBeforeHydration) return;
    setQuery(typedBeforeHydration);
    setOpen(true);
    setActive(0);
  }, []);

  // A click anywhere else closes the list.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // Scroll the highlighted option into view when the arrows move past the edge.
  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector(`#${CSS.escape(optionId(active))}`)
      ?.scrollIntoView({ block: 'nearest' });
    // optionId is derived from listboxId, which is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, open]);

  const choose = (movie: Movie) => {
    onPick(movie);
    setQuery('');
    setOpen(false);
    setActive(0);
    inputRef.current?.focus();
  };

  const showList = open && optionCount > 0;

  const startAdding = () => {
    onAdd?.(typed);
    setOpen(false);
  };

  /** Act on whatever is highlighted, film or invitation. */
  const chooseActive = () => {
    if (active === addIndex) startAdding();
    else if (results[active]) choose(results[active].item);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (optionCount === 0) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + step + optionCount) % optionCount);
      return;
    }
    if (e.key === 'Home' && showList) {
      e.preventDefault();
      setActive(0);
      return;
    }
    if (e.key === 'End' && showList) {
      e.preventDefault();
      setActive(optionCount - 1);
      return;
    }
    if (e.key === 'Enter') {
      if (showList) {
        e.preventDefault();
        chooseActive();
      }
      return;
    }
    if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        setOpen(false);
      } else if (query) {
        setQuery('');
      }
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <label
        htmlFor={`${listboxId}-input`}
        className="block font-display text-3xl leading-tight text-cream sm:text-5xl"
      >
        What have you watched lately?
      </label>
      <p className="mt-2 font-body text-sm text-cream-muted">
        Start typing a title. Accents are optional — &ldquo;oloture&rdquo;
        finds &ldquo;Òlòtūré&rdquo; — and a longer title forgives a slip.
      </p>

      <div className="mt-5">
        <input
          ref={inputRef}
          id={`${listboxId}-input`}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-expanded={showList}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={showList ? optionId(active) : undefined}
          aria-describedby={`${listboxId}-status`}
          placeholder="Search a film you liked…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="w-full rounded-md border border-cream/20 bg-shell-raised px-5 py-4 font-body text-lg text-cream caret-amber-marquee outline-none transition placeholder:text-cream-muted/70 focus:border-amber-marquee focus:ring-2 focus:ring-amber-marquee/40"
        />
      </div>

      {/* Announced to screen readers; silent for everyone else. */}
      <p id={`${listboxId}-status`} role="status" aria-live="polite" className="sr-only">
        {typed
          ? `${results.length} ${results.length === 1 ? 'result' : 'results'} for ${typed}` +
            (canAdd ? ', and a last option to add it as a new film' : '')
          : 'Type to search films'}
      </p>

      {typed && results.length === 0 && (
        <div className="mt-3 rounded-lg border border-cream/15 bg-shell-raised/60 px-4 py-3.5">
          <p className="font-body text-sm text-cream">
            We don&rsquo;t have this one. Want to add it?
          </p>
          <p className="mt-1 font-body text-sm text-cream-muted">
            Check the spelling first — accents are handled and a longer title
            forgives a slip, so &ldquo;{typed}&rdquo; really is not in the
            collection.
          </p>
          {onAdd && !showList && (
            <button
              type="button"
              onClick={startAdding}
              className="mt-3 rounded-md border border-amber-marquee/70 px-4 py-2 font-body text-sm font-medium text-amber-marquee transition hover:bg-amber-marquee/15 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
            >
              Add &ldquo;{typed}&rdquo;
            </button>
          )}
        </div>
      )}

      {showList && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          aria-label="Matching films"
          /*
           * pt-1 and no bottom padding: a sticky child stops at the
           * padding box, so any padding-bottom here would be a strip
           * below the invitation with scrolled titles showing through
           * it. The invitation carries its own padding instead.
           */
          className="absolute left-0 right-0 z-20 mt-2 max-h-80 overflow-y-auto rounded-md border border-cream/20 bg-shell-raised pt-1 shadow-2xl shadow-black/60"
        >
          {results.map((hit, i) => {
            const movie = hit.item;
            return (
              <li key={movie.id} role="none">
                <div
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === active}
                  tabIndex={-1}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(movie)}
                  className={`flex cursor-pointer items-baseline justify-between gap-4 px-4 py-2.5 ${
                    i === active ? 'bg-amber-marquee/20' : ''
                  }`}
                >
                  <span className="min-w-0 truncate font-display text-xl text-cream">
                    {movie.title}
                  </span>
                  <span className="shrink-0 font-body text-xs text-cream-muted">
                    {movie.year} · {industryLabel(movie.industry)}
                  </span>
                </div>
              </li>
            );
          })}

          {canAdd && (
            /*
             * Sticky to the bottom of the scroll area, so it is on screen
             * whether the list holds one film or seven. Results scroll
             * underneath it; the opaque background and the rule are what stop
             * them showing through.
             */
            <li role="none" className="sticky bottom-0 bg-shell-raised">
              <div
                id={optionId(addIndex)}
                role="option"
                aria-selected={active === addIndex}
                tabIndex={-1}
                onMouseEnter={() => setActive(addIndex)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={startAdding}
                className={`flex cursor-pointer items-baseline gap-2 border-t border-cream/15 px-4 py-3 ${
                  active === addIndex ? 'bg-amber-marquee/20' : ''
                }`}
              >
                <span className="font-body text-sm text-cream-muted">
                  Can&rsquo;t find it?
                </span>
                <span className="min-w-0 truncate font-body text-sm font-medium text-amber-marquee">
                  Add &ldquo;{typed}&rdquo;
                </span>
              </div>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
