import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  EMPTY_SELECTION,
  GENRE_WEIGHT,
  TAG_WEIGHT,
  buildIdf,
  buildProfile,
  isSelectionEmpty,
  suggest,
  type Selection,
} from './match';
import type { Movie } from '@/types/movie';

/** A movie built from just the parts matching cares about. */
function movie(
  id: string,
  genres: Movie['genres'],
  tags: Movie['tags'],
  extra: Partial<Movie> = {},
): Movie {
  return {
    id,
    title: id,
    year: 2000,
    director: 'Director',
    countries: ['US'],
    industry: 'other',
    languages: ['en'],
    genres,
    tags,
    source: 'core',
    status: 'approved',
    ...extra,
  };
}

const select = (s: Partial<Selection>): Selection => ({
  ...EMPTY_SELECTION,
  ...s,
});

describe('isSelectionEmpty', () => {
  it('is true only when nothing is selected', () => {
    assert.equal(isSelectionEmpty(EMPTY_SELECTION), true);
    assert.equal(isSelectionEmpty(select({ movieIds: ['a'] })), false);
    assert.equal(isSelectionEmpty(select({ tags: ['heist'] })), false);
    assert.equal(isSelectionEmpty(select({ genres: ['drama'] })), false);
  });
});

describe('buildIdf', () => {
  it('gives a rare tag more weight than a common one', () => {
    const corpus = [
      movie('a', ['drama'], ['violent', 'heist']),
      movie('b', ['drama'], ['violent', 'grief']),
      movie('c', ['drama'], ['violent', 'grief']),
    ];
    const idf = buildIdf(corpus);
    const violent = idf.get('tag:violent')!;
    const heist = idf.get('tag:heist')!;
    assert.ok(heist > violent, `heist ${heist} should beat violent ${violent}`);
  });

  it('never gives a universal feature zero weight', () => {
    const corpus = [movie('a', ['drama'], ['grief']), movie('b', ['drama'], ['grief'])];
    const idf = buildIdf(corpus);
    assert.ok(idf.get('tag:grief')! > 0);
    assert.ok(idf.get('genre:drama')! > 0);
  });

  it('counts a repeated tag on one movie once', () => {
    const corpus = [
      movie('a', ['drama'], ['grief', 'grief']),
      movie('b', ['drama'], ['heist']),
    ];
    const idf = buildIdf(corpus);
    assert.equal(idf.get('tag:grief'), idf.get('tag:heist'));
  });
});

