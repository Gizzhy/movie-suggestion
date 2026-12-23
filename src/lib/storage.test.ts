import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EMPTY_SELECTION, type Selection } from './match';
import {
  applyAliases,
  parseSelection,
  resolvedAgainst,
  type KnownValues,
} from './storage';

const known: KnownValues = {
  genres: new Set(['drama', 'comedy']),
  tags: new Set(['heist', 'grief']),
};

/** The ids the corpus can account for in a given test. */
const corpus = (...ids: string[]) => new Set(ids);

describe('parseSelection', () => {
  it('keeps values that still exist', () => {
    const out = parseSelection(
      { movieIds: ['parasite-2019'], genres: ['drama'], tags: ['heist'] },
      known,
    );
    assert.deepEqual(out, {
      movieIds: ['parasite-2019'],
      genres: ['drama'],
      tags: ['heist'],
    });
  });

  it('keeps a saved movie id that nothing currently answers to', () => {
    // It used to be dropped here. That was the bug: "not in the corpus" and
    // "not in the corpus yet" are indistinguishable at this moment, and the
    // save that follows made the guess permanent.
    const out = parseSelection(
      { movieIds: ['parasite-2019', 'deleted-1999'], genres: [], tags: [] },
      known,
    );
    assert.deepEqual(out.movieIds, ['parasite-2019', 'deleted-1999']);
    // The page is what hides it, and it does so without error.
    assert.deepEqual(
      resolvedAgainst(out, corpus('parasite-2019')).movieIds,
      ['parasite-2019'],
    );
  });

  it('drops a genre or tag that has left the fixed lists', () => {
    const out = parseSelection(
      { movieIds: [], genres: ['drama', 'western'], tags: ['heist', 'retired'] },
      known,
    );
    assert.deepEqual(out.genres, ['drama']);
    assert.deepEqual(out.tags, ['heist']);
  });

  it('removes duplicates', () => {
    const out = parseSelection(
      { movieIds: ['up-2009', 'up-2009'], genres: [], tags: [] },
      known,
    );
    assert.deepEqual(out.movieIds, ['up-2009']);
  });

  it('ignores entries of the wrong type', () => {
    const out = parseSelection(
      { movieIds: ['up-2009', 42, null, {}], genres: [], tags: [] },
      known,
    );
    assert.deepEqual(out.movieIds, ['up-2009']);
  });

  it('survives a missing, misshapen or non-object payload', () => {
    assert.deepEqual(parseSelection(null, known), EMPTY_SELECTION);
    assert.deepEqual(parseSelection('nonsense', known), EMPTY_SELECTION);
    assert.deepEqual(parseSelection([1, 2, 3], known), EMPTY_SELECTION);
    assert.deepEqual(parseSelection({}, known), EMPTY_SELECTION);
    assert.deepEqual(
      parseSelection({ movieIds: 'not-an-array' }, known),
      EMPTY_SELECTION,
    );
  });

  it('drops genres and tags that have left the fixed lists', () => {
    const out = parseSelection(
      { movieIds: [], genres: ['western'], tags: ['retired'] },
      known,
    );
    assert.deepEqual(out, EMPTY_SELECTION);
  });

  it('keeps a movie id the corpus cannot account for', () => {
    // The corpus is not fully known when this runs. An id that does not
    // resolve is far more likely to be a community film still in flight
    // than a film that no longer exists, and dropping it would be
    // permanent: the next save writes the shortened list back.
    const out = parseSelection({ movieIds: ['community-abc'] }, known);
    assert.deepEqual(out.movieIds, ['community-abc']);
  });

  it('keeps unknown ids in the order they were saved', () => {
    const out = parseSelection(
      { movieIds: ['community-abc', 'parasite-2019', 'community-def'] },
      known,
    );
    assert.deepEqual(out.movieIds, [
      'community-abc',
      'parasite-2019',
      'community-def',
    ]);
  });

  it('still refuses entries that are not usable ids at all', () => {
    const out = parseSelection(
      { movieIds: ['up-2009', 42, null, {}, '', 'up-2009'] },
      known,
    );
    assert.deepEqual(out.movieIds, ['up-2009']);
  });
});

