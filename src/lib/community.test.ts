import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CACHE_TTL_MS,
  COMMUNITY_ID_PREFIX,
  mergeCorpus,
  parseCommunityMovie,
  parseCommunityMovies,
  readCache,
} from './community';
import type { Movie } from '@/types/movie';

const NOW = new Date('2026-06-01T00:00:00Z');

/** A document exactly as Firestore would hand it back. */
const doc = (over: Record<string, unknown> = {}) => ({
  title: 'A Community Film',
  year: 2021,
  genres: ['drama'],
  tags: ['grief', 'quiet', 'tender'],
  source: 'community',
  status: 'approved',
  ...over,
});

const parse = (over: Record<string, unknown> = {}, id = 'abc123') =>
  parseCommunityMovie(id, doc(over), NOW);

/** Asserts the document was skipped, and hands back the stated reason. */
function skipped(over: Record<string, unknown>, id = 'abc123'): string {
  const result = parseCommunityMovie(id, doc(over), NOW);
  assert.equal(result.movie, null, `expected ${JSON.stringify(over)} to be skipped`);
  return result.reason ?? '';
}

describe('parseCommunityMovie: what it accepts', () => {
  it('reads a minimal document', () => {
    const { movie } = parse();
    assert.ok(movie);
    assert.equal(movie.title, 'A Community Film');
    assert.equal(movie.year, 2021);
    assert.equal(movie.source, 'community');
    assert.equal(movie.status, 'approved');
    // The four optional fields are absent, not null and not empty.
    assert.equal('director' in movie, false);
    assert.equal('countries' in movie, false);
    assert.equal('industry' in movie, false);
    assert.equal('languages' in movie, false);
  });

  it('builds the permanent id from the document id', () => {
    const { movie } = parse({}, 'XyZ789');
    assert.equal(movie?.id, `${COMMUNITY_ID_PREFIX}XyZ789`);
  });

  it('reads every optional field when present', () => {
    const { movie } = parse({
      director: 'A Director',
      countries: ['NG', 'GB'],
      industry: 'nollywood',
      languages: ['en', 'yo'],
    });
    assert.equal(movie?.director, 'A Director');
    assert.deepEqual(movie?.countries, ['NG', 'GB']);
    assert.equal(movie?.industry, 'nollywood');
    assert.deepEqual(movie?.languages, ['en', 'yo']);
  });

  it('treats null the same as absent, for a field written by hand', () => {
    const { movie } = parse({
      director: null,
      countries: null,
      industry: null,
      languages: null,
    });
    assert.ok(movie);
    assert.equal('industry' in movie, false);
    assert.equal('countries' in movie, false);
  });

  it('trims the title and the director, and drops an empty director', () => {
    const { movie } = parse({ title: '  Spaced Out  ', director: '   ' });
    assert.equal(movie?.title, 'Spaced Out');
    assert.equal('director' in (movie as Movie), false);
  });

  it('removes duplicates from genres and tags', () => {
    const { movie } = parse({
      genres: ['drama', 'drama'],
      tags: ['grief', 'grief', 'quiet', 'tender'],
    });
    assert.deepEqual(movie?.genres, ['drama']);
    assert.deepEqual(movie?.tags, ['grief', 'quiet', 'tender']);
  });

  it('allows a year one ahead of now, for a film announced early', () => {
    assert.ok(parse({ year: NOW.getFullYear() + 1 }).movie);
  });
});

