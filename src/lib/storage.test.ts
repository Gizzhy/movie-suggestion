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
