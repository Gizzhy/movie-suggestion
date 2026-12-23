'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import AddMovieForm from '@/components/AddMovieForm';
import FilterBar from '@/components/FilterBar';
import MovieSearch from '@/components/MovieSearch';
import Results from '@/components/Results';
import Reveal from '@/components/Reveal';
import TastePicker from '@/components/TastePicker';
import TitleCard from '@/components/TitleCard';
import {
  loadCommunityMovies,
  mergeCorpus,
  readCachedCommunityMovies,
} from '@/lib/community';
import {
  EMPTY_FILTERS,
  activeFilterCount,
  filterOptions,
  type Filters,
} from '@/lib/filters';
import { EMPTY_SELECTION, isSelectionEmpty, type Selection } from '@/lib/match';
import { MOVIES } from '@/lib/movies';
import { buildTagFrequency } from '@/lib/reasons';
import { chooseResults } from '@/lib/results';
import {
  applyAliases,
  loadSelection,
  resolvedAgainst,
  saveSelection,
  type KnownValues,
} from '@/lib/storage';
import {
  GENRES,
  TAGS,
  type CountryCode,
  type Genre,
  type Industry,
  type LanguageCode,
  type Tag,
} from '@/lib/taxonomy';
import type { Movie } from '@/types/movie';
import { SITE_NAME } from '@/lib/site';

/**
 * The core corpus is enough to run on. Community movies are merged in when
 * and if Firestore answers — the site must never be waiting on it.
 */
const knownValues = (aliases?: ReadonlyMap<string, string>): KnownValues => ({
  genres: new Set<string>(GENRES),
  tags: new Set<string>(TAGS),
  aliases,
});

const toggle = <T,>(list: readonly T[], value: T): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

/**
 * Where the page is in the reveal.
 *
 *  idle      — the user has not asked yet; the results section is a prompt
 *  revealing — the projector overlay is up
 *  shown     — results are on screen and stay live
 *
 * Once shown, it stays shown: changing a filter or a pick updates the results
 * underneath without another light show. The reveal is for asking, not for
 * adjusting.
 */
type Phase = 'idle' | 'revealing' | 'shown';

