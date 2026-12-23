import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EMPTY_SELECTION } from './match';
import { parseSelection, type KnownValues } from './storage';

const known: KnownValues = {
  movieIds: new Set(['parasite-2019', 'up-2009']),
  genres: new Set(['drama', 'comedy']),
  tags: new Set(['heist', 'grief']),
};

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

  it('drops a saved movie id that no longer exists, without error', () => {
    const out = parseSelection(
      { movieIds: ['parasite-2019', 'deleted-1999'], genres: [], tags: [] },
      known,
    );
    assert.deepEqual(out.movieIds, ['parasite-2019']);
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

  it('returns an empty selection when every saved id is gone', () => {
    const out = parseSelection(
      { movieIds: ['gone-1999'], genres: ['western'], tags: ['retired'] },
      known,
    );
    assert.deepEqual(out, EMPTY_SELECTION);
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

  it('still drops an alias that points somewhere unknown', () => {
    // An alias is not a licence to resurrect an id. If the target is not in
    // the corpus either, the pick goes the way of any other stale one.
    const dangling: KnownValues = {
      ...known,
      aliases: new Map([['community-gone', 'also-gone-1999']]),
    };
    assert.deepEqual(parseSelection({ movieIds: ['community-gone'] }, dangling), EMPTY_SELECTION);
  });

  it('behaves exactly as before when no aliases are given', () => {
    assert.deepEqual(
      parseSelection({ movieIds: ['community-parasite'] }, known),
      EMPTY_SELECTION,
    );
  });
});
