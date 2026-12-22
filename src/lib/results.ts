/**
 * Choosing what the results page shows. Pure: no DOM, no storage, no data
 * imports.
 *
 * `suggest` ranks; this decides how much of the ranking is worth showing. The
 * page asks for one feature and up to nine more, and the rule is that a short
 * list beats a padded one: a tenth suggestion that barely shares anything is
 * worse than no tenth suggestion, because it teaches the reader that the list
 * stops meaning something somewhere and they cannot tell where.
 */

import { suggest, type Selection, type Suggestion } from '@/lib/match';
import { matchesFilters, type Filters } from '@/lib/filters';
import type { Movie } from '@/types/movie';

/** One feature plus a grid of nine. */
export const MAX_RESULTS = 10;

/**
 * Reasons to ask `suggest` for. More than are shown, because the page names
 * the rarest of them and `big-city` may be dropped from the candidates — but
 * still a short list, so everything shown is a real contribution.
 */
const REASONS_PER_RESULT = 6;

/**
 * The quality floor, as an absolute cosine and as a share of the best match
 * found. Measured across thirteen selections: for a broad pick the tenth
 * result lands at 0.23-0.38 absolute and 0.35-0.72 of the best, so these cut
 * into the tail without truncating a healthy list. The relative test is the
 * one that does the work — it is what makes a weak-but-flat ranking show
 * fewer — and the absolute test catches the case where even the best is poor.
 */
export const MIN_SCORE = 0.2;
export const MIN_SHARE_OF_BEST = 0.35;

export interface ResultSet {
  /** The single large suggestion, or null when there is nothing to show. */
  feature: Suggestion | null;
  /** Up to nine more, in rank order. */
  rest: Suggestion[];
  /** feature + rest, for counting and for screen-reader summaries. */
  all: Suggestion[];
  /** Movies that passed the filters, before matching. */
  eligibleCount: number;
  /**
   * True when the filters are what emptied the page: the selection would have
   * matched something, but nothing in the filtered field did. Drives the
   * difference between "add a film" and "loosen the filters".
   */
  emptiedByFilters: boolean;
}

export interface ChooseOptions {
  corpus: readonly Movie[];
  selection: Selection;
  filters: Filters;
  limit?: number;
}

/**
 * Rank, filter, cut off, and split into a feature and the rest.
 *
 * Filters are applied through `suggest`'s `eligible` predicate rather than by
 * shrinking the corpus, so idf — and therefore every score and every reason —
 * is the same whether or not a filter is on. See CLAUDE.md: filters narrow who
 * is eligible and never affect a score.
 */
export function chooseResults({
  corpus,
  selection,
  filters,
  limit = MAX_RESULTS,
}: ChooseOptions): ResultSet {
  // "Already seen it" is not handled here: it puts the film in the watched
  // list, which `suggest` excludes for us and which tells the matcher
  // something true about the user at the same time.
  const eligible = (movie: Movie) => matchesFilters(movie, filters);

  const eligibleCount = corpus.filter(
    (m) => m.status === 'approved' && eligible(m),
  ).length;

  const ranked = suggest({
    corpus,
    selection,
    limit: Math.max(limit, 1),
    maxReasons: REASONS_PER_RESULT,
    eligible,
  });

  const best = ranked[0]?.score ?? 0;
  const good = ranked.filter(
    (s) => s.score >= MIN_SCORE && s.score >= best * MIN_SHARE_OF_BEST,
  );
  const all = good.slice(0, limit);

  // Only worth saying the filters emptied the page if they are on and the
  // selection would otherwise have found something.
  const emptiedByFilters =
    all.length === 0 &&
    eligibleCount < corpus.length &&
    suggest({ corpus, selection, limit: 1 }).length > 0;

  return {
    feature: all[0] ?? null,
    rest: all.slice(1),
    all,
    eligibleCount,
    emptiedByFilters,
  };
}
