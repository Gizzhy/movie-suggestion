/**
 * Sweeps GENRE_WEIGHT across ten selections to pick a value.
 *
 * The `expect` lists were written down before the benchmark was first run, and
 * are not edited to match whatever the engine happens to produce — otherwise
 * the benchmark measures nothing. They are what a person who knows this corpus
 * would be unsurprised to see in a top five, not an exhaustive right answer:
 * a weight that misses one is not necessarily wrong, but a weight that misses
 * many is.
 *
 * Run with `npm run benchmark`.
 */
import { suggest, type Selection } from '../src/lib/match';
import { MOVIES } from '../src/lib/movies';
import { INDUSTRY_LABELS } from '../src/lib/taxonomy';

const WEIGHTS = [0.4, 0.6, 0.8, 1.0];
const TOP = 5;

interface Case {
  name: string;
  selection: Selection;
  /** Written before the first run. Do not tune these to the output. */
  expect: string[];
}

const pick = (...movieIds: string[]): Selection => ({
  movieIds,
  genres: [],
  tags: [],
});

const CASES: Case[] = [
  {
    name: 'Nollywood comedy — The Wedding Party',
    selection: pick('the-wedding-party-2016'),
    expect: [
      'the-wedding-party-2-destination-dubai-2017',
      'chief-daddy-2018',
      'isoken-2017',
    ],
  },
  {
    name: 'Hollywood sci-fi — Interstellar',
    selection: pick('interstellar-2014'),
    expect: ['arrival-2016', 'jurassic-park-1993', 'ex-machina-2014'],
  },
  {
    name: 'Nollywood + Bollywood drama — Eyimofe + Masaan',
    selection: pick('eyimofe-2020', 'masaan-2015'),
    expect: ['roma-2018', 'in-the-mood-for-love-2000', 'the-lunchbox-2013'],
  },
  {
    name: 'Bollywood crime — Gangs of Wasseypur',
    selection: pick('gangs-of-wasseypur-2012'),
    expect: ['satya-1998', 'nayakan-1987', 'omkara-2006'],
  },
  {
    name: 'Korean class thriller — Parasite',
    selection: pick('parasite-2019'),
    expect: ['shoplifters-2018', 'burning-2018', 'the-handmaiden-2016'],
  },
  {
    name: 'Animation / fantasy — Spirited Away',
    selection: pick('spirited-away-2001'),
    expect: ['pans-labyrinth-2006', 'up-2009', 'mami-wata-2023'],
  },
  {
    name: 'Nollywood crime — King of Boys',
    selection: pick('king-of-boys-2018'),
    expect: ['gangs-of-lagos-2023', 'the-black-book-2023', 'brotherhood-2022'],
  },
  {
    name: 'Bollywood school comedy — 3 Idiots',
    selection: pick('3-idiots-2009'),
    expect: [
      'taare-zameen-par-2007',
      'munna-bhai-m-b-b-s-2003',
      'udaan-2010',
    ],
  },
  {
    name: 'Classic action / village — Seven Samurai',
    selection: pick('seven-samurai-1954'),
    expect: ['sholay-1975', 'lagaan-2001', 'jagun-jagun-2023'],
  },
  {
    name: 'Dark thriller mix — Oldboy + Se7en',
    selection: pick('oldboy-2003', 'se7en-1995'),
    expect: ['memories-of-murder-2003', 'zodiac-2007', 'prisoners-2013'],
  },
];

/** The two the brief says must not get worse. */
const MUST_NOT_REGRESS = new Set([CASES[0].name, CASES[2].name]);

const byId = new Map(MOVIES.map((m) => [m.id, m]));
const title = (id: string) => byId.get(id)?.title ?? `?? ${id}`;

for (const c of CASES) {
  for (const id of [...c.selection.movieIds, ...c.expect]) {
    if (!byId.has(id)) throw new Error(`benchmark references missing id: ${id}`);
  }
}

interface Run {
  ids: string[];
  hits: number;
  lines: string[];
}

const runs = new Map<string, Map<number, Run>>();

for (const c of CASES) {
  const perWeight = new Map<number, Run>();
  for (const w of WEIGHTS) {
    const out = suggest({
      corpus: MOVIES,
      selection: c.selection,
      limit: TOP,
      genreWeight: w,
    });
    const ids = out.map((s) => s.movie.id);
    const hits = c.expect.filter((e) => ids.includes(e)).length;
    const lines = out.map((s, i) => {
      const m = s.movie;
      const mark = c.expect.includes(m.id) ? '*' : ' ';
      return (
        `   ${mark}${i + 1}. ${s.score.toFixed(3)}  ${m.title} (${m.year})` +
        `  [${INDUSTRY_LABELS[m.industry]}]`
      );
    });
    perWeight.set(w, { ids, hits, lines });
  }
  runs.set(c.name, perWeight);
}

/* ---------------------------------------------------------------- summary */

const totalExpected = CASES.reduce((n, c) => n + c.expect.length, 0);

console.log('\nEXPECTED HITS IN TOP ' + TOP + ' (written before running)\n');
const head = ['case'.padEnd(46), ...WEIGHTS.map((w) => w.toFixed(1).padStart(6))];
console.log(head.join(''));
console.log('-'.repeat(46 + WEIGHTS.length * 6));
for (const c of CASES) {
  const row = [
    (MUST_NOT_REGRESS.has(c.name) ? '! ' : '  ') +
      c.name.slice(0, 44).padEnd(44),
  ];
  for (const w of WEIGHTS) {
    const r = runs.get(c.name)!.get(w)!;
    row.push(`${r.hits}/${c.expect.length}`.padStart(6));
  }
  console.log(row.join(''));
}
console.log('-'.repeat(46 + WEIGHTS.length * 6));
const totals = WEIGHTS.map((w) =>
  CASES.reduce((n, c) => n + runs.get(c.name)!.get(w)!.hits, 0),
);
console.log(
  'TOTAL'.padEnd(46) +
    totals.map((t) => `${t}/${totalExpected}`.padStart(6)).join(''),
);
console.log(
  'cases with 0 hits'.padEnd(46) +
    WEIGHTS.map(
      (w) =>
        String(CASES.filter((c) => runs.get(c.name)!.get(w)!.hits === 0).length).padStart(
          6,
        ),
    ).join(''),
);
console.log(
  '! must not regress'.padEnd(46) +
    WEIGHTS.map((w) => {
      const n = CASES.filter(
        (c) => MUST_NOT_REGRESS.has(c.name) && runs.get(c.name)!.get(w)!.hits >= 2,
      ).length;
      return `${n}/2`.padStart(6);
    }).join(''),
);

/* ------------------------------------------------------------ the top five */

for (const c of CASES) {
  console.log('\n' + '='.repeat(74));
  console.log(
    (MUST_NOT_REGRESS.has(c.name) ? '! ' : '') +
      c.name +
      '\n  picked:   ' +
      c.selection.movieIds.map(title).join(' + ') +
      '\n  expected: ' +
      c.expect.map(title).join(', '),
  );
  for (const w of WEIGHTS) {
    const r = runs.get(c.name)!.get(w)!;
    console.log(
      `\n  GENRE_WEIGHT ${w.toFixed(1)}  —  ${r.hits}/${c.expect.length} expected found`,
    );
    console.log(r.lines.join('\n'));
  }
}

console.log('\n(* marks a movie that was expected)\n');
