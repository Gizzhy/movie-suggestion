import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  UNSURE,
  emptyDraft,
  findLikelyDuplicates,
  validateDraft,
  type SubmissionDraft,
} from './submission';
import type { Movie } from '@/types/movie';

const NOW = new Date('2026-06-01T00:00:00Z');

const draft = (over: Partial<SubmissionDraft> = {}): SubmissionDraft => ({
  ...emptyDraft('A Film'),
  year: '2021',
  genres: ['drama'],
  tags: ['grief', 'quiet', 'tender'],
  ...over,
});

describe('validateDraft: a sound draft', () => {
  it('produces a payload that is pending and community', () => {
    const { errors, payload } = validateDraft(draft(), NOW);
    assert.deepEqual(errors, {});
    assert.equal(payload?.source, 'community');
    assert.equal(payload?.status, 'pending');
    assert.equal(payload?.year, 2021);
  });

  it('omits "Not sure" fields entirely rather than sending null', () => {
    // The rules test presence with `in`, so a null would be a stored value
    // claiming to be an answer. The key must not be there at all.
    const { payload } = validateDraft(draft(), NOW);
    assert.ok(payload);
    assert.equal('countries' in payload, false);
    assert.equal('industry' in payload, false);
    assert.equal('languages' in payload, false);
    assert.equal('director' in payload, false);
    assert.deepEqual(Object.keys(payload).sort(), [
      'genres',
      'source',
      'status',
      'tags',
      'title',
      'year',
    ]);
  });

  it('wraps a single country and language as the lists Firestore stores', () => {
    const { payload } = validateDraft(
      draft({ country: 'NG', industry: 'nollywood', language: 'yo' }),
      NOW,
    );
    assert.deepEqual(payload?.countries, ['NG']);
    assert.deepEqual(payload?.languages, ['yo']);
    assert.equal(payload?.industry, 'nollywood');
  });

  it('trims the title and the director', () => {
    const { payload } = validateDraft(
      draft({ title: '  Padded  ', director: '  A Director  ' }),
      NOW,
    );
    assert.equal(payload?.title, 'Padded');
    assert.equal(payload?.director, 'A Director');
  });

  it('removes duplicate genres and tags', () => {
    const { payload } = validateDraft(
      draft({ genres: ['drama', 'drama'], tags: ['grief', 'grief', 'quiet', 'tender'] }),
      NOW,
    );
    assert.deepEqual(payload?.genres, ['drama']);
    assert.deepEqual(payload?.tags, ['grief', 'quiet', 'tender']);
  });
});

describe('validateDraft: what it refuses', () => {
  const failOn = (over: Partial<SubmissionDraft>, field: string) => {
    const { errors, payload } = validateDraft(draft(over), NOW);
    assert.equal(payload, undefined, `expected ${field} to fail`);
    assert.ok(
      (errors as Record<string, string>)[field],
      `expected an error on ${field}, got ${JSON.stringify(errors)}`,
    );
  };

  it('needs a title', () => {
    failOn({ title: '' }, 'title');
    failOn({ title: '    ' }, 'title');
    failOn({ title: 'x'.repeat(121) }, 'title');
  });

  it('needs a plausible year', () => {
    failOn({ year: '' }, 'year');
    failOn({ year: 'last Tuesday' }, 'year');
    failOn({ year: '1700' }, 'year');
    failOn({ year: '2021.5' }, 'year');
    failOn({ year: String(NOW.getFullYear() + 2) }, 'year');
  });

  it('accepts a year one ahead but not two', () => {
    assert.ok(validateDraft(draft({ year: String(NOW.getFullYear() + 1) }), NOW).payload);
    assert.equal(
      validateDraft(draft({ year: String(NOW.getFullYear() + 2) }), NOW).payload,
      undefined,
    );
  });

  it('holds the director to a length even though it is optional', () => {
    failOn({ director: 'x'.repeat(121) }, 'director');
  });

  it('needs between one and three genres', () => {
    failOn({ genres: [] }, 'genres');
    failOn({ genres: ['drama', 'crime', 'horror', 'thriller'] }, 'genres');
  });

  it('needs between three and seven tags', () => {
    failOn({ tags: ['grief', 'quiet'] }, 'tags');
    failOn(
      {
        tags: ['grief', 'quiet', 'tender', 'bleak', 'poverty', 'violent', 'tense', 'corruption'],
      },
      'tags',
    );
  });

  it('refuses a value that is not in the fixed lists', () => {
    failOn({ country: 'XX' as SubmissionDraft['country'] }, 'country');
    failOn({ industry: 'ghollywood' as SubmissionDraft['industry'] }, 'industry');
    failOn({ language: 'klingon' as SubmissionDraft['language'] }, 'language');
  });

  it('counts a genre only once when it was picked twice', () => {
    // Four entries, one of them a repeat, is three genres and allowed.
    assert.ok(
      validateDraft(draft({ genres: ['drama', 'crime', 'horror', 'drama'] }), NOW)
        .payload,
    );
  });

  it('reports every bad field at once, not just the first', () => {
    const { errors } = validateDraft(
      draft({ title: '', year: '', genres: [], tags: [] }),
      NOW,
    );
    assert.deepEqual(Object.keys(errors).sort(), ['genres', 'tags', 'title', 'year']);
  });

  it('treats "Not sure" as valid, not as missing', () => {
    const { errors } = validateDraft(
      draft({ country: UNSURE, industry: UNSURE, language: UNSURE }),
      NOW,
    );
    assert.deepEqual(errors, {});
  });
});