describe('resolvedAgainst', () => {
  const saved: Selection = {
    movieIds: ['parasite-2019', 'community-abc', 'up-2009'],
    genres: [],
    tags: [],
  };

  it('hides the ids the corpus cannot account for', () => {
    const out = resolvedAgainst(saved, corpus('parasite-2019', 'up-2009'));
    assert.deepEqual(out.movieIds, ['parasite-2019', 'up-2009']);
  });

  it('brings a pick back when the corpus grows to include it', () => {
    // This is the community load arriving. Nothing was re-read from
    // storage; the same saved selection simply resolves further.
    const out = resolvedAgainst(
      saved,
      corpus('parasite-2019', 'community-abc', 'up-2009'),
    );
    assert.deepEqual(out.movieIds, saved.movieIds);
  });

  it('hands back the very same object when everything resolves', () => {
    // So a caller can memoise on it without re-rendering for nothing.
    const all = corpus('parasite-2019', 'community-abc', 'up-2009');
    assert.equal(resolvedAgainst(saved, all), saved);
  });

  it('resolves to nothing when the corpus is empty, without throwing', () => {
    const out = resolvedAgainst(saved, corpus());
    assert.deepEqual(out.movieIds, []);
  });

  it('leaves genres and tags alone', () => {
    const withTaste: Selection = {
      ...saved,
      genres: ['drama'] as Selection['genres'],
      tags: ['heist'] as Selection['tags'],
    };
    const out = resolvedAgainst(withTaste, corpus());
    assert.deepEqual(out.genres, ['drama']);
    assert.deepEqual(out.tags, ['heist']);
  });
});

describe('a pick on a community film survives the round trip', () => {
  /**
   * The bug this covers: cache empty or expired, so the restore cannot
   * resolve the id, so it was dropped, so the save wrote the shortened list
   * back and the pick was gone before Firestore ever answered.
   */
  const stored = { movieIds: ['community-abc', 'up-2009'], genres: [], tags: [] };

  it('survives a cold start with no community data at all', () => {
    const parsed = parseSelection(stored, known);
    // What gets saved still has both.
    assert.deepEqual(parsed.movieIds, ['community-abc', 'up-2009']);
    // What the page shows has only the one it can resolve.
    assert.deepEqual(resolvedAgainst(parsed, corpus('up-2009')).movieIds, [
      'up-2009',
    ]);
  });

  it('comes back in full once the community movies load', () => {
    const parsed = parseSelection(stored, known);
    const after = resolvedAgainst(parsed, corpus('up-2009', 'community-abc'));
    assert.deepEqual(after.movieIds, ['community-abc', 'up-2009']);
  });

  it('survives even when the film is also superseded later', () => {
    const parsed = parseSelection(stored, known);
    const aliased = applyAliases(
      parsed,
      new Map([['community-abc', 'parasite-2019']]),
    );
    assert.deepEqual(
      resolvedAgainst(aliased, corpus('up-2009', 'parasite-2019')).movieIds,
      ['parasite-2019', 'up-2009'],
    );
  });
});

describe('parseSelection: picks on a superseded id', () => {
  /**
   * A community film can be hidden behind a core one the corpus turned out
   * to already have. Someone who picked it before that happened has a saved
   * id that is no longer in the corpus. Dropping it would be the obvious
   * reading and the wrong one: the film is not gone, it is the same film
   * under the core id.
   */
  const withAlias: KnownValues = {
    ...known,
    aliases: new Map([['community-parasite', 'parasite-2019']]),
  };

  it('moves the pick onto the film that replaced it', () => {
    const out = parseSelection({ movieIds: ['community-parasite'] }, withAlias);
    assert.deepEqual(out.movieIds, ['parasite-2019']);
  });

  it('does not list the film twice when both ids were saved', () => {
    const out = parseSelection(
      { movieIds: ['parasite-2019', 'community-parasite'] },
      withAlias,
    );
    assert.deepEqual(out.movieIds, ['parasite-2019']);
  });

  it('keeps the order, with the moved pick in its own place', () => {
    const out = parseSelection(
      { movieIds: ['community-parasite', 'up-2009'] },
      withAlias,
    );
    assert.deepEqual(out.movieIds, ['parasite-2019', 'up-2009']);
  });

  it('follows an alias even when the target has not loaded either', () => {
    // The alias is still the better id to hold: whenever that film does
    // resolve, the pick is already pointing at it.
    const dangling: KnownValues = {
      ...known,
      aliases: new Map([['community-gone', 'also-gone-1999']]),
    };
    const out = parseSelection({ movieIds: ['community-gone'] }, dangling);
    assert.deepEqual(out.movieIds, ['also-gone-1999']);
    assert.deepEqual(resolvedAgainst(out, corpus()).movieIds, []);
  });

  it('keeps the original id when no aliases are given', () => {
    const out = parseSelection({ movieIds: ['community-parasite'] }, known);
    assert.deepEqual(out.movieIds, ['community-parasite']);
  });
});
