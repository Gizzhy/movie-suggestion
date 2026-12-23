/**
 * Community movies: reading them, checking them, and caching them.
 *
 * The parsing half is pure and takes plain objects, so every "what if the
 * document is wrong" case is testable without a browser, a network or an
 * emulator. The loading half is the only part that touches Firestore.
 *
 * Two rules shape all of it:
 *
 *  - One bad document must never cost the user the other hundred. Anything
 *    that does not parse is skipped, not thrown.
 *  - Firestore being slow, down or over quota must never cost the user the
 *    core corpus. Every failure path returns what we already have.
 */

import {
  COMMUNITY_COLLECTION,
  getDb,
  isFirebaseConfigured,
} from '@/lib/firebase';
import {
  isCountryCode,
  isGenre,
  isIndustry,
  isLanguageCode,
  isTag,
  type CountryCode,
  type Genre,
  type Industry,
  type LanguageCode,
  type Tag,
} from '@/lib/taxonomy';
import { normalise } from '@/lib/search';
import type { Movie } from '@/types/movie';

/** Community ids are `community-` plus the Firestore document id, forever. */
export const COMMUNITY_ID_PREFIX = 'community-';

export const communityId = (docId: string): string =>
  `${COMMUNITY_ID_PREFIX}${docId}`;

/** How long a fetched list is reused before going back to Firestore. */
export const CACHE_TTL_MS = 60 * 60 * 1000;

export const CACHE_KEY = 'moviesuggestion.community.v1';

/** Limits a community submission is held to. Core movies are held to more. */
export const SUBMISSION_LIMITS = {
  title: { min: 1, max: 120 },
  director: { max: 120 },
  year: { min: 1888 },
  genres: { min: 1, max: 3 },
  tags: { min: 3, max: 7 },
  countries: { min: 1, max: 4 },
  languages: { min: 1, max: 4 },
} as const;

/** The furthest ahead a year may be: films are announced before they screen. */
export const YEAR_LOOKAHEAD = 1;

/**
 * How many years apart two films may be and still be the same film.
 *
 * It lives here rather than in submission.ts, which is where it is also
 * used, because merging needs it too and submission.ts already imports from
 * this file — the other direction would be a cycle.
 */
export const DUPLICATE_YEAR_SLACK = 1;

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * A list of known values, or undefined if the field is absent or unusable.
 *
 * Returns undefined rather than an empty list for an absent field, because
 * absent and empty mean different things here: "nobody said" versus "somebody
 * said none", and only the first is allowed.
 */
function codeList<T extends string>(
  value: unknown,
  guard: (v: string) => v is T,
  limits: { min: number; max: number },
): { ok: true; value?: T[] } | { ok: false } {
  if (value === undefined || value === null) return { ok: true };
  if (!Array.isArray(value)) return { ok: false };
  const codes = [...new Set(value)];
  if (!codes.every((v): v is T => typeof v === 'string' && guard(v))) {
    return { ok: false };
  }
  if (codes.length < limits.min || codes.length > limits.max) {
    return { ok: false };
  }
  return { ok: true, value: codes };
}

export interface ParseResult {
  movie: Movie | null;
  /** Why it was skipped, for the console. Never shown to a user. */
  reason?: string;
}

/**
 * Turn one Firestore document into a Movie, or explain why not.
 *
 * Deliberately stricter than the security rules. The rules are what stop a
 * stranger writing nonsense; this is what stops a document written before a
 * rules change, or edited by hand in the console, from reaching the UI. A
 * reviewer approving in the Firebase console can type anything into a field,
 * so "it got past the rules once" is not a guarantee about what is there now.
 */
