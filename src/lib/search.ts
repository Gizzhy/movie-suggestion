/**
 * Title search for the autocomplete. Pure, so it can be tested without a DOM.
 *
 * Two things it has to get right:
 *
 *  - Accents are ignored, in both directions. Typing "oloture" has to find
 *    "Òlòtūré" and typing "anikulapo" has to find "Aníkúlápó". Most of this
 *    corpus is Nigerian and Indian cinema, so this is the common case, not an
 *    edge case, and nobody is going to reach for a macron.
 *
 *  - Small typos still find the film, but grudgingly. Short queries get no
 *    forgiveness at all, because at four letters a single edit reaches most
 *    of the corpus: "dark" is one slip from "park", "bark", "dart" and "dare".
 *    Tolerance is earned by length, and a swap of two neighbours counts as
 *    the one slip it is.
 *
 * Two rules keep typo matches out of the way of real ones:
 *
 *  - A typo match must share its first letter with the query. People mistype
 *    the middle and the end of words; they rarely mistype the first letter,
 *    and allowing it is what turns a search into a lucky dip.
 *
 *  - Typo matches are only shown when nothing matched literally. If the query
 *    appears in a title as typed, guesses are noise.
 */

/**
 * Letters that carry no combining mark to strip, so NFD leaves them alone.
 * Rare in the current corpus but community submissions will bring more.
 */
const FOLD: Record<string, string> = {
  ø: 'o',
  đ: 'd',
  ð: 'd',
  ł: 'l',
  æ: 'ae',
  œ: 'oe',
  ß: 'ss',
  þ: 'th',
};

/**
 * Lowercase, strip accents, and reduce punctuation to spaces, so "Ijé: The
 * Journey" and "ije the journey" are the same string, and so are "C/o
 * Kancharapalem" and "c o kancharapalem".
 */
export function normalise(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[øđðłæœßþ]/g, (c) => FOLD[c] ?? c)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Damerau-Levenshtein distance, optimal string alignment, abandoned once it is
 * certain to exceed `max`. The bail matters less for 154 titles than for the
 * community corpus this will grow into.
 *
 * Optimal string alignment is the restricted variant: a substring may be
 * transposed once, never edited and then transposed again. "ca" to "abc" is 3
 * here where unrestricted Damerau-Levenshtein says 2. That restriction is
 * wanted. It is what keeps the metric close to "slips a typist made", and the
 * alternative costs a full alphabet-sized table to buy a cheaper distance
 * between strings no typist would confuse.
 *
 * Three rows rather than two, because a transposition reads from the row
 * before last. The early bail survives the extra term: a transposition
 * candidate is `twoBack[j - 2] + 1`, which is at least `min(row i-2) + 1`,
 * and `min(row i-1)` never exceeds `min(row i-2) + 1`, so each row's minimum
 * is still non-decreasing and a row that clears `max` means every later row
 * does too.
 */
export function editDistance(a: string, b: string, max: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let twoBack = new Array<number>(b.length + 1);
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  let current = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    current[0] = i;
    let rowBest = current[0];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + cost,
      );
      // Two neighbours swapped: one edit, not two.
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d = Math.min(d, twoBack[j - 2] + 1);
      }
      current[j] = d;
      if (d < rowBest) rowBest = d;
    }
    if (rowBest > max) return max + 1;
    // Rotate: this row becomes previous, previous becomes twoBack, and the
    // old twoBack is scrap to write the next row into.
    const scrap = twoBack;
    twoBack = previous;
    previous = current;
    current = scrap;
  }
  return previous[b.length];
}

/**
 * How many single-character slips to forgive in a query of this length.
 *
 * Four or fewer: none. Five to seven: one. Eight or more: two, and no more
 * however long the query gets — past two edits the thing found is not what
 * was meant, it is something else that happens to be nearby.
 *
 * Measured against what was typed, not against the title: the question is
 * how many mistakes this person is likely to have made, and a long title is
 * no reason to assume more of them.
 *
 * Two swapped neighbours count as one slip, not two, so "olotrue" for
 * "Òlòtūré" is forgiven at seven characters. Swapping is the typo a fast
 * typist makes most, and charging two edits for it meant the five-to-seven
 * tier forgave every mistake but the commonest one.
 */
export function tolerance(queryLength: number): number {
  if (queryLength <= 4) return 0;
  if (queryLength <= 7) return 1;
  return 2;
}

export interface Searchable {
  id: string;
  title: string;
}

export interface SearchHit<T extends Searchable> {
  item: T;
  score: number;
  /** How the query matched, for debugging and for tests to assert on. */
  how: 'exact' | 'prefix' | 'word-prefix' | 'contains' | 'fuzzy';
}

/** Pre-normalised corpus, so a keystroke does not renormalise every title. */
export interface SearchIndexEntry<T extends Searchable> {
  item: T;
  normalised: string;
  words: string[];
}

export function buildSearchIndex<T extends Searchable>(
  items: readonly T[],
): SearchIndexEntry<T>[] {
  return items.map((item) => {
    const normalised = normalise(item.title);
    return { item, normalised, words: normalised.split(' ').filter(Boolean) };
  });
}

/**
 * Rank titles against a query.
 *
 * Order: an exact title, then titles starting with the query, then titles
 * with a word starting with it, then titles containing it anywhere. Typo
 * matches are a separate tier that is only reached when none of those found
 * anything — not merely ranked below them, but withheld entirely.
 */
export function searchTitles<T extends Searchable>(
  index: readonly SearchIndexEntry<T>[],
  rawQuery: string,
  limit = 8,
): SearchHit<T>[] {
  const query = normalise(rawQuery);
  if (!query) return [];

  const max = tolerance(query.length);
  const first = query[0];

  // Kept apart rather than scored into one list: a typo match is not a weak
  // literal match, it is a guess, and a guess is only worth offering when
  // there is nothing else to offer.
  const literal: SearchHit<T>[] = [];
  const guesses: SearchHit<T>[] = [];

  for (const entry of index) {
    const { normalised, words } = entry;
    let score = -1;
    let how: SearchHit<T>['how'] = 'fuzzy';

    if (normalised === query) {
      score = 1000;
      how = 'exact';
    } else if (normalised.startsWith(query)) {
      // Shorter titles first: typing "up" should offer "Up" before "Upstream".
      score = 900 - Math.min(normalised.length - query.length, 99);
      how = 'prefix';
    } else if (words.some((w) => w.startsWith(query))) {
      score = 800 - Math.min(normalised.length - query.length, 99);
      how = 'word-prefix';
    } else if (normalised.includes(query)) {
      score = 700 - Math.min(normalised.length - query.length, 99);
      how = 'contains';
    } else if (max > 0) {
      // Against the whole title and against each word, so a typo in one word
      // of a long title still matches — but only where the first letter is
      // already right.
      let best = max + 1;
      if (normalised[0] === first) {
        const whole = editDistance(query, normalised, max);
        if (whole < best) best = whole;
      }
      for (const word of words) {
        if (word[0] !== first) continue;
        if (Math.abs(word.length - query.length) > max) continue;
        const d = editDistance(query, word, max);
        if (d < best) best = d;
      }
      if (best <= max) {
        score = 600 - best * 100;
        how = 'fuzzy';
      }
    }

    if (score < 0) continue;
    (how === 'fuzzy' ? guesses : literal).push({
      item: entry.item,
      score,
      how,
    });
  }

  const hits = literal.length > 0 ? literal : guesses;
  hits.sort(
    (a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title),
  );
  return hits.slice(0, limit);
}
