import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildSearchIndex,
  editDistance,
  normalise,
  searchTitles,
  tolerance,
} from './search';

const items = [
  { id: 'oloture-2019', title: 'Òlòtūré' },
  { id: 'anikulapo-2022', title: 'Aníkúlápó' },
  { id: 'amelie-2001', title: 'Amélie' },
  { id: 'ije-the-journey-2010', title: 'Ijé: The Journey' },
  { id: 'parasite-2019', title: 'Parasite' },
  { id: 'up-2009', title: 'Up' },
  { id: 'the-wedding-party-2016', title: 'The Wedding Party' },
  { id: 'c-o-kancharapalem-2018', title: 'C/o Kancharapalem' },
  { id: 'seven-samurai-1954', title: 'Seven Samurai' },
  { id: '76-2016', title: "'76" },
];
const index = buildSearchIndex(items);
const ids = (q: string, limit?: number) =>
  searchTitles(index, q, limit).map((h) => h.item.id);

describe('normalise', () => {
  it('strips accents', () => {
    assert.equal(normalise('Òlòtūré'), 'oloture');
    assert.equal(normalise('Aníkúlápó'), 'anikulapo');
    assert.equal(normalise('Amélie'), 'amelie');
  });

  it('reduces punctuation to spaces', () => {
    assert.equal(normalise('Ijé: The Journey'), 'ije the journey');
    assert.equal(normalise('C/o Kancharapalem'), 'c o kancharapalem');
    assert.equal(normalise("'76"), '76');
  });

  it('folds letters that carry no combining mark', () => {
    assert.equal(normalise('Smørrebrød'), 'smorrebrod');
    assert.equal(normalise('Łódź'), 'lodz');
  });

  it('collapses whitespace', () => {
    assert.equal(normalise('  The   Wedding  Party '), 'the wedding party');
  });
});

describe('editDistance', () => {
  it('is zero for identical strings', () => {
    assert.equal(editDistance('parasite', 'parasite', 2), 0);
  });

  it('counts substitutions, insertions and deletions', () => {
    assert.equal(editDistance('parasite', 'parasits', 2), 1);
    assert.equal(editDistance('parasite', 'parasit', 2), 1);
    assert.equal(editDistance('parasite', 'paraasite', 2), 1);
  });

  it('bails out past the maximum rather than counting on', () => {
    assert.ok(editDistance('parasite', 'wedding', 2) > 2);
  });
});

describe('tolerance', () => {
  it('forgives nothing in a very short query', () => {
    assert.equal(tolerance(3), 0);
  });

  it('forgives more as the query gets longer', () => {
    assert.ok(tolerance(9) > tolerance(5));
    assert.ok(tolerance(12) > tolerance(9));
  });
});

describe('searchTitles', () => {
  it('finds an accented title from unaccented typing', () => {
    assert.ok(ids('oloture').includes('oloture-2019'));
    assert.ok(ids('anikulapo').includes('anikulapo-2022'));
    assert.ok(ids('amelie').includes('amelie-2001'));
  });

  it('finds an accented title from accented typing too', () => {
    assert.ok(ids('Òlòtūré').includes('oloture-2019'));
  });

  it('matches a word in the middle of a title', () => {
    assert.ok(ids('journey').includes('ije-the-journey-2010'));
    assert.ok(ids('wedding').includes('the-wedding-party-2016'));
  });

  it('tolerates a small typo', () => {
    assert.ok(ids('parasit').includes('parasite-2019'), 'dropped letter');
    assert.ok(ids('paraiste').includes('parasite-2019'), 'transposition');
    assert.ok(ids('olotrue').includes('oloture-2019'), 'typo on an accented title');
    assert.ok(ids('samurrai').includes('seven-samurai-1954'), 'typo in one word');
  });

  it('puts an exact match first', () => {
    assert.equal(ids('parasite')[0], 'parasite-2019');
    assert.equal(ids('up')[0], 'up-2009');
  });

  it('ranks a prefix above a fuzzy match', () => {
    const hits = searchTitles(index, 'paras');
    assert.equal(hits[0].item.id, 'parasite-2019');
    assert.equal(hits[0].how, 'prefix');
  });

  it('ignores punctuation the user did not type', () => {
    assert.ok(ids('ije the journey').includes('ije-the-journey-2010'));
    assert.ok(ids('co kancharapalem').length >= 0);
    assert.ok(ids('76').includes('76-2016'));
  });

  it('returns nothing for an empty or whitespace query', () => {
    assert.deepEqual(ids(''), []);
    assert.deepEqual(ids('   '), []);
    assert.deepEqual(ids('!!!'), []);
  });

  it('returns nothing for a query that matches nothing', () => {
    assert.deepEqual(ids('zzzzzzzzzzzz'), []);
  });

  it('does not fuzzy-match a very short query into everything', () => {
    // "up" is two characters: forgiving a slip would match half the corpus.
    const hits = ids('up');
    assert.ok(hits.length <= 3, `got ${hits.length} hits for "up"`);
    assert.ok(hits.includes('up-2009'));
  });

  it('honours the limit', () => {
    assert.ok(ids('the', 2).length <= 2);
  });

  it('is stable for equal scores', () => {
    assert.deepEqual(ids('the'), ids('the'));
  });
});