describe('parseCommunityMovie: what it skips', () => {
  it('skips anything that is not an object', () => {
    for (const raw of [null, undefined, 'a string', 42, []]) {
      assert.equal(parseCommunityMovie('id', raw, NOW).movie, null);
    }
  });

  it('skips a document with no id', () => {
    assert.equal(parseCommunityMovie('', doc(), NOW).movie, null);
  });

  it('skips a missing, empty, or overlong title', () => {
    assert.match(skipped({ title: undefined }), /title/);
    assert.match(skipped({ title: '   ' }), /title/);
    assert.match(skipped({ title: 'x'.repeat(121) }), /title/);
    assert.match(skipped({ title: 42 }), /title/);
  });

  it('skips a year that is not a whole number in range', () => {
    assert.match(skipped({ year: '2021' }), /year/);
    assert.match(skipped({ year: 2021.5 }), /year/);
    assert.match(skipped({ year: 1700 }), /year/);
    assert.match(skipped({ year: NOW.getFullYear() + 2 }), /year/);
  });

  it('skips a document that does not say it is community and approved', () => {
    assert.match(skipped({ source: 'core' }), /source/);
    assert.match(skipped({ status: 'pending' }), /status/);
    assert.match(skipped({ status: 'approved ' }), /status/);
  });

  it('does not trust a pending document just because the query found it', () => {
    // The rules only serve approved documents, but a parser that assumes the
    // server behaved has no answer when it did not.
    assert.equal(parse({ status: 'pending' }).movie, null);
  });

  it('skips unknown genres and tags rather than dropping them', () => {
    // Dropping would silently publish a film described as something it is
    // not; the whole document is held back instead.
    assert.match(skipped({ genres: ['western'] }), /genres/);
    assert.match(skipped({ tags: ['grief', 'quiet', 'spaceships'] }), /tags/);
  });

  it('skips lists of the wrong size', () => {
    assert.match(skipped({ genres: [] }), /genres/);
    assert.match(
      skipped({ genres: ['drama', 'crime', 'horror', 'thriller'] }),
      /genres/,
    );
    assert.match(skipped({ tags: ['grief', 'quiet'] }), /tags/);
    assert.match(
      skipped({
        tags: ['grief', 'quiet', 'tender', 'bleak', 'poverty', 'violent', 'tense', 'corruption'],
      }),
      /tags/,
    );
  });

  it('skips lists that are not lists', () => {
    assert.match(skipped({ genres: 'drama' }), /genres/);
    assert.match(skipped({ tags: { a: 1 } }), /tags/);
  });

  it('skips unknown optional values', () => {
    assert.match(skipped({ industry: 'ghollywood' }), /industry/);
    assert.match(skipped({ countries: ['XX'] }), /countries/);
    assert.match(skipped({ languages: ['klingon'] }), /languages/);
    assert.match(skipped({ countries: [] }), /countries/);
    assert.match(skipped({ director: 42 }), /director/);
  });
});

describe('parseCommunityMovies', () => {
  it('keeps the good ones and reports the rest', () => {
    const { movies, skipped: bad } = parseCommunityMovies(
      [
        { id: 'good-1', data: doc() },
        { id: 'bad-1', data: doc({ genres: ['western'] }) },
        { id: 'good-2', data: doc({ title: 'Another' }) },
        { id: 'bad-2', data: 'not an object' },
      ],
      NOW,
    );
    assert.deepEqual(
      movies.map((m) => m.id),
      ['community-good-1', 'community-good-2'],
    );
    assert.deepEqual(
      bad.map((b) => b.id),
      ['bad-1', 'bad-2'],
    );
    assert.ok(bad[0].reason.length > 0);
  });

  it('one broken document never costs the others', () => {
    const docs = Array.from({ length: 10 }, (_, i) => ({
      id: `d${i}`,
      data: i === 4 ? { nonsense: true } : doc(),
    }));
    assert.equal(parseCommunityMovies(docs, NOW).movies.length, 9);
  });
});

describe('readCache', () => {
  const now = NOW.getTime();
  const envelope = (over: Record<string, unknown> = {}) =>
    JSON.stringify({
      fetchedAt: now - 1000,
      movies: [{ ...doc(), id: 'community-abc' }],
      ...over,
    });

  it('returns the movies from a fresh cache', () => {
    const movies = readCache(envelope(), now);
    assert.equal(movies?.length, 1);
    assert.equal(movies?.[0].id, 'community-abc');
  });

  it('returns null for an empty, malformed or wrongly shaped cache', () => {
    assert.equal(readCache(null, now), null);
    assert.equal(readCache('', now), null);
    assert.equal(readCache('{oops', now), null);
    assert.equal(readCache('[]', now), null);
    assert.equal(readCache(JSON.stringify({ movies: [] }), now), null);
    assert.equal(readCache(JSON.stringify({ fetchedAt: now }), now), null);
  });

  it('returns null once the hour is up', () => {
    const stale = JSON.stringify({
      fetchedAt: now - CACHE_TTL_MS - 1,
      movies: [{ ...doc(), id: 'community-abc' }],
    });
    assert.equal(readCache(stale, now), null);
  });

  it('returns null for a cache stamped in the future', () => {
    // A clock that jumped would otherwise pin a stale list in place.
    const future = JSON.stringify({
      fetchedAt: now + 60_000,
      movies: [{ ...doc(), id: 'community-abc' }],
    });
    assert.equal(readCache(future, now), null);
  });

  it('re-checks the cached movies rather than trusting them', () => {
    // A tag removed from the taxonomy since the cache was written must not
    // come back to life just because it is in localStorage.
    const withDeadTag = JSON.stringify({
      fetchedAt: now - 1000,
      movies: [
        { ...doc(), id: 'community-ok' },
        { ...doc({ tags: ['grief', 'quiet', 'a-tag-we-deleted'] }), id: 'community-bad' },
      ],
    });
    const movies = readCache(withDeadTag, now);
    assert.deepEqual(movies?.map((m) => m.id), ['community-ok']);
  });
});

