import data from '../../data/movies.json';
import type { CoreMovie } from '@/types/movie';

/**
 * The core corpus, typed as `CoreMovie`: every field present, including the
 * four that are optional on a community submission. `npm run validate` is
 * what guarantees this file's shape, so the cast is checked — by the
 * validator rather than by the compiler.
 */
export const MOVIES: CoreMovie[] = data as CoreMovie[];
