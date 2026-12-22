import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  EMPTY_FILTERS,
  activeFilterCount,
  filterOptions,
  isFilterEmpty,
  matchesFilters,
  type Filters,
} from './filters';
import { suggest, type Selection } from './match';
import { buildTagFrequency, explain, listWords } from './reasons';
import { MIN_SCORE, MIN_SHARE_OF_BEST, chooseResults } from './results';
import type { Movie } from '@/types/movie';

function movie(
  id: string,
  over: Partial<Movie> = {},
): Movie {
  return {
    id,
    title: over.title ?? id,
    year: 2000,
    director: 'Someone',
    countries: ['NG'],
    industry: 'nollywood',
    languages: ['en'],
    genres: ['drama'],
    tags: ['grief', 'poverty', 'tender', 'quiet'],
    source: 'core',
    status: 'approved',
    ...over,
  };
}

const select = (over: Partial<Selection> = {}): Selection => ({
  movieIds: [],
  genres: [],
  tags: [],
  ...over,
});

const filters = (over: Partial<Filters> = {}): Filters => ({
  ...EMPTY_FILTERS,
  ...over,
});

describe('matchesFilters', () => {
  const m = movie('m', {
    industry: 'bollywood',
    countries: ['IN', 'GB'],
    languages: ['hi', 'ur'],
  });

  it('lets everything through when nothing is filtered', () => {
    assert.equal(matchesFilters(m, EMPTY_FILTERS), true);
    assert.equal(isFilterEmpty(EMPTY_FILTERS), true);
    assert.equal(activeFilterCount(EMPTY_FILTERS), 0);
  });

  it('is a union within one facet', () => {
    assert.equal(
      matchesFilters(m, filters({ industries: ['nollywood', 'bollywood'] })),
      true,
    );
    assert.equal(
      matchesFilters(m, filters({ industries: ['nollywood', 'korean'] })),
      false,
    );
  });

  it('matches a movie on any one of its countries or languages', () => {
    assert.equal(matchesFilters(m, filters({ countries: ['GB'] })), true);
    assert.equal(matchesFilters(m, filters({ languages: ['ur'] })), true);
    assert.equal(matchesFilters(m, filters({ countries: ['US'] })), false);
  });

  it('is an intersection across facets', () => {
    // Right industry, wrong language: both have to hold.
    assert.equal(
      matchesFilters(
        m,
        filters({ industries: ['bollywood'], languages: ['ta'] }),
      ),
      false,
    );
    assert.equal(
      matchesFilters(
        m,
        filters({ industries: ['bollywood'], languages: ['hi'] }),
      ),
      true,
    );
  });

  it('counts every active value, across facets', () => {
    assert.equal(
      activeFilterCount(
        filters({ industries: ['bollywood'], languages: ['hi', 'ur'] }),
      ),
      3,
    );
  });
});

describe('filterOptions', () => {
  const corpus = [
    movie('a', { industry: 'nollywood', languages: ['en', 'yo'] }),
    movie('b', { industry: 'nollywood', languages: ['en'] }),
    movie('c', { industry: 'korean', countries: ['KR'], languages: ['ko'] }),
  ];

  it('offers only values the corpus actually uses', () => {
    const options = filterOptions(corpus);
    assert.deepEqual(
      options.industries.map((o) => o.value),
      ['nollywood', 'korean'],
    );
    assert.deepEqual(
      options.languages.map((o) => o.value),
      ['en', 'ko', 'yo'],
    );
  });

  it('orders by how many movies carry the value, then by value', () => {
    const options = filterOptions(corpus);
    assert.deepEqual(options.industries, [
      { value: 'nollywood', count: 2 },
      { value: 'korean', count: 1 },
    ]);
    // ko and yo both have one; the tie breaks alphabetically, not by corpus
    // order, so the chips do not move around between builds.
    assert.deepEqual(options.languages[1], { value: 'ko', count: 1 });
  });

  it('counts a movie once per value even if it repeats it', () => {
    const [option] = filterOptions([
      movie('d', { languages: ['en', 'en'] }),
    ]).languages;
    assert.deepEqual(option, { value: 'en', count: 1 });
  });
});