export default function Home() {
  const [rawSelection, setSelection] = useState<Selection>(EMPTY_SELECTION);
  const [community, setCommunity] = useState<Movie[]>([]);
  const [addingTitle, setAddingTitle] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [requestedPhase, setRequestedPhase] = useState<Phase>('idle');
  const [reducedMotion, setReducedMotion] = useState(false);
  /** Saved picks are only read in the browser, so the first paint matches the
   * server's and hydration stays quiet. */
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    // Reading localStorage during render would make the first client paint
    // disagree with the server's HTML, so the restore has to happen after
    // mount. This is the one place a cascading render is the correct trade,
    // and the only rule suppression in the project.
    // The community cache is read here too, synchronously, so a saved pick
    // naming a community film is recognised on the first pass rather than
    // dropped as unknown and then saved back over.
    const cached = readCachedCommunityMovies();
    /* eslint-disable-next-line react-hooks/set-state-in-effect */
    setCommunity(cached);
    const { superseded } = mergeCorpus(MOVIES, cached);
    setSelection(loadSelection(knownValues(superseded)));
    setRestored(true);
  }, []);

  /**
   * Community movies, if they arrive. A failure here is silent by design:
   * the user came for suggestions, not for a report on our database, and the
   * core corpus answers them either way.
   */
  useEffect(() => {
    let live = true;
    loadCommunityMovies().then((result) => {
      if (live && result.movies.length > 0) setCommunity(result.movies);
    });
    return () => {
      live = false;
    };
  }, []);

  const merged = useMemo(() => mergeCorpus(MOVIES, community), [community]);
  const corpus = merged.movies;

  /**
   * The selection the page actually works from.
   *
   * Community films arrive from the network after the restore has run, so a
   * pick can be superseded a moment later than `loadSelection` could know
   * about. Correcting that here, during render, rather than writing it back
   * into state from an effect: an effect would leave a frame in which the
   * picked list shows a film the corpus no longer has, and this is the
   * project's standing preference anyway.
   *
   * `applyAliases` hands back the same object when nothing moved, so this
   * memo stays stable and the save below does not fire for no reason.
   */
  const selection = useMemo(
    () => applyAliases(rawSelection, merged.superseded),
    [rawSelection, merged.superseded],
  );

  // Save the whole selection, unresolved ids included. This is the one place
  // a pick could be lost: writing only what the page can currently show would
  // quietly delete a community film that simply had not loaded yet.
  useEffect(() => {
    if (!restored) return;
    saveSelection(selection);
  }, [selection, restored]);

  const byId = useMemo(
    () => new Map(corpus.map((m) => [m.id, m])),
    [corpus],
  );

  /**
   * What the page shows and what the matcher is given: the picks the corpus
   * can account for right now.
   *
   * Community films arrive from Firestore after the first paint, and the
   * cache that would have bridged the gap may be empty, stale or unreadable.
   * A pick naming one of them is hidden for that moment and reappears when
   * the corpus grows to include it — never dropped, because `selection`
   * above is what gets saved.
   */
  const visible = useMemo(
    () => resolvedAgainst(selection, new Set(byId.keys())),
    [selection, byId],
  );

  const filterOpts = useMemo(() => filterOptions(corpus), [corpus]);
  const tagFrequency = useMemo(() => buildTagFrequency(corpus), [corpus]);


  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setReducedMotion(query.matches);
    read();
    query.addEventListener('change', read);
    return () => query.removeEventListener('change', read);
  }, []);

  const empty = isSelectionEmpty(visible);

  /**
   * The suggest button, so the skip link can put focus on it.
   *
   * It is only rendered while there is something to suggest from and nothing
   * suggested yet, which is exactly when the skip link is rendered too.
   */
  const suggestRef = useRef<HTMLButtonElement>(null);

  /**
   * Nothing selected means nothing to reveal, so the page is back at its
   * prompt. Derived rather than reset in an effect: as state it could be
   * briefly out of step with the selection it describes, and the button and
   * the results would disagree for a frame.
   */
  const phase: Phase = empty ? 'idle' : requestedPhase;

  const pickedMovies = useMemo(
    () =>
      visible.movieIds
        .map((id) => byId.get(id))
        .filter((m): m is Movie => Boolean(m)),
    [visible.movieIds, byId],
  );

  const results = useMemo(
    () => chooseResults({ corpus, selection: visible, filters }),
    [corpus, visible, filters],
  );

  const addMovie = (movie: Movie) =>
    setSelection((s) =>
      s.movieIds.includes(movie.id)
        ? s
        : { ...s, movieIds: [...s.movieIds, movie.id] },
    );

  const removeMovie = (id: string) =>
    setSelection((s) => ({
      ...s,
      movieIds: s.movieIds.filter((m) => m !== id),
    }));

  /**
   * "Already seen it". The film joins the watched list, which both takes it
   * out of the suggestions for good and tells the matcher something true, so
   * the next-best suggestion moves up into the gap. The phase is untouched, so
   * no reveal replays.
   */
  const markSeen = useCallback((id: string) => {
    setSelection((s) =>
      s.movieIds.includes(id) ? s : { ...s, movieIds: [...s.movieIds, id] },
    );
  }, []);

  /** Stable, so mounting Reveal does not restart its timer on a re-render. */
  const finishReveal = useCallback(() => setRequestedPhase('shown'), []);

  const startOver = () => {
    setSelection(EMPTY_SELECTION);
    setFilters(EMPTY_FILTERS);
    setRequestedPhase('idle');
  };

  /**
   * The one place the reveal is triggered. Skipped outright when the user has
   * asked for reduced motion, and when there is nothing to reveal — a light
   * show in front of an empty state would be a joke at the user's expense.
   */
  const askForSuggestions = () => {
    if (reducedMotion || results.all.length === 0) {
      setRequestedPhase('shown');
      return;
    }
    setRequestedPhase('revealing');
  };

  /**
   * Past the taste picker in one press.
   *
   * The picker has a chip for every genre and every tag, so the button below
   * it is 64 tab stops from the search box: long enough that a keyboard user
   * who only wanted to name two films has to tab through the whole of an
   * alternative way of answering the same question.
   *
   * The anchor's `href` is a real fragment, so this works before React has
   * hydrated as well — the same window the search box is already careful
   * about. Once it has, this takes over to make the landing deterministic:
   * `focus` alone scrolls the button just barely into view, which leaves it
   * against the bottom edge of a phone screen.
   */
  const skipToSuggestions = (event: React.MouseEvent<HTMLAnchorElement>) => {
    const button = suggestRef.current;
    if (!button) return;
    event.preventDefault();
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: 'center' });
  };

  const filtersOn = activeFilterCount(filters) > 0;
  const showResults = phase !== 'idle';

  return (
    <main className="mx-auto max-w-5xl px-5 pb-28 pt-14 sm:px-8 sm:pt-20">
      {phase === 'revealing' && <Reveal onDone={finishReveal} />}

      <header className="mb-12">
        {/* The page's h1. It reads small because the search question below is
            the thing to act on, but the outline still needs a top level. */}
        <h1 className="font-body text-[11px] font-medium uppercase tracking-[0.28em] text-amber-marquee">
          {SITE_NAME}
        </h1>
        <p className="mt-3 max-w-xl font-body text-base leading-relaxed text-cream-muted">
          Tell us a few films you have seen, or just the kinds of film you like.
          Everything is worked out here in your browser — nothing is sent
          anywhere.
        </p>
      </header>

      <MovieSearch
        movies={corpus}
        pickedIds={visible.movieIds}
        onPick={addMovie}
        onAdd={setAddingTitle}
      />

      {addingTitle !== null && (
        <AddMovieForm
          initialTitle={addingTitle}
          corpus={corpus}
          onClose={() => setAddingTitle(null)}
        />
      )}

      {pickedMovies.length > 0 && (
        <section aria-labelledby="picked-heading" className="mt-10">
          <h2
            id="picked-heading"
            className="font-body text-[11px] font-medium uppercase tracking-[0.24em] text-amber-marquee"
          >
            You have watched {pickedMovies.length}
          </h2>
          <ul className="mt-3 space-y-3">
            {pickedMovies.map((movie) => (
              <li key={movie.id} className="flex items-stretch gap-3">
                <div className="min-w-0 flex-1">
                  <TitleCard movie={movie} size="stub" headingLevel={3} />
                </div>
                <button
                  type="button"
                  onClick={() => removeMovie(movie.id)}
                  aria-label={`Remove ${movie.title}`}
                  className="shrink-0 rounded-md border border-cream/20 px-4 font-body text-sm text-cream-muted transition hover:border-cream/50 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/*
       * Skip link. Absolutely positioned at all times, so it takes no space
       * and shifts nothing whether it is showing or not; invisible and
       * unclickable until it has focus, so it is a keyboard affordance only.
       * `opacity: 0` keeps it focusable, which `display: none` and
       * `visibility: hidden` would not.
       *
       * It sits in the taste picker's top margin when it appears, not over
       * its heading.
       */}
      {!empty && !showResults && (
        <div className="relative">
          <a
            href="#suggest"
            onClick={skipToSuggestions}
            className="pointer-events-none absolute left-0 top-3 z-20 -translate-y-2 rounded-full bg-amber-marquee px-5 py-2 font-body text-[11px] font-semibold uppercase tracking-[0.2em] text-shell-base opacity-0 transition focus:pointer-events-auto focus:translate-y-0 focus:opacity-100 focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-cream motion-reduce:transition-none"
          >
            Skip to suggestions
          </a>
        </div>
      )}

      <TastePicker
        movies={corpus}
        selectedGenres={visible.genres}
        selectedTags={visible.tags}
        onToggleGenre={(g: Genre) =>
          setSelection((s) => ({ ...s, genres: toggle(s.genres, g) }))
        }
        onToggleTag={(t: Tag) =>
          setSelection((s) => ({ ...s, tags: toggle(s.tags, t) }))
        }
      />

      <section
        aria-labelledby="results-heading"
        className="mt-16 border-t border-cream/15 pt-10"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-3">
          <h2
            id="results-heading"
            className="font-display text-3xl leading-tight text-cream sm:text-4xl"
          >
            {showResults && results.all.length > 0
              ? 'What to watch'
              : 'Suggestions'}
          </h2>
          {!empty && showResults && (
            <button
              type="button"
              onClick={startOver}
              className="font-body text-sm text-amber-marquee underline underline-offset-4 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
            >
              Start over
            </button>
          )}
        </div>

        <p role="status" aria-live="polite" className="sr-only">
          {!showResults
            ? ''
            : results.all.length === 0
              ? 'No suggestions match. Try loosening the filters.'
              : `${results.all.length} suggestions, best first. Tonight's feature is ${results.feature?.movie.title}.`}
        </p>

        {empty ? (
          <p className="mt-5 max-w-xl font-body text-base leading-relaxed text-cream-muted">
            Nothing picked yet. Search for a film you have watched, or choose a
            few things you like below, and we will find something for tonight.
          </p>
        ) : !showResults ? (
          <div className="mt-6">
            <p className="max-w-xl font-body text-base leading-relaxed text-cream-muted">
              Ready when you are.
            </p>
            <button
              type="button"
              id="suggest"
              ref={suggestRef}
              onClick={askForSuggestions}
              className="mt-5 rounded-full bg-amber-marquee px-7 py-3.5 font-body text-sm font-semibold uppercase tracking-[0.16em] text-shell-base transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
            >
              Show me what to watch
            </button>
          </div>
        ) : results.all.length === 0 ? (
          <div className="mt-5 max-w-xl">
            {results.emptiedByFilters || filtersOn ? (
              <>
                <p className="font-body text-base leading-relaxed text-cream-muted">
                  Nothing matches with those filters on. There{' '}
                  {results.eligibleCount === 1 ? 'is' : 'are'}{' '}
                  {results.eligibleCount}{' '}
                  {results.eligibleCount === 1 ? 'film' : 'films'} left in the
                  field, and none of them share enough with your picks.
                </p>
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                  className="mt-4 rounded-md border border-cream/25 px-4 py-2 font-body text-sm text-cream transition hover:border-cream/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
                >
                  Clear filters
                </button>
              </>
            ) : (
              <p className="font-body text-base leading-relaxed text-cream-muted">
                Nothing else in the collection shares enough with those picks to
                be worth suggesting. Try another film you liked, or a tag or
                two.
              </p>
            )}
          </div>
        ) : (
          <div className="mt-8">
            <Results
              results={results}
              tagFrequency={tagFrequency}
              onSeen={markSeen}
              animate={!reducedMotion}
            />
          </div>
        )}

        {showResults && !empty && (
          <div className="mt-14">
            <FilterBar
              options={filterOpts}
              filters={filters}
              onToggleIndustry={(v: Industry) =>
                setFilters((f) => ({ ...f, industries: toggle(f.industries, v) }))
              }
              onToggleCountry={(v: CountryCode) =>
                setFilters((f) => ({ ...f, countries: toggle(f.countries, v) }))
              }
              onToggleLanguage={(v: LanguageCode) =>
                setFilters((f) => ({ ...f, languages: toggle(f.languages, v) }))
              }
              onClear={() => setFilters(EMPTY_FILTERS)}
            />
          </div>
        )}
      </section>
    </main>
  );
}
