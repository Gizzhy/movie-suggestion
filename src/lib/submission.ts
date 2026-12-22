/**
 * Adding a movie: what the form holds, what counts as valid, and what counts
 * as a likely duplicate. Pure — no Firestore, no DOM.
 *
 * The rules in `firestore.rules` are the real gate; this is the same shape
 * stated once more so the user is told what is wrong before a write is
 * attempted rather than after one is rejected.
 */

import { normalise } from '@/lib/search';
import { SUBMISSION_LIMITS, YEAR_LOOKAHEAD } from '@/lib/community';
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
import type { Movie } from '@/types/movie';

/**
 * What the form holds while it is being filled in.
 *
 * Country, industry and language are `'unsure'` rather than empty, because a
 * blank select is ambiguous — it could mean "not answered yet" — and the
 * difference matters: "not sure" is a real answer that is stored as an
 * absence.
 */
export const UNSURE = 'unsure';
export type Unsure = typeof UNSURE;

export interface SubmissionDraft {
  title: string;
  /** As typed, so a half-entered year is not silently coerced to 0. */
  year: string;
  director: string;
  country: CountryCode | Unsure;
  industry: Industry | Unsure;
  language: LanguageCode | Unsure;
  genres: Genre[];
  tags: Tag[];
}

export const emptyDraft = (title = ''): SubmissionDraft => ({
  title,
  year: '',
  director: '',
  country: UNSURE,
  industry: UNSURE,
  language: UNSURE,
  genres: [],
  tags: [],
});

export type FieldName = keyof SubmissionDraft;

export type Errors = Partial<Record<FieldName, string>>;

/** What actually gets written. Absent fields are omitted, never null. */
export interface SubmissionPayload {
  title: string;
  year: number;
  director?: string;
  countries?: CountryCode[];
  industry?: Industry;
  languages?: LanguageCode[];
  genres: Genre[];
  tags: Tag[];
  source: 'community';
  status: 'pending';
}

export interface ValidationResult {
  errors: Errors;
  /** Present only when there are no errors. */
  payload?: SubmissionPayload;
}

/**
 * Check a draft and, if it is sound, produce exactly what will be written.
 *
 * Validation and payload-building are one function on purpose: two functions
 * would let the shape that was checked and the shape that is sent drift apart,
 * and the one that is sent is the one the rules will judge.
 */
export function validateDraft(
  draft: SubmissionDraft,
  now: Date = new Date(),
): ValidationResult {
  const errors: Errors = {};

  const title = draft.title.trim();
  if (title.length < SUBMISSION_LIMITS.title.min) {
    errors.title = 'A title is needed.';
  } else if (title.length > SUBMISSION_LIMITS.title.max) {
    errors.title = `Keep the title under ${SUBMISSION_LIMITS.title.max} characters.`;
  }

  const maxYear = now.getFullYear() + YEAR_LOOKAHEAD;
  const year = Number(draft.year.trim());
  if (!draft.year.trim()) {
    errors.year = 'A year is needed.';
  } else if (!Number.isInteger(year)) {
    errors.year = 'Use a four-digit year.';
  } else if (year < SUBMISSION_LIMITS.year.min || year > maxYear) {
    errors.year = `Year must be between ${SUBMISSION_LIMITS.year.min} and ${maxYear}.`;
  }

  const director = draft.director.trim();
  if (director.length > SUBMISSION_LIMITS.director.max) {
    errors.director = `Keep the director under ${SUBMISSION_LIMITS.director.max} characters.`;
  }

  const genres = [...new Set(draft.genres)].filter(isGenre);
  if (genres.length < SUBMISSION_LIMITS.genres.min) {
    errors.genres = 'Pick at least one genre.';
  } else if (genres.length > SUBMISSION_LIMITS.genres.max) {
    errors.genres = `Pick no more than ${SUBMISSION_LIMITS.genres.max} genres.`;
  }

  const tags = [...new Set(draft.tags)].filter(isTag);
  if (tags.length < SUBMISSION_LIMITS.tags.min) {
    errors.tags = `Pick at least ${SUBMISSION_LIMITS.tags.min} tags.`;
  } else if (tags.length > SUBMISSION_LIMITS.tags.max) {
    errors.tags = `Pick no more than ${SUBMISSION_LIMITS.tags.max} tags.`;
  }

  if (draft.country !== UNSURE && !isCountryCode(draft.country)) {
    errors.country = 'Choose a country from the list, or "Not sure".';
  }
  if (draft.industry !== UNSURE && !isIndustry(draft.industry)) {
    errors.industry = 'Choose an industry from the list, or "Not sure".';
  }
  if (draft.language !== UNSURE && !isLanguageCode(draft.language)) {
    errors.language = 'Choose a language from the list, or "Not sure".';
  }

  if (Object.keys(errors).length > 0) return { errors };

  return {
    errors,
    payload: {
      title,
      year,
      // "Not sure" is stored as an absence. Firestore is given no key at all
      // rather than a null, so a document never claims to know something it
      // does not, and the rules can test presence with `in`.
      ...(director ? { director } : {}),
      ...(draft.country !== UNSURE ? { countries: [draft.country] } : {}),
      ...(draft.industry !== UNSURE ? { industry: draft.industry } : {}),
      ...(draft.language !== UNSURE ? { languages: [draft.language] } : {}),
      genres,
      tags,
      source: 'community',
      status: 'pending',
    },
  };
}

/** How many years apart two films may be and still be the same film. */
export const DUPLICATE_YEAR_SLACK = 1;

/**
 * Films already in the corpus that this submission is probably one of.
 *
 * Normalised title match, within a year either way. The slack is there
 * because the single most common disagreement about a film is its year — a
 * festival premiere against a general release — and two entries for the same
 * film is worse than one entry with a year somebody wants to argue about.
 *
 * This only ever warns. A real pair of films can share a title and a year,
 * and the user is the one who knows which they meant.
 */
export function findLikelyDuplicates(
  draft: SubmissionDraft,
  corpus: readonly Movie[],
): Movie[] {
  const title = normalise(draft.title);
  if (!title) return [];
  // Number('') is 0, not NaN, so a blank year has to be checked as text
  // first — otherwise an unfilled field reads as the year zero and every
  // real film is "more than a year away" from it.
  const yearText = draft.year.trim();
  const year = Number(yearText);
  const haveYear = yearText !== '' && Number.isInteger(year);

  return corpus
    .filter((m) => normalise(m.title) === title)
    .filter(
      (m) => !haveYear || Math.abs(m.year - year) <= DUPLICATE_YEAR_SLACK,
    )
    .sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));
}