export function parseCommunityMovie(
  docId: string,
  raw: unknown,
  now: Date = new Date(),
): ParseResult {
  const skip = (reason: string): ParseResult => ({ movie: null, reason });
  if (!docId) return skip('missing document id');
  if (!isPlainObject(raw)) return skip('document is not an object');

  const { title, year, director, genres, tags, source, status } = raw;

  if (typeof title !== 'string') return skip('title is not a string');
  const trimmedTitle = title.trim();
  if (
    trimmedTitle.length < SUBMISSION_LIMITS.title.min ||
    trimmedTitle.length > SUBMISSION_LIMITS.title.max
  ) {
    return skip('title is empty or too long');
  }

  if (typeof year !== 'number' || !Number.isInteger(year)) {
    return skip('year is not a whole number');
  }
  if (
    year < SUBMISSION_LIMITS.year.min ||
    year > now.getFullYear() + YEAR_LOOKAHEAD
  ) {
    return skip(`year ${year} is out of range`);
  }

  if (source !== 'community') return skip('source is not "community"');
  // Only approved movies are queried, but a document is never trusted to
  // describe itself honestly just because of where it was found.
  if (status !== 'approved') return skip('status is not "approved"');

  if (!Array.isArray(genres)) return skip('genres is not a list');
  const genreList = [...new Set(genres)];
  if (!genreList.every((g): g is Genre => typeof g === 'string' && isGenre(g))) {
    return skip('genres contains an unknown value');
  }
  if (
    genreList.length < SUBMISSION_LIMITS.genres.min ||
    genreList.length > SUBMISSION_LIMITS.genres.max
  ) {
    return skip(`genres has ${genreList.length} entries`);
  }

  if (!Array.isArray(tags)) return skip('tags is not a list');
  const tagList = [...new Set(tags)];
  if (!tagList.every((t): t is Tag => typeof t === 'string' && isTag(t))) {
    return skip('tags contains an unknown value');
  }
  if (
    tagList.length < SUBMISSION_LIMITS.tags.min ||
    tagList.length > SUBMISSION_LIMITS.tags.max
  ) {
    return skip(`tags has ${tagList.length} entries`);
  }

  const countries = codeList(raw.countries, isCountryCode, SUBMISSION_LIMITS.countries);
  if (!countries.ok) return skip('countries is unusable');
  const languages = codeList(raw.languages, isLanguageCode, SUBMISSION_LIMITS.languages);
  if (!languages.ok) return skip('languages is unusable');

  let industry: Industry | undefined;
  if (raw.industry !== undefined && raw.industry !== null) {
    if (typeof raw.industry !== 'string' || !isIndustry(raw.industry)) {
      return skip('industry is unknown');
    }
    industry = raw.industry;
  }

  let directorName: string | undefined;
  if (director !== undefined && director !== null) {
    if (typeof director !== 'string') return skip('director is not a string');
    const trimmed = director.trim();
    if (trimmed.length > SUBMISSION_LIMITS.director.max) {
      return skip('director is too long');
    }
    if (trimmed.length > 0) directorName = trimmed;
  }

  return {
    movie: {
      id: communityId(docId),
      title: trimmedTitle,
      year,
      ...(directorName ? { director: directorName } : {}),
      ...(countries.value ? { countries: countries.value } : {}),
      ...(industry ? { industry } : {}),
      ...(languages.value ? { languages: languages.value } : {}),
      genres: genreList,
      tags: tagList,
      source: 'community',
      status: 'approved',
    },
  };
}

export interface ParsedBatch {
  movies: Movie[];
  skipped: { id: string; reason: string }[];
}

/** Parse a whole query result, keeping what is usable. */
export function parseCommunityMovies(
  docs: readonly { id: string; data: unknown }[],
  now?: Date,
): ParsedBatch {
  const movies: Movie[] = [];
  const skipped: { id: string; reason: string }[] = [];
  for (const doc of docs) {
    const { movie, reason } = parseCommunityMovie(doc.id, doc.data, now);
    if (movie) movies.push(movie);
    else skipped.push({ id: doc.id, reason: reason ?? 'unknown' });
  }
  return { movies, skipped };
}

/* ------------------------------------------------------------------ cache */

interface CacheEnvelope {
  fetchedAt: number;
  movies: Movie[];
}

export const isCacheFresh = (
  envelope: CacheEnvelope,
  now: number = Date.now(),
): boolean =>
  Number.isFinite(envelope.fetchedAt) &&
  envelope.fetchedAt <= now &&
  now - envelope.fetchedAt < CACHE_TTL_MS;

