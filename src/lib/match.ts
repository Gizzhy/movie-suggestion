/**
 * Matching. A pure function: no imports of the movie data, no storage, no DOM.
 * Give it a corpus and a selection, get suggestions back.
 *
 * How a score is arrived at:
 *
 *  1. Each tag and genre gets an inverse-document-frequency weight from the
 *     corpus, so a tag two movies share says far more than one forty movies
 *     share. `violent` is nearly free; `ghost-story` is not.
 *
 *  2. Tags outweigh genres. Genre is a shelf label — half the corpus is drama —
 *     whereas tags are what the user actually responds to.
 *
 *  3. Every selected thing gets one equal vote. A picked movie spreads its vote
 *     across its own tags and genres; a directly chosen tag spends its whole
 *     vote on itself. Picking three movies therefore cannot drown out the two
 *     tags someone took the trouble to choose, and a seven-tag movie does not
 *     out-vote a four-tag one just by being described in more detail.
 *
 *  4. The score is the cosine of the angle between the profile and the movie,
 *     so it is a 0-1 number that means the same thing from one session to the
 *     next. Dividing by the movie's own magnitude is what stops a heavily
 *     tagged movie winning on volume alone.
 */

import type { Genre, Tag } from '@/lib/taxonomy';
import type { Movie } from '@/types/movie';

/** Tags carry this much more weight than genres. */
export const TAG_WEIGHT = 1;

/**
 * How much a shared genre counts against a shared tag.
 *
 * Chosen by sweeping 0.4 / 0.6 / 0.8 / 1.0 over `scripts/benchmark-match.ts`,
 * ten selections with expected results written down before the run. Overridable
 * per call so that sweep stays reproducible.
 */
export const GENRE_WEIGHT = 0.6;

export interface Selection {
  /** Ids of movies the user has watched and picked. */
  movieIds: string[];
  genres: Genre[];
  tags: Tag[];
}

export const EMPTY_SELECTION: Selection = {
  movieIds: [],
  genres: [],
  tags: [],
};

export const isSelectionEmpty = (s: Selection): boolean =>
  s.movieIds.length === 0 && s.genres.length === 0 && s.tags.length === 0;

/** Where a feature in the profile came from. */
export interface ReasonSource {
  id: string;
  title: string;
}

export interface MatchReason {
  kind: 'tag' | 'genre';
  value: Tag | Genre;
  /** This feature's share of the movie's score, 0-1. Shares sum to 1. */
  share: number;
  /** Picked movies that carry this feature. Empty if only chosen directly. */
  from: ReasonSource[];
  /** The user selected this tag or genre themselves. */
  chosenDirectly: boolean;
}

export interface Suggestion {
  movie: Movie;
  /** Cosine similarity to the taste profile, 0-1. */
  score: number;
  reasons: MatchReason[];
}

/** A feature key, namespaced so a tag and a genre never collide. */
type FeatureKey = string;
const tagKey = (t: string): FeatureKey => `tag:${t}`;
const genreKey = (g: string): FeatureKey => `genre:${g}`;

interface Feature {
  kind: 'tag' | 'genre';
  value: string;
}

const readFeature = (key: FeatureKey): Feature => {
  const i = key.indexOf(':');
  return {
    kind: key.slice(0, i) as 'tag' | 'genre',
    value: key.slice(i + 1),
  };
};

const kindWeight = (kind: 'tag' | 'genre', genreWeight: number): number =>
  kind === 'tag' ? TAG_WEIGHT : genreWeight;

/**
 * Inverse document frequency over the corpus. `log(1 + N / df)` rather than
 * plain `log(N / df)` so a feature every movie has scores low but never zero —
 * a zero would make it invisible rather than merely weak.
 */
export function buildIdf(corpus: readonly Movie[]): Map<FeatureKey, number> {
  const df = new Map<FeatureKey, number>();
  for (const movie of corpus) {
    for (const t of new Set(movie.tags)) {
      df.set(tagKey(t), (df.get(tagKey(t)) ?? 0) + 1);
    }
    for (const g of new Set(movie.genres)) {
      df.set(genreKey(g), (df.get(genreKey(g)) ?? 0) + 1);
    }
  }
  const n = Math.max(corpus.length, 1);
  const idf = new Map<FeatureKey, number>();
  for (const [key, count] of df) idf.set(key, Math.log(1 + n / count));
  return idf;
}

/** A movie's feature vector: feature key to weight. */
function movieVector(
  movie: Movie,
  idf: Map<FeatureKey, number>,
  genreWeight: number,
): Map<FeatureKey, number> {
  const v = new Map<FeatureKey, number>();
  for (const t of new Set(movie.tags)) {
    const key = tagKey(t);
    v.set(key, kindWeight('tag', genreWeight) * (idf.get(key) ?? 0));
  }
  for (const g of new Set(movie.genres)) {
    const key = genreKey(g);
    v.set(key, kindWeight('genre', genreWeight) * (idf.get(key) ?? 0));
  }
  return v;
}

const magnitude = (v: Map<FeatureKey, number>): number =>
  Math.sqrt([...v.values()].reduce((sum, w) => sum + w * w, 0));