describe('mergeCorpus', () => {
  /** A core film. Core movies always carry a director. */
  const coreFilm = (over: Partial<Movie> = {}): Movie =>
    ({
      id: 'parasite-2019',
      title: 'Parasite',
      year: 2019,
      director: 'Bong Joon-ho',
      countries: ['KR'],
      industry: 'korean',
      languages: ['ko'],
      genres: ['drama'],
      tags: ['class-divide', 'tense', 'twist-ending'],
      source: 'core',
      status: 'approved',
      ...over,
    }) as Movie;

  /** A community film. Director, country, industry and language may be absent. */
  const communityFilm = (over: Partial<Movie> = {}): Movie =>
    ({
      id: 'community-x',
      title: 'A Community Film',
      year: 2021,
      genres: ['drama'],
      tags: ['grief', 'quiet', 'tender'],
      source: 'community',
      status: 'approved',
      ...over,
    }) as Movie;

  const core = [coreFilm()];

  it('puts core first and appends community', () => {
    const { movies } = mergeCorpus(core, [communityFilm()]);
    assert.deepEqual(
      movies.map((m) => m.id),
      ['parasite-2019', 'community-x'],
    );
  });

  it('lets core win an id collision', () => {
    const { movies } = mergeCorpus(core, [
      communityFilm({ id: 'parasite-2019' }),
    ]);
    assert.equal(movies.filter((m) => m.id === 'parasite-2019').length, 1);
    assert.equal(movies[0].source, 'core');
  });

  it('handles either side being empty', () => {
    assert.deepEqual(mergeCorpus([], []).movies, []);
    assert.equal(mergeCorpus(core, []).movies.length, 1);
    assert.equal(mergeCorpus([], [communityFilm()]).movies.length, 1);
  });

  it('hides a community film the core corpus already has', () => {
    const dupe = communityFilm({
      title: 'Parasite',
      year: 2019,
      director: 'Bong Joon-ho',
    });
    const { movies, superseded } = mergeCorpus(core, [dupe]);
    assert.deepEqual(
      movies.map((m) => m.id),
      ['parasite-2019'],
    );
    assert.equal(superseded.get('community-x'), 'parasite-2019');
  });

  it('hides it when the submitter did not give a director', () => {
    // "Not sure" is stored as an absent key, and an absence is not a
    // disagreement — it is the submitter declining to claim anything.
    const dupe = communityFilm({ title: 'Parasite', year: 2019 });
    const { movies, superseded } = mergeCorpus(core, [dupe]);
    assert.deepEqual(movies.map((m) => m.id), ['parasite-2019']);
    assert.equal(superseded.get('community-x'), 'parasite-2019');
  });

  it('keeps both when the director disagrees', () => {
    // Films do share a title and a year. The director is the field that
    // tells a remake from a duplicate.
    const other = communityFilm({
      title: 'Parasite',
      year: 2019,
      director: 'Someone Else',
    });
    const { movies, superseded } = mergeCorpus(core, [other]);
    assert.equal(movies.length, 2);
    assert.equal(superseded.size, 0);
  });

  it('allows a year either way, but not two', () => {
    for (const year of [2018, 2019, 2020]) {
      const { superseded } = mergeCorpus(core, [
        communityFilm({ title: 'Parasite', year }),
      ]);
      assert.equal(superseded.size, 1, `year ${year} should be the same film`);
    }
    for (const year of [2017, 2021]) {
      const { superseded } = mergeCorpus(core, [
        communityFilm({ title: 'Parasite', year }),
      ]);
      assert.equal(superseded.size, 0, `year ${year} should be a different film`);
    }
  });

  it('matches the title the way search does, not character by character', () => {
    const accented = [
      coreFilm({ id: 'oloture-2019', title: 'Òlòtūré', director: 'Kenneth Gyang' }),
    ];
    const { superseded } = mergeCorpus(accented, [
      communityFilm({ title: '  oloture ', year: 2019, director: 'KENNETH GYANG' }),
    ]);
    assert.equal(superseded.get('community-x'), 'oloture-2019');
  });

  it('does not hide a different film with a similar title', () => {
    const { superseded } = mergeCorpus(core, [
      communityFilm({ title: 'Parasites', year: 2019 }),
    ]);
    assert.equal(superseded.size, 0);
  });

  it('hides each duplicate separately and keeps the rest', () => {
    const { movies, superseded } = mergeCorpus(core, [
      communityFilm({ id: 'community-a', title: 'Parasite', year: 2019 }),
      communityFilm({ id: 'community-b', title: 'Something Else' }),
    ]);
    assert.deepEqual(
      movies.map((m) => m.id),
      ['parasite-2019', 'community-b'],
    );
    assert.equal(superseded.get('community-a'), 'parasite-2019');
    assert.equal(superseded.has('community-b'), false);
  });
});
