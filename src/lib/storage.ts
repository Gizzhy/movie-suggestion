/**
 * Persisting the user's picks.
 *
 * The parsing is separated from the browser API so it can be tested without a
 * DOM, and because the interesting behaviour is all in the parsing: a stored
 * selection can outlive the data it refers to.
 *
 * Genres and tags come from fixed lists, so one that is no longer in the list
 * is genuinely gone and is dropped.
 *
 * A movie id is different, and is never dropped. The corpus is not fully
 * known at the moment this runs: core films are there immediately, community
 * films arrive from Firestore afterwards, and the cache that would have
 * bridged the gap may be empty, an hour stale, or unreadable. An id that
 * cannot be resolved right now is far more likely to be a community film
 * that has not loaded yet than a film that no longer exists — and the cost
 * of being wrong is asymmetric. Keeping an id that never resolves costs a
 * few bytes nobody sees; dropping one costs somebody their pick, silently
 * and permanently, because the next save writes the shortened list back.
 *
 * So unknown ids are kept in storage and hidden from the page until the
 * corpus can account for them. See `resolvedAgainst`.
 */

import { EMPTY_SELECTION, type Selection } from '@/lib/match';
import type { Genre, Tag } from '@/lib/taxonomy';

export const STORAGE_KEY = 'moviesuggestion.selection.v1';

export interface KnownValues {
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

/** Values from a fixed list: anything no longer in the list is gone. */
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

/** Movie ids: every string kept, aliases followed, duplicates collapsed. */
const movieIdsIn = (
  value: unknown,
  aliases?: ReadonlyMap<string, string>,
): string[] => {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string' || entry === '') continue;
    const id = aliases?.get(entry) ?? entry;
    // A pick can arrive twice when one id is an alias of another already in
    // the list, so the dedupe has to happen after the mapping.
    if (out.includes(id)) continue;
    out.push(id);
  }
  return out;
};

/**
 * Turn whatever was in storage into a selection.
 *
 * Genres and tags are filtered to the fixed lists. Movie ids are kept
 * whatever the corpus currently says, for the reason at the top of this
 * file; `resolvedAgainst` is what decides which of them the page can show.
 */
export function parseSelection(raw: unknown, known: KnownValues): Selection {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return EMPTY_SELECTION;
  }
  const record = raw as Record<string, unknown>;
  return {
    movieIds: movieIdsIn(record.movieIds, known.aliases),
    genres: stringsIn(record.genres, known.genres) as Genre[],
    tags: stringsIn(record.tags, known.tags) as Tag[],
  };
}

/**
 * The part of a selection the corpus can actually account for.
 *
 * This is what the page shows and what the matcher is given. The stored
 * selection keeps the rest, so a community film that has not loaded yet is
 * invisible for a moment rather than lost for good.
 *
 * Returns the same object when every id resolves, so a caller can memoise
 * on it.
 */
export function resolvedAgainst(
  selection: Selection,
  known: ReadonlySet<string>,
): Selection {
  const movieIds = selection.movieIds.filter((id) => known.has(id));
  if (movieIds.length === selection.movieIds.length) return selection;
  return { ...selection, movieIds };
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