describe('chooseResults', () => {
  /** Twelve near-identical films, so the ranking is long enough to cut. */
  const wide: Movie[] = [
    movie('seed', { tags: ['grief', 'poverty', 'tender', 'quiet'] }),
    ...Array.from({ length: 12 }, (_, i) =>
      movie(`m${i}`, {
        title: `M${String(i).padStart(2, '0')}`,
        tags: ['grief', 'poverty', 'tender', 'quiet'],
      }),
    ),
  ];

  it('splits into one feature and the rest, capped at ten', () => {
    const r = chooseResults({
      corpus: wide,
      selection: select({ movieIds: ['seed'] }),
      filters: EMPTY_FILTERS,
    });
    assert.equal(r.all.length, 10);
    assert.equal(r.rest.length, 9);
    assert.equal(r.feature?.movie.id, r.all[0].movie.id);
    assert.deepEqual(
      r.rest.map((s) => s.movie.id),
      r.all.slice(1).map((s) => s.movie.id),
    );
  });

  it('shows fewer rather than padding with poor matches', () => {
    const corpus: Movie[] = [
      movie('seed', { tags: ['ghost-story', 'dreamlike', 'quiet', 'tender'] }),
      // Shares three of four: a real match.
      movie('close', { tags: ['ghost-story', 'dreamlike', 'quiet', 'heist'] }),
      // Shares one very common tag and nothing else.
      ...Array.from({ length: 15 }, (_, i) =>
        movie(`far${i}`, {
          genres: ['comedy'],
          tags: ['tender', 'wedding-chaos', 'rivalry', 'workplace'],
        }),
      ),
    ];
    const r = chooseResults({
      corpus,
      selection: select({ movieIds: ['seed'] }),
      filters: EMPTY_FILTERS,
    });
    assert.equal(r.feature?.movie.id, 'close');
    assert.ok(r.all.length < 10, `expected a short list, got ${r.all.length}`);
    for (const s of r.all) {
      assert.ok(s.score >= MIN_SCORE);
      assert.ok(s.score >= r.all[0].score * MIN_SHARE_OF_BEST);
    }
  });

  it('never returns a movie the user has watched', () => {
    const r = chooseResults({
      corpus: wide,
      selection: select({ movieIds: ['seed', 'm0'] }),
      filters: EMPTY_FILTERS,
    });
    const ids = r.all.map((s) => s.movie.id);
    assert.ok(!ids.includes('seed'));
    assert.ok(!ids.includes('m0'));
  });

  it('brings the next suggestion in when one is marked seen', () => {
    // "Already seen it" adds the film to the watched list, so this is the same
    // call with one more picked id — not a separate dismissal list.
    const before = chooseResults({
      corpus: wide,
      selection: select({ movieIds: ['seed'] }),
      filters: EMPTY_FILTERS,
    });
    const dropped = before.feature!.movie.id;
    const after = chooseResults({
      corpus: wide,
      selection: select({ movieIds: ['seed', dropped] }),
      filters: EMPTY_FILTERS,
    });
    assert.ok(!after.all.some((s) => s.movie.id === dropped));
    // The list closes up rather than losing a slot, and the one that was next
    // is the one that moves up.
    assert.equal(after.all.length, before.all.length);
    assert.equal(after.feature?.movie.id, before.rest[0].movie.id);
  });

  it('applies filters before choosing the ten', () => {
    const corpus: Movie[] = [
      movie('seed'),
      ...Array.from({ length: 12 }, (_, i) =>
        movie(`ng${i}`, { title: `NG${i}`, industry: 'nollywood' }),
      ),
      movie('kr', { title: 'KR', industry: 'korean', countries: ['KR'] }),
    ];
    // Without the filter the Korean film is pushed out of the ten by the
    // twelve Nigerian ones; with it, it is the only candidate left.
    const open = chooseResults({
      corpus,
      selection: select({ movieIds: ['seed'] }),
      filters: EMPTY_FILTERS,
    });
    assert.equal(open.all.length, 10);

    const narrowed = chooseResults({
      corpus,
      selection: select({ movieIds: ['seed'] }),
      filters: filters({ industries: ['korean'] }),
    });
    assert.deepEqual(
      narrowed.all.map((s) => s.movie.id),
      ['kr'],
    );
  });

  it('does not let a filter change any score', () => {
    // The rule in CLAUDE.md: filters narrow who is eligible and never affect
    // the score. If filters were applied by shrinking the corpus, idf would
    // move with them and this would fail.
    const corpus: Movie[] = [
      movie('seed'),
      movie('a', { industry: 'nollywood' }),
      movie('b', { industry: 'korean', countries: ['KR'] }),
      ...Array.from({ length: 8 }, (_, i) =>
        movie(`pad${i}`, { industry: 'hollywood', countries: ['US'] }),
      ),
    ];
    const selection = select({ movieIds: ['seed'] });
    const scoreOf = (f: Filters, id: string) =>
      chooseResults({ corpus, selection, filters: f }).all.find(
        (s) => s.movie.id === id,
      )?.score;

    assert.equal(
      scoreOf(EMPTY_FILTERS, 'a'),
      scoreOf(filters({ industries: ['nollywood'] }), 'a'),
    );
    assert.equal(
      scoreOf(EMPTY_FILTERS, 'b'),
      scoreOf(filters({ countries: ['KR'] }), 'b'),
    );
  });

  it('says when the filters are what emptied the page', () => {
    const corpus: Movie[] = [
      movie('seed'),
      movie('a', { industry: 'nollywood' }),
      movie('kr', {
        industry: 'korean',
        countries: ['KR'],
        genres: ['comedy'],
        tags: ['wedding-chaos', 'rivalry', 'workplace', 'satirical'],
      }),
    ];
    const selection = select({ movieIds: ['seed'] });

    const blocked = chooseResults({
      corpus,
      selection,
      filters: filters({ industries: ['korean'] }),
    });
    assert.equal(blocked.all.length, 0);
    assert.equal(blocked.emptiedByFilters, true);
    assert.equal(blocked.eligibleCount, 1);

    // Nothing matched and nothing was filtered: that is a picks problem, not a
    // filters problem, and the page says something different.
    const barren = chooseResults({
      corpus: [movie('seed'), corpus[2]],
      selection,
      filters: EMPTY_FILTERS,
    });
    assert.equal(barren.all.length, 0);
    assert.equal(barren.emptiedByFilters, false);
  });

  it('returns nothing at all for an empty selection', () => {
    const r = chooseResults({
      corpus: wide,
      selection: select(),
      filters: EMPTY_FILTERS,
    });
    assert.equal(r.feature, null);
    assert.deepEqual(r.all, []);
    assert.equal(r.emptiedByFilters, false);
  });
});

