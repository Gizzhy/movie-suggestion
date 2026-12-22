/**
 * Persisting the user's picks.
 *
 * The parsing is separated from the browser API so it can be tested without a
 * DOM, and because the interesting behaviour is all in the parsing: a stored
 * selection can outlive the data it refers to. A movie can be renamed, pulled,
 * or have its id changed before launch; a tag can leave the fixed lists. None
 * of that should greet someone with an error — the stale parts are dropped and
 * the rest is kept.
 */

import { EMPTY_SELECTION, type Selection } from '@/lib/match';
import type { Genre, Tag } from '@/lib/taxonomy';

export const STORAGE_KEY = 'moviesuggestion.selection.v1';

export interface KnownValues {
  movieIds: ReadonlySet<string>;
  genres: ReadonlySet<string>;
  tags: ReadonlySet<string>;
}

const stringsIn = (value: unknown, known: ReadonlySet<string>): string[] => {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string') continue;
    if (!known.has(entry)) continue;
    if (out.includes(entry)) continue;
    out.push(entry);
  }
  return out;
};

/**
 * Turn whatever was in storage into a usable selection, keeping only values
 * that still exist. Anything unrecognised is dropped silently.
 */
export function parseSelection(raw: unknown, known: KnownValues): Selection {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return EMPTY_SELECTION;
  }
  const record = raw as Record<string, unknown>;
  return {
    movieIds: stringsIn(record.movieIds, known.movieIds),
    genres: stringsIn(record.genres, known.genres) as Genre[],
    tags: stringsIn(record.tags, known.tags) as Tag[],
  };
}

/** Read the saved selection. Returns an empty one if anything is amiss. */
export function loadSelection(known: KnownValues): Selection {
  if (typeof window === 'undefined') return EMPTY_SELECTION;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_SELECTION;
    return parseSelection(JSON.parse(raw), known);
  } catch {
    // Unreadable storage, disabled storage, or malformed JSON. Start fresh
    // rather than fail: this is a preference, not data worth an error.
    return EMPTY_SELECTION;
  }
}

export function saveSelection(selection: Selection): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Private mode or a full quota. Losing the saved picks is survivable.
  }
}