/**
 * Read the cache. Returns null for anything unusable, including a cache
 * written by an older version of this code — the movies are re-parsed rather
 * than trusted, so a taxonomy change cannot resurrect a tag that no longer
 * exists.
 */
export function readCache(raw: string | null, now?: number): Movie[] | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;
    const { fetchedAt, movies } = parsed;
    if (typeof fetchedAt !== 'number' || !Array.isArray(movies)) return null;
    if (!isCacheFresh({ fetchedAt, movies: [] }, now)) return null;
    const revalidated = movies
      .map((m) =>
        isPlainObject(m) && typeof m.id === 'string'
          ? parseCommunityMovie(
              m.id.replace(COMMUNITY_ID_PREFIX, ''),
              m,
              now ? new Date(now) : undefined,
            ).movie
          : null,
      )
      .filter((m): m is Movie => m !== null);
    return revalidated;
  } catch {
    return null;
  }
}

/**
 * The cached community movies, read synchronously.
 *
 * Exported because the first paint needs them: a saved pick naming a
 * community film would otherwise be dropped as unknown during the restore
 * and then written back out, losing it. The cache is warm exactly when it
 * matters — the hour after someone has been using the site.
 */
export function readCachedCommunityMovies(): Movie[] {
  if (typeof window === 'undefined') return [];
  return loadFromStorage() ?? [];
}

function loadFromStorage(now?: number): Movie[] | null {
  try {
    return readCache(window.localStorage.getItem(CACHE_KEY), now);
  } catch {
    return null;
  }
}

function saveToStorage(movies: Movie[]): void {
  try {
    const envelope: CacheEnvelope = { fetchedAt: Date.now(), movies };
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(envelope));
  } catch {
    // A full or disabled localStorage is not a reason to fail the page.
  }
}

/* ----------------------------------------------------------------- loading */

/** Longer than this and we stop waiting and use what we have. */
export const FETCH_TIMEOUT_MS = 8000;

let inFlight: Promise<Movie[]> | null = null;

export interface LoadResult {
  movies: Movie[];
  /** Where they came from, for the status line and for tests. */
  from: 'cache' | 'network' | 'unavailable';
  skipped: number;
}

/**
 * Approved community movies, from cache if fresh and from Firestore if not.
 *
 * Never rejects. Never throws. The worst case returns an empty list, which
 * leaves the site running on the core corpus exactly as it did before this
 * stage existed.
 */
export async function loadCommunityMovies(): Promise<LoadResult> {
  if (typeof window === 'undefined') {
    return { movies: [], from: 'unavailable', skipped: 0 };
  }

  const cached = loadFromStorage();
  if (cached) return { movies: cached, from: 'cache', skipped: 0 };

  if (!isFirebaseConfigured()) {
    return { movies: [], from: 'unavailable', skipped: 0 };
  }

  // One fetch at a time: two components mounting together should not cost two
  // reads of the collection.
  if (!inFlight) {
    inFlight = fetchCommunityMovies().finally(() => {
      inFlight = null;
    });
  }

  try {
    const movies = await inFlight;
    return {
      movies,
      from: movies.length > 0 ? 'network' : 'unavailable',
      skipped: 0,
    };
  } catch {
    return { movies: [], from: 'unavailable', skipped: 0 };
  }
}

async function fetchCommunityMovies(): Promise<Movie[]> {
  const db = await getDb();
  if (!db) return [];

  try {
    const { collection, getDocs, query, where } = await import(
      'firebase/firestore'
    );

    // The rules allow reading approved documents only, so this `where` is not
    // merely a filter — a query without it is rejected outright.
    const q = query(
      collection(db, COMMUNITY_COLLECTION),
      where('status', '==', 'approved'),
    );

    const snapshot = await withTimeout(getDocs(q), FETCH_TIMEOUT_MS);
    const { movies, skipped } = parseCommunityMovies(
      snapshot.docs.map((d) => ({ id: d.id, data: d.data() })),
    );

    if (skipped.length > 0) {
      console.warn(
        `[community] skipped ${skipped.length} unusable document(s):`,
        skipped.map((s) => `${s.id}: ${s.reason}`).join('; '),
      );
    }

    saveToStorage(movies);
    return movies;
  } catch (error) {
    // Offline, over quota, rules rejected the query, project paused — all the
    // same from here: there are no community movies this time round.
    console.warn('[community] could not load community movies:', error);
    return [];
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`timed out after ${ms}ms`)),
      ms,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/* -------------------------------------------------------------- writing */