describe('findLikelyDuplicates', () => {
  const movie = (id: string, title: string, year: number): Movie => ({
    id,
    title,
    year,
    genres: ['drama'],
    tags: ['grief', 'quiet', 'tender'],
    source: 'core',
    status: 'approved',
  });

  const corpus = [
    movie('oloture-2019', 'Òlòtūré', 2019),
    movie('queen-2013', 'Queen', 2013),
    movie('the-wailing-2016', 'The Wailing', 2016),
    movie('up-2009', 'Up', 2009),
  ];

  it('finds the same title in the same year', () => {
    const found = findLikelyDuplicates(draft({ title: 'Queen', year: '2013' }), corpus);
    assert.deepEqual(found.map((m) => m.id), ['queen-2013']);
  });

  it('ignores accents and case, the way the search does', () => {
    const found = findLikelyDuplicates(draft({ title: 'oloture', year: '2019' }), corpus);
    assert.deepEqual(found.map((m) => m.id), ['oloture-2019']);
  });

  it('allows a year either way, because premieres and releases disagree', () => {
    for (const year of ['2012', '2013', '2014']) {
      assert.equal(
        findLikelyDuplicates(draft({ title: 'Queen', year }), corpus).length,
        1,
        `expected a match at ${year}`,
      );
    }
  });

  it('stops at two years apart', () => {
    assert.deepEqual(findLikelyDuplicates(draft({ title: 'Queen', year: '2011' }), corpus), []);
    assert.deepEqual(findLikelyDuplicates(draft({ title: 'Queen', year: '2015' }), corpus), []);
  });

  it('does not match a different title', () => {
    assert.deepEqual(findLikelyDuplicates(draft({ title: 'Queens', year: '2013' }), corpus), []);
    assert.deepEqual(
      findLikelyDuplicates(draft({ title: 'The Wailing Woman', year: '2016' }), corpus),
      [],
    );
  });

  it('warns on title alone when the year has not been filled in yet', () => {
    const found = findLikelyDuplicates(draft({ title: 'Queen', year: '' }), corpus);
    assert.deepEqual(found.map((m) => m.id), ['queen-2013']);
  });

  it('finds nothing for an empty title', () => {
    assert.deepEqual(findLikelyDuplicates(draft({ title: '   ' }), corpus), []);
  });

  it('returns every candidate, oldest first', () => {
    const remakes = [
      movie('a', 'Twice Made', 2001),
      movie('b', 'Twice Made', 2002),
    ];
    assert.deepEqual(
      findLikelyDuplicates(draft({ title: 'Twice Made', year: '2002' }), remakes)
        .map((m) => m.id),
      ['a', 'b'],
    );
  });
});