describe('explain', () => {
  const corpus: Movie[] = [
    movie('seed', {
      title: 'Seed',
      tags: ['big-city', 'ghost-story', 'grief', 'poverty'],
    }),
    movie('match', {
      title: 'Match',
      tags: ['big-city', 'ghost-story', 'grief', 'poverty'],
    }),
    // Padding, so `grief` and `poverty` are common and `ghost-story` is rare.
    ...Array.from({ length: 20 }, (_, i) =>
      movie(`pad${i}`, { tags: ['grief', 'poverty', 'tender', 'quiet'] }),
    ),
  ];
  const frequency = buildTagFrequency(corpus);

  const only = (selection: Selection, id: string) => {
    const found = suggest({ corpus, selection, maxReasons: 6 }).find(
      (s) => s.movie.id === id,
    );
    assert.ok(found, `${id} should be suggested`);
    return explain(found, frequency);
  };

  it('never names big-city, however much it contributed', () => {
    const e = only(select({ movieIds: ['seed'] }), 'match');
    assert.ok(!e.features.includes('a big city'));
    assert.ok(!e.sentence.includes('big city'));
  });

  it('names the rarest shared tags first', () => {
    const e = only(select({ movieIds: ['seed'] }), 'match');
    assert.equal(e.features[0], 'a ghost story');
    assert.ok(e.features.length <= 3);
  });

  it('credits the picked film the tags came from', () => {
    const e = only(select({ movieIds: ['seed'] }), 'match');
    assert.equal(e.lead, 'Because you liked Seed');
    assert.ok(e.sentence.startsWith('Because you liked Seed: a ghost story'));
  });

  it('says you asked for it when the match came from chosen tags alone', () => {
    const e = only(select({ tags: ['ghost-story'] }), 'match');
    assert.equal(e.lead, 'Because you asked for');
    assert.ok(e.features.includes('a ghost story'));
  });

  it('prefers tags to genres, and falls back to a genre only if it must', () => {
    const genreOnly: Movie[] = [
      movie('seed', { genres: ['horror'], tags: ['ghost-story', 'tense', 'bleak', 'quiet'] }),
      movie('shelf', {
        title: 'Shelf',
        genres: ['horror'],
        tags: ['heist', 'rivalry', 'workplace', 'satirical'],
      }),
    ];
    const found = suggest({
      corpus: genreOnly,
      selection: select({ movieIds: ['seed'] }),
      maxReasons: 6,
    })[0];
    const e = explain(found, buildTagFrequency(genreOnly));
    assert.deepEqual(e.features, ['horror']);
  });
});

describe('listWords', () => {
  it('reads as a sentence at every length', () => {
    assert.equal(listWords([]), '');
    assert.equal(listWords(['one']), 'one');
    assert.equal(listWords(['one', 'two']), 'one and two');
    assert.equal(listWords(['one', 'two', 'three']), 'one, two and three');
  });
});