export type SubmitOutcome =
  | { ok: true; id: string }
  | { ok: false; reason: 'unconfigured' | 'rejected' | 'offline' };

/**
 * Write one submission. Never throws; the caller gets a reason instead.
 *
 * `createdAt` is `serverTimestamp()` rather than a client clock, and the
 * rules require exactly that — a submission cannot backdate itself to the top
 * of a reviewer's list, and a device with a wrong clock cannot write a film
 * dated 1970.
 */
export async function submitCommunityMovie(
  payload: object,
): Promise<SubmitOutcome> {
  const db = await getDb();
  if (!db) return { ok: false, reason: 'unconfigured' };

  try {
    const { addDoc, collection, serverTimestamp } = await import(
      'firebase/firestore'
    );
    const ref = await withTimeout(
      addDoc(collection(db, COMMUNITY_COLLECTION), {
        ...payload,
        createdAt: serverTimestamp(),
      }),
      FETCH_TIMEOUT_MS,
    );
    return { ok: true, id: ref.id };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    // permission-denied means the rules refused it, which is a bug in the
    // form rather than a network problem, and is worth saying differently.
    return {
      ok: false,
      reason: code.includes('permission-denied') ? 'rejected' : 'offline',
    };
  }
}

/**
 * Is this community film one the core corpus already has?
 *
 * Same normalised title, within a year either way, and a director that
 * either agrees or was never given. The year slack is the same one the
 * submission form warns on: a festival premiere against a general release is
 * the commonest disagreement about a film, and two entries for one film is
 * worse than one entry with an arguable year.
 *
 * A director that is present and different is enough to keep both. Films do
 * share a title and a year — remakes especially — and the director is the
 * one field that tells them apart. A missing director does not count as
 * disagreement, because "Not sure" is a thing a submitter is allowed to say.
 *
 * The comparison is on the whole normalised string, so a submitter who named
 * one of two co-directors does not match. That is the cautious way round:
 * failing to hide a duplicate shows one film twice, which is untidy, while
 * hiding the wrong film loses it entirely.
 */
function isSameFilm(core: Movie, community: Movie): boolean {
  if (normalise(core.title) !== normalise(community.title)) return false;
  if (Math.abs(core.year - community.year) > DUPLICATE_YEAR_SLACK) return false;
  if (!community.director) return true;
  if (!core.director) return false;
  return normalise(core.director) === normalise(community.director);
}

export interface MergeResult {
  /** Core first, then the community films that survived. */
  movies: Movie[];
  /**
   * Community ids that were hidden, each mapped to the core id standing in
   * for it, so a saved pick can be moved across rather than dropped.
   */
  superseded: ReadonlyMap<string, string>;
}

/**
 * Core first, then community: id collisions resolved to core, and a
 * community film the core corpus already holds hidden behind it.
 *
 * Hiding rather than deleting matters. The community document is still
 * there and still approved; it is only that showing a film twice, once with
 * a "Community added" stamp, makes the site look wrong and splits the
 * matcher's idf between two entries for one film.
 */
export function mergeCorpus(
  core: readonly Movie[],
  community: readonly Movie[],
): MergeResult {
  const seenIds = new Set(core.map((m) => m.id));
  const superseded = new Map<string, string>();
  const movies: Movie[] = [...core];

  for (const entry of community) {
    if (seenIds.has(entry.id)) continue;
    const match = core.find((c) => isSameFilm(c, entry));
    if (match) {
      superseded.set(entry.id, match.id);
      continue;
    }
    movies.push(entry);
  }

  return { movies, superseded };
}
