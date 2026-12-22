import type {
  CountryCode,
  Genre,
  Industry,
  LanguageCode,
  Tag,
} from '@/lib/taxonomy';

/**
 * One movie, whichever source it came from.
 *
 * Core movies are loaded from `data/movies.json` and always carry every
 * field. Community submissions arrive from Firestore in the same shape, but
 * the person adding one is allowed to say "Not sure" about where a film is
 * from, what industry made it or what language it is in — so those four
 * fields are optional on the type and required of core data by
 * `npm run validate`. Guessing is worse than an absence: an absence can be
 * filled in at review, a wrong country has to be noticed first.
 *
 * Nothing optional here affects matching, which uses genres and tags only.
 */
export interface Movie {
  /** Kebab-case slug, or `community-` plus a Firestore id. Globally unique. */
  id: string;
  title: string;
  /** Year of first public screening, festival premieres included. */
  year: number;
  /** Required of core movies; a community submitter may leave it out. */
  director?: string;
  /** ISO 3166-1 alpha-2 codes. Required of core movies, at least one. */
  countries?: CountryCode[];
  /** Required of core movies. */
  industry?: Industry;
  /** Main languages only, ISO 639-1 or (where none exists) ISO 639-3. */
  languages?: LanguageCode[];
  /** 1-3 genres. Always present. */
  genres: Genre[];
  /** 4-9 tags on core movies, 3-7 on a community submission. */
  tags: Tag[];
  source: 'core' | 'community';
  /** Core movies are always `approved`. Community ones start `pending`. */
  status: 'pending' | 'approved';
}

/**
 * A core movie: every field present. `data/movies.json` is read as this, so
 * the optional fields above cannot quietly go missing from the core corpus.
 */
export type CoreMovie = Movie &
  Required<
    Pick<Movie, 'director' | 'countries' | 'industry' | 'languages'>
  > & { source: 'core'; status: 'approved' };