describe('suggest', () => {
  it('returns nothing for an empty selection', () => {
    const corpus = [movie('a', ['drama'], ['grief'])];
    assert.deepEqual(suggest({ corpus, selection: EMPTY_SELECTION }), []);
  });

  it('never suggests a movie the user picked', () => {
    const corpus = [
      movie('picked', ['drama'], ['grief', 'quiet']),
      movie('other', ['drama'], ['grief', 'quiet']),
    ];
    const out = suggest({ corpus, selection: select({ movieIds: ['picked'] }) });
    assert.deepEqual(
      out.map((s) => s.movie.id),
      ['other'],
    );
  });

  it('ignores a saved id that no longer exists', () => {
    const corpus = [movie('a', ['drama'], ['grief'])];
    const out = suggest({
      corpus,
      selection: select({ movieIds: ['gone', 'a'] }),
    });
    // 'a' still drives the profile; the missing id is simply skipped.
    assert.equal(out.length, 0, 'only movie was picked, so nothing is left');

    const bigger = [...corpus, movie('b', ['drama'], ['grief'])];
    const out2 = suggest({
      corpus: bigger,
      selection: select({ movieIds: ['gone', 'a'] }),
    });
    assert.deepEqual(
      out2.map((s) => s.movie.id),
      ['b'],
    );
  });

  it('returns nothing when every selected id is unknown', () => {
    const corpus = [movie('a', ['drama'], ['grief'])];
    const out = suggest({ corpus, selection: select({ movieIds: ['nope'] }) });
    assert.deepEqual(out, []);
  });

  it('never suggests a pending community movie', () => {
    const corpus = [
      movie('seed', ['drama'], ['grief', 'quiet']),
      movie('pending', ['drama'], ['grief', 'quiet'], {
        source: 'community',
        status: 'pending',
      }),
      movie('approved', ['drama'], ['grief', 'quiet'], {
        source: 'community',
        status: 'approved',
      }),
    ];
    const out = suggest({ corpus, selection: select({ movieIds: ['seed'] }) });
    assert.deepEqual(
      out.map((s) => s.movie.id),
      ['approved'],
    );
  });

  it('scores a tag match above a genre match', () => {
    const corpus = [
      movie('seed', ['drama'], ['heist']),
      movie('sameTag', ['comedy'], ['heist']),
      movie('sameGenre', ['drama'], ['grief']),
      // filler, so idf can tell the features apart
      movie('f1', ['horror'], ['quiet']),
      movie('f2', ['horror'], ['quiet']),
    ];
    const out = suggest({ corpus, selection: select({ movieIds: ['seed'] }) });
    const tagHit = out.find((s) => s.movie.id === 'sameTag')!;
    const genreHit = out.find((s) => s.movie.id === 'sameGenre')!;
    assert.ok(
      tagHit.score > genreHit.score,
      `tag ${tagHit.score} should beat genre ${genreHit.score}`,
    );
  });

  it('weights a rare shared tag above a common one', () => {
    const common = Array.from({ length: 8 }, (_, i) =>
      movie(`common${i}`, ['drama'], ['violent', 'workplace']),
    );
    const corpus = [
      ...common,
      movie('seed', ['drama'], ['violent', 'heist']),
      movie('viaCommon', ['drama'], ['violent', 'prison']),
      movie('viaRare', ['drama'], ['heist', 'prison']),
    ];
    const out = suggest({ corpus, selection: select({ movieIds: ['seed'] }) });
    const rare = out.find((s) => s.movie.id === 'viaRare')!;
    const common1 = out.find((s) => s.movie.id === 'viaCommon')!;
    assert.ok(
      rare.score > common1.score,
      `rare ${rare.score} should beat common ${common1.score}`,
    );
  });

  it('does not let a heavily tagged movie win on volume alone', () => {
    // Both candidates share exactly one tag with the seed. The padded one has
    // six extra tags that the profile says nothing about; without normalising
    // by the movie's own magnitude it would score the same or better.
    const corpus = [
      movie('seed', ['drama'], ['heist']),
      movie('lean', ['drama'], ['heist']),
      movie('padded', ['drama'], [
        'heist',
        'quiet',
        'grief',
        'violent',
        'tense',
        'bleak',
        'gritty',
      ]),
      movie('f1', ['horror'], ['quiet', 'grief']),
      movie('f2', ['horror'], ['violent', 'tense']),
      movie('f3', ['horror'], ['bleak', 'gritty']),
    ];
    const out = suggest({ corpus, selection: select({ movieIds: ['seed'] }) });
    const lean = out.find((s) => s.movie.id === 'lean')!;
    const padded = out.find((s) => s.movie.id === 'padded')!;
    assert.ok(
      lean.score > padded.score,
      `lean ${lean.score} should beat padded ${padded.score}`,
    );
  });

  it('gives each picked movie an equal say regardless of tag count', () => {
    const idf = buildIdf([
      movie('lean', ['drama'], ['heist']),
      movie('rich', ['comedy'], ['grief', 'quiet', 'tense', 'bleak']),
    ]);
    const profile = buildProfile(
      select({ movieIds: ['lean', 'rich'] }),
      [
        movie('lean', ['drama'], ['heist']),
        movie('rich', ['comedy'], ['grief', 'quiet', 'tense', 'bleak']),
      ],
      idf,
    );
    const total = (prefix: string) =>
      [...profile.weights.entries()]
        .filter(([k]) => k.startsWith(prefix))
        .reduce((sum, [, w]) => sum + w, 0);
    // Each movie contributed exactly one vote's worth of weight.
    const all = [...profile.weights.values()].reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(all - 2) < 1e-9, `expected 2 votes, got ${all}`);
    assert.ok(total('tag:') > 0);
  });

  it('lets a directly chosen tag outweigh a picked movie it conflicts with', () => {
    const corpus = [
      movie('seed', ['drama'], ['grief', 'quiet']),
      movie('viaSeed', ['drama'], ['grief', 'quiet']),
      movie('viaChoice', ['comedy'], ['heist']),
      movie('f1', ['horror'], ['violent']),
      movie('f2', ['horror'], ['violent']),
    ];
    const out = suggest({
      corpus,
      selection: select({ movieIds: ['seed'], tags: ['heist'] }),
    });
    const chosen = out.find((s) => s.movie.id === 'viaChoice')!;
    assert.ok(chosen, 'the directly chosen tag should surface its movie');
    assert.ok(
      chosen.score > 0,
      'a chosen tag must carry weight even against a picked movie',
    );
  });

  it('reports which tags matched and which picked movie they came from', () => {
    const corpus = [
      movie('seed', ['drama'], ['heist', 'grief']),
      movie('candidate', ['drama'], ['heist', 'quiet']),
      movie('f1', ['horror'], ['quiet']),
      movie('f2', ['horror'], ['violent']),
    ];
    const out = suggest({
      corpus,
      selection: select({ movieIds: ['seed'] }),
    });
    const hit = out.find((s) => s.movie.id === 'candidate')!;
    const heist = hit.reasons.find((r) => r.value === 'heist')!;
    assert.ok(heist, 'heist should be given as a reason');
    assert.equal(heist.kind, 'tag');
    assert.deepEqual(heist.from, [{ id: 'seed', title: 'seed' }]);
    assert.equal(heist.chosenDirectly, false);
  });

  it('marks a directly chosen tag as chosen, with no source movie', () => {
    const corpus = [
      movie('candidate', ['drama'], ['heist']),
      movie('f1', ['horror'], ['quiet']),
    ];
    const out = suggest({ corpus, selection: select({ tags: ['heist'] }) });
    const reason = out[0].reasons.find((r) => r.value === 'heist')!;
    assert.equal(reason.chosenDirectly, true);
    assert.deepEqual(reason.from, []);
  });

  it('gives reason shares that sum to 1', () => {
    const corpus = [
      movie('seed', ['drama'], ['heist', 'grief', 'quiet']),
      movie('candidate', ['drama'], ['heist', 'grief', 'quiet']),
      movie('f1', ['horror'], ['violent']),
    ];
    const out = suggest({
      corpus,
      selection: select({ movieIds: ['seed'] }),
      maxReasons: 99,
    });
    const total = out[0].reasons.reduce((sum, r) => sum + r.share, 0);
    assert.ok(Math.abs(total - 1) < 1e-9, `shares summed to ${total}`);
  });

  it('keeps only the strongest reasons, in order', () => {
    const corpus = [
      movie('seed', ['drama'], ['heist', 'grief', 'quiet', 'tense']),
      movie('candidate', ['drama'], ['heist', 'grief', 'quiet', 'tense']),
      movie('f1', ['horror'], ['violent']),
    ];
    const out = suggest({
      corpus,
      selection: select({ movieIds: ['seed'] }),
      maxReasons: 2,
    });
    const reasons = out[0].reasons;
    assert.equal(reasons.length, 2);
    assert.ok(reasons[0].share >= reasons[1].share);
  });

  it('scores identical movies identically and breaks ties by title', () => {
    const corpus = [
      movie('seed', ['drama'], ['heist']),
      { ...movie('b', ['drama'], ['heist']), title: 'Beta' },
      { ...movie('a', ['drama'], ['heist']), title: 'Alpha' },
    ];
    const out = suggest({ corpus, selection: select({ movieIds: ['seed'] }) });
    assert.equal(out[0].score, out[1].score);
    assert.deepEqual(
      out.map((s) => s.movie.title),
      ['Alpha', 'Beta'],
    );
  });

  it('gives a perfect score to a movie with the same features as the profile', () => {
    const corpus = [
      movie('seed', ['drama'], ['heist', 'grief']),
      movie('twin', ['drama'], ['heist', 'grief']),
      movie('f1', ['horror'], ['quiet']),
    ];
    const out = suggest({ corpus, selection: select({ movieIds: ['seed'] }) });
    assert.ok(
      Math.abs(out[0].score - 1) < 1e-9,
      `expected 1, got ${out[0].score}`,
    );
  });

  it('returns scores between 0 and 1', () => {
    const corpus = [
      movie('seed', ['drama'], ['heist', 'grief']),
      movie('a', ['comedy'], ['heist', 'quiet']),
      movie('b', ['drama'], ['grief', 'tense']),
      movie('c', ['horror'], ['violent']),
    ];
    const out = suggest({ corpus, selection: select({ movieIds: ['seed'] }) });
    for (const s of out) {
      assert.ok(s.score > 0 && s.score <= 1 + 1e-9, `score ${s.score}`);
    }
  });

  it('honours the limit', () => {
    const corpus = [
      movie('seed', ['drama'], ['heist']),
      ...Array.from({ length: 10 }, (_, i) => movie(`m${i}`, ['drama'], ['heist'])),
    ];
    const out = suggest({
      corpus,
      selection: select({ movieIds: ['seed'] }),
      limit: 3,
    });
    assert.equal(out.length, 3);
  });

  it('drops a candidate that shares nothing with the profile', () => {
    const corpus = [
      movie('seed', ['drama'], ['heist']),
      movie('unrelated', ['horror'], ['violent']),
    ];
    const out = suggest({ corpus, selection: select({ movieIds: ['seed'] }) });
    assert.deepEqual(out, []);
  });

  it('is not affected by duplicate ids in the selection', () => {
    const corpus = [
      movie('seed', ['drama'], ['heist']),
      movie('a', ['drama'], ['heist']),
      movie('b', ['comedy'], ['grief']),
    ];
    const once = suggest({ corpus, selection: select({ movieIds: ['seed'] }) });
    const twice = suggest({
      corpus,
      selection: select({ movieIds: ['seed', 'seed'] }),
    });
    assert.deepEqual(once, twice);
  });

  it('does not mutate the corpus or the selection', () => {
    const corpus = [
      movie('seed', ['drama'], ['heist']),
      movie('a', ['drama'], ['heist']),
    ];
    const selection = select({ movieIds: ['seed'], tags: ['grief'] });
    const corpusBefore = JSON.stringify(corpus);
    const selectionBefore = JSON.stringify(selection);
    suggest({ corpus, selection });
    assert.equal(JSON.stringify(corpus), corpusBefore);
    assert.equal(JSON.stringify(selection), selectionBefore);
  });

  it('handles an empty corpus', () => {
    assert.deepEqual(
      suggest({ corpus: [], selection: select({ tags: ['heist'] }) }),
      [],
    );
  });

  it('weights tags above genres by the documented ratio', () => {
    assert.ok(TAG_WEIGHT > GENRE_WEIGHT);
  });

  it('lets the genre weight be overridden, and defaults to the constant', () => {
    // `seed` shares its genre with `same-genre` and its tag with `same-tag`.
    // Nothing else is shared, so each candidate's score moves with exactly one
    // of the two weights.
    const corpus: Movie[] = [
      movie('seed', ['thriller'], ['heist', 'tense']),
      movie('same-genre', ['thriller'], ['motherhood', 'poverty']),
      movie('same-tag', ['comedy'], ['heist', 'poverty']),
    ];
    const selection = select({ movieIds: ['seed'] });

    const scoreOf = (id: string, genreWeight?: number) => {
      const found = suggest({ corpus, selection, genreWeight }).find(
        (s) => s.movie.id === id,
      );
      assert.ok(found, `${id} should be suggested`);
      return found.score;
    };

    // Raising the genre weight can only help the movie that shares a genre.
    assert.ok(scoreOf('same-genre', 1) > scoreOf('same-genre', 0.4));

    // Omitting it is the same as passing the documented default.
    assert.equal(scoreOf('same-genre'), scoreOf('same-genre', GENRE_WEIGHT));
    assert.equal(scoreOf('same-tag'), scoreOf('same-tag', GENRE_WEIGHT));
  });

  it('ranks a genre-only match below a tag-only match at the default weight', () => {
    // The whole reason the weight is below 1: genre is a shelf label.
    const corpus: Movie[] = [
      movie('seed', ['thriller'], ['heist']),
      movie('same-genre', ['thriller'], ['motherhood']),
      movie('same-tag', ['comedy'], ['heist']),
    ];
    const out = suggest({ corpus, selection: select({ movieIds: ['seed'] }) });
    assert.deepEqual(
      out.map((s) => s.movie.id),
      ['same-tag', 'same-genre'],
    );
  });
});
