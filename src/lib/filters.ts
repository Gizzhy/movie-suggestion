/**
 * Industry, country and language filters. Pure: no data imports, no DOM.
 *
 * These narrow which movies are eligible and never affect a score — see the
 * `eligible` option on `suggest`, and the rule in CLAUDE.md. A filter is a
 * union within its own facet and an intersection across facets: picking
 * Nollywood and Bollywood means either, while picking Nollywood and Yoruba
 * means both.
 */

import type {
  CountryCode,
  Industry,
  LanguageCode,
} from '@/lib/taxonomy';
import type { Movie } from '@/types/movie';

export interface Filters {
  industries: Industry[];
  countries: CountryCode[];
  languages: LanguageCode[];
}

export const EMPTY_FILTERS: Filters = {
  industries: [],
  countries: [],
  languages: [],
};

export const isFilterEmpty = (f: Filters): boolean =>
  f.industries.length === 0 &&
  f.countries.length === 0 &&
  f.languages.length === 0;

export const activeFilterCount = (f: Filters): number =>
  f.industries.length + f.countries.length + f.languages.length;

/**
 * Whether a movie survives the filters. An empty facet filters nothing.
 *
 * A community submission may not state its industry, country or language —
 * "Not sure" is stored as an absence. A film that does not say where it is
 * from cannot satisfy a filter on where films are from, so it drops out. The
 * alternative, letting unknowns through, would mean a Nollywood filter
 * quietly returning films nobody has said are Nigerian.
 */
export function matchesFilters(movie: Movie, f: Filters): boolean {
  if (
    f.industries.length > 0 &&
    !(movie.industry && f.industries.includes(movie.industry))
  ) {
    return false;
  }
  if (
    f.countries.length > 0 &&
    !movie.countries?.some((c) => f.countries.includes(c))
  ) {
    return false;
  }
  if (
    f.languages.length > 0 &&
    !movie.languages?.some((l) => f.languages.includes(l))
  ) {
    return false;
  }
  return true;
}

export interface FilterOption<T> {
  value: T;
  /** How many movies in the corpus carry it. */
  count: number;
}

export interface FilterOptions {
  industries: FilterOption<Industry>[];
  countries: FilterOption<CountryCode>[];
  languages: FilterOption<LanguageCode>[];
}

function tally<T extends string>(
  corpus: readonly Movie[],
  read: (m: Movie) => readonly T[] | undefined,
): FilterOption<T>[] {
  const counts = new Map<T, number>();
  for (const movie of corpus) {
    for (const value of new Set(read(movie) ?? [])) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return [...counts].map(([value, count]) => ({ value, count }));
}

/**
 * The filter values worth offering: only those at least one movie uses, so the
 * chips never promise a filter that can only ever return nothing.
 *
 * Ordered by how many movies carry them, then by value, so the useful filters
 * come first and the order is stable.
 */
export function filterOptions(corpus: readonly Movie[]): FilterOptions {
  const order = <T extends string>(options: FilterOption<T>[]) =>
    options.sort(
      (a, b) => b.count - a.count || a.value.localeCompare(b.value),
    );
  return {
    industries: order(tally(corpus, (m) => (m.industry ? [m.industry] : []))),
    countries: order(tally(corpus, (m) => m.countries)),
    languages: order(tally(corpus, (m) => m.languages)),
  };
}
