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
  /**
   * Ids that are no longer shown, each mapped to the one standing in for it.
   *
   * A community film the core corpus turned out to already have is hidden
   * behind the core entry. Someone who picked it before that happened has a
   * saved id pointing at a film that is no longer in the corpus, and the
   * plain reading of that is "this film is gone, drop it". It is not gone;
   * it is the same film under a different id. Moving the pick across keeps
   * it, and keeps the matcher told something true.
   */
  aliases?: ReadonlyMap<string, string>;
}

const stringsIn = (
  value: unknown,
  known: ReadonlySet<string>,
  aliases?: ReadonlyMap<string, string>,
): string[] => {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string') continue;
    // Follow the alias before the known check, not after: a superseded id is
    // by definition not in the corpus any more, so checking first would drop
    // exactly the picks this is meant to rescue.
    const id = aliases?.get(entry) ?? entry;
    if (!known.has(id)) continue;
    // A pick can arrive twice when one id is an alias of another already in
    // the list, so the dedupe has to happen after the mapping.
    if (out.includes(id)) continue;
    out.push(id);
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
    movieIds: stringsIn(record.movieIds, known.movieIds, known.aliases),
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

/**
 * Move any picks sitting on a superseded id onto the id that replaced it.
 *
 * `parseSelection` already does this for what comes out of storage, but the
 * list of superseded ids is not final at that moment: community films arrive
 * from the network after the restore has run, and one of them may be hidden
 * behind a core entry only then. This is the same correction applied to a
 * selection that is already in hand.
 *
 * Returns the very same object when there is nothing to move, so a caller
 * can memoise on it without re-rendering for no reason.
 */
export function applyAliases(
  selection: Selection,
  aliases: ReadonlyMap<string, string>,
): Selection {
  if (aliases.size === 0) return selection;
  let changed = false;
  const movieIds: string[] = [];
  for (const id of selection.movieIds) {
    const to = aliases.get(id) ?? id;
    if (to !== id) changed = true;
    if (movieIds.includes(to)) changed = true;
    else movieIds.push(to);
  }
  return changed ? { ...selection, movieIds } : selection;
}

export function saveSelection(selection: Selection): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Private mode or a full quota. Losing the saved picks is survivable.
  }
}