export interface TasteProfile {
  weights: Map<FeatureKey, number>;
  /** Which picked movies contributed each feature. */
  sources: Map<FeatureKey, ReasonSource[]>;
  /** Features the user chose directly rather than via a movie. */
  direct: Set<FeatureKey>;
  magnitude: number;
}

/**
 * Build the taste profile. Exported so the scoring can be inspected and tested
 * on its own.
 */
export function buildProfile(
  selection: Selection,
  corpus: readonly Movie[],
  idf: Map<FeatureKey, number>,
  genreWeight: number = GENRE_WEIGHT,
): TasteProfile {
  const weights = new Map<FeatureKey, number>();
  const sources = new Map<FeatureKey, ReasonSource[]>();
  const direct = new Set<FeatureKey>();

  const add = (key: FeatureKey, weight: number, from?: ReasonSource) => {
    weights.set(key, (weights.get(key) ?? 0) + weight);
    if (from) {
      const list = sources.get(key) ?? [];
      if (!list.some((s) => s.id === from.id)) list.push(from);
      sources.set(key, list);
    }
  };

  const byId = new Map(corpus.map((m) => [m.id, m]));

  // A picked movie casts one vote, split across the features that describe it.
  // Unknown ids are skipped: a saved selection may outlive a movie.
  for (const id of new Set(selection.movieIds)) {
    const movie = byId.get(id);
    if (!movie) continue;
    const vector = movieVector(movie, idf, genreWeight);
    const total = [...vector.values()].reduce((a, b) => a + b, 0);
    if (total <= 0) continue;
    const from: ReasonSource = { id: movie.id, title: movie.title };
    for (const [key, weight] of vector) add(key, weight / total, from);
  }

  // A directly chosen tag or genre casts its whole vote on itself.
  for (const tag of new Set(selection.tags)) {
    const key = tagKey(tag);
    add(key, 1);
    direct.add(key);
  }
  for (const genre of new Set(selection.genres)) {
    const key = genreKey(genre);
    add(key, 1);
    direct.add(key);
  }

  return { weights, sources, direct, magnitude: magnitude(weights) };
}

export interface SuggestOptions {
  corpus: readonly Movie[];
  selection: Selection;
  /** How many suggestions to return. Default 20. */
  limit?: number;
  /** Reasons to keep per suggestion, strongest first. Default 4. */
  maxReasons?: number;
  /** Override the genre weight. Only the benchmark should need this. */
  genreWeight?: number;
  /**
   * Narrows which movies may be returned, without touching what they score.
   *
   * This is how language, country and industry filters are applied. They are
   * deliberately not applied by shrinking `corpus`: idf comes from the corpus,
   * so filtering it first would make a tag's rarity depend on the filters and
   * the same pair of films would score differently under a Nigeria filter than
   * without one. Filters decide who is eligible; the corpus decides the score.
   */
  eligible?: (movie: Movie) => boolean;
}

/**
 * Score every eligible movie against the selection and return the best.
 *
 * Movies the user picked are never suggested back, and only approved movies are
 * eligible — a pending community submission is not shown to anyone yet. An
 * `eligible` predicate narrows the field further without changing any score.
 */
export function suggest({
  corpus,
  selection,
  limit = 20,
  maxReasons = 4,
  genreWeight = GENRE_WEIGHT,
  eligible,
}: SuggestOptions): Suggestion[] {
  if (isSelectionEmpty(selection)) return [];

  const idf = buildIdf(corpus);
  const profile = buildProfile(selection, corpus, idf, genreWeight);
  if (profile.magnitude === 0) return [];

  const picked = new Set(selection.movieIds);
  const results: Suggestion[] = [];

  for (const movie of corpus) {
    if (picked.has(movie.id)) continue;
    if (movie.status !== 'approved') continue;
    if (eligible && !eligible(movie)) continue;

    const vector = movieVector(movie, idf, genreWeight);
    const norm = magnitude(vector);
    if (norm === 0) continue;

    // Cosine similarity: dot product over the product of magnitudes.
    let dot = 0;
    const contributions: { key: FeatureKey; amount: number }[] = [];
    for (const [key, weight] of vector) {
      const profileWeight = profile.weights.get(key);
      if (!profileWeight) continue;
      const amount = profileWeight * weight;
      dot += amount;
      contributions.push({ key, amount });
    }
    if (dot <= 0) continue;

    const score = dot / (profile.magnitude * norm);

    contributions.sort((a, b) => b.amount - a.amount);
    const reasons: MatchReason[] = contributions
      .slice(0, maxReasons)
      .map(({ key, amount }) => {
        const { kind, value } = readFeature(key);
        return {
          kind,
          value: value as Tag | Genre,
          share: amount / dot,
          from: profile.sources.get(key) ?? [],
          chosenDirectly: profile.direct.has(key),
        };
      });

    results.push({ movie, score, reasons });
  }

  // Ties broken by title so the order is stable rather than dependent on the
  // corpus's order, which makes the output reproducible in tests and reviews.
  results.sort(
    (a, b) => b.score - a.score || a.movie.title.localeCompare(b.movie.title),
  );
  return results.slice(0, limit);
}
