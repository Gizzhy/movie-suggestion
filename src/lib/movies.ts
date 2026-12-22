import data from '../../data/movies.json';
import type { Movie } from '@/types/movie';

/**
 * The core corpus. `npm run validate` is what guarantees this file's shape, so
 * the cast is checked — by the validator rather than by the compiler.
 */
export const MOVIES = data as Movie[];
