'use client';

import { useEffect, useMemo, useState } from 'react';

import MovieSearch from '@/components/MovieSearch';
import TastePicker from '@/components/TastePicker';
import TitleCard from '@/components/TitleCard';
import {
  EMPTY_SELECTION,
  isSelectionEmpty,
  suggest,
  type MatchReason,
  type Selection,
} from '@/lib/match';
import { MOVIES } from '@/lib/movies';
import {
  loadSelection,
  saveSelection,
  type KnownValues,
} from '@/lib/storage';
import {
  GENRES,
  GENRE_LABELS,
  TAGS,
  type Genre,
  type Tag,
} from '@/lib/taxonomy';
import type { Movie } from '@/types/movie';

const RESULT_LIMIT = 20;

const KNOWN: KnownValues = {
  movieIds: new Set(MOVIES.map((m) => m.id)),
  genres: new Set<string>(GENRES),
  tags: new Set<string>(TAGS),
};

const byId = new Map(MOVIES.map((m) => [m.id, m]));

const toggle = <T,>(list: readonly T[], value: T): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

const tagLabel = (tag: string) =>
  tag.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** One matched tag or genre, written out in words. */
function ReasonText({ reason }: { reason: MatchReason }) {
  const name =
    reason.kind === 'genre'
      ? GENRE_LABELS[reason.value as Genre]
      : tagLabel(reason.value);
  return (
    <li className="font-body text-sm text-cream-muted">
      <span className="text-cream">{name}</span>
      {reason.kind === 'genre' && <span className="text-cream-muted"> (genre)</span>}
      {reason.chosenDirectly ? (
        <span> — you chose this</span>
      ) : reason.from.length > 0 ? (
        <span> — from {reason.from.map((f) => f.title).join(', ')}</span>
      ) : null}
      <span className="text-cream-muted/70">
        {' '}
        · {Math.round(reason.share * 100)}% of the match
      </span>
    </li>
  );
}

export default function Home() {
  const [selection, setSelection] = useState<Selection>(EMPTY_SELECTION);
  /** Saved picks are only read in the browser, so the first paint matches the
   * server's and hydration stays quiet. */
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    setSelection(loadSelection(KNOWN));
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return;
    saveSelection(selection);
  }, [selection, restored]);

  const pickedMovies = useMemo(
    () =>
      selection.movieIds
        .map((id) => byId.get(id))
        .filter((m): m is Movie => Boolean(m)),
    [selection.movieIds],
  );

  const suggestions = useMemo(
    () => suggest({ corpus: MOVIES, selection, limit: RESULT_LIMIT }),
    [selection],
  );

  const addMovie = (movie: Movie) =>
    setSelection((s) =>
      s.movieIds.includes(movie.id)
        ? s
        : { ...s, movieIds: [...s.movieIds, movie.id] },
    );

  const removeMovie = (id: string) =>
    setSelection((s) => ({ ...s, movieIds: s.movieIds.filter((m) => m !== id) }));

  const empty = isSelectionEmpty(selection);

  return (
    <main className="mx-auto max-w-5xl px-5 pb-28 pt-14 sm:px-8 sm:pt-20">
      <header className="mb-12">
        {/* The page's h1. It reads small because the search question below is
            the thing to act on, but the outline still needs a top level. */}
        <h1 className="font-body text-[11px] font-medium uppercase tracking-[0.28em] text-amber-marquee">
          Movie suggestions
        </h1>
        <p className="mt-3 max-w-xl font-body text-base leading-relaxed text-cream-muted">
          Tell us a few films you have seen, or just the kinds of film you like.
          Everything is worked out here in your browser — nothing is sent
          anywhere.
        </p>
      </header>

      <MovieSearch
        movies={MOVIES}
        pickedIds={selection.movieIds}
        onPick={addMovie}
      />

      {pickedMovies.length > 0 && (
        <section aria-labelledby="picked-heading" className="mt-10">
          <h2
            id="picked-heading"
            className="font-body text-[11px] font-medium uppercase tracking-[0.24em] text-amber-marquee"
          >
            You picked {pickedMovies.length}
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

      <TastePicker
        movies={MOVIES}
        selectedGenres={selection.genres}
        selectedTags={selection.tags}
        onToggleGenre={(g: Genre) =>
          setSelection((s) => ({ ...s, genres: toggle(s.genres, g) }))
        }
        onToggleTag={(t: Tag) =>
          setSelection((s) => ({ ...s, tags: toggle(s.tags, t) }))
        }
      />

      <section aria-labelledby="results-heading" className="mt-16">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-t border-cream/15 pt-8">
          <h2
            id="results-heading"
            className="font-display text-3xl leading-tight text-cream sm:text-4xl"
          >
            {empty ? 'Suggestions' : `${suggestions.length} suggestions`}
          </h2>
          {!empty && (
            <button
              type="button"
              onClick={() => setSelection(EMPTY_SELECTION)}
              className="font-body text-sm text-amber-marquee underline underline-offset-4 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
            >
              Start over
            </button>
          )}
        </div>

        <p role="status" aria-live="polite" className="sr-only">
          {empty
            ? 'No suggestions yet'
            : `${suggestions.length} suggestions, best first`}
        </p>

        {empty ? (
          <p className="mt-5 font-body text-base text-cream-muted">
            Pick a film or two above, or choose a few things you like, and
            suggestions will appear here.
          </p>
        ) : suggestions.length === 0 ? (
          <p className="mt-5 font-body text-base text-cream-muted">
            Nothing else in the collection shares enough with those picks. Try
            adding another film, or a tag or two.
          </p>
        ) : (
          <ol className="mt-6 space-y-6">
            {suggestions.map((s, i) => (
              <li key={s.movie.id} className="flex flex-col gap-3 sm:flex-row sm:gap-5">
                <div className="flex shrink-0 items-start gap-3 sm:w-20 sm:flex-col sm:items-end sm:gap-1">
                  <span className="font-display text-2xl text-cream-muted">
                    {i + 1}
                  </span>
                  <span className="font-body text-sm font-semibold text-amber-marquee">
                    {s.score.toFixed(3)}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <TitleCard movie={s.movie} size="stub" headingLevel={3} />
                  <ul className="mt-2.5 space-y-1">
                    {s.reasons.map((r) => (
                      <ReasonText key={`${r.kind}:${r.value}`} reason={r} />
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
