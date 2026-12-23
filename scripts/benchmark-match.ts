/**
 * Scores the matcher against ten selections and a pool of acceptable answers
 * for each, and compares the total with a checked-in baseline.
 *
 * The `pool` lists are what a fan of the picked film would be happy to be
 * offered: 8-12 films chosen from the corpus by reading titles and plots, not
 * from anything the matcher produced. Scoring is the overlap between the top
 * five and the pool, so the best possible score is 5 per case and 50 overall.
 *
 * A pool is deliberately wider than five. It is not a ranking and not an
 * exhaustive right answer — it is the set of answers that would not be a
 * mistake. That is what makes the number comparable run to run: an engine
 * change that reorders two films inside the pool is invisible, and only a
 * change that pushes a film out of the pool costs anything.
 *
 * The pools are not to be edited to match the output. If a case scores badly,
 * the finding is either a data gap or a scoring bug, and editing the pool
 * hides both. Adding a film to a pool is only honest when a fan really would
 * accept it and it was overlooked — never because the matcher returned it.
 *
 *   npm run benchmark           score at the shipped weight, check the baseline
 *   npm run benchmark -- --save write the baseline
 *   npm run benchmark -- --sweep  sweep GENRE_WEIGHT instead
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { suggest, type Selection } from '../src/lib/match';
import { GENRE_WEIGHT } from '../src/lib/match';
import { MOVIES } from '../src/lib/movies';

const SWEEP = [0.4, 0.6, 0.8, 1.0];
const TOP = 5;
const BASELINE = new URL('../benchmark-baseline.json', import.meta.url);

interface Case {
  name: string;
  selection: Selection;
  /** Written down before the benchmark was run. Do not tune to the output. */
  pool: string[];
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
    pool: [
      'the-wedding-party-2-destination-dubai-2017',
      'chief-daddy-2018',
      'isoken-2017',
      'ada-omo-daddy-2023',
      'namaste-wahala-2020',
      'the-bling-lagosians-2019',
      'everybody-loves-jenifa-2024',
      'battle-on-buka-street-2022',
      'alakada-bad-and-boujee-2024',
      'four-weddings-and-a-funeral-1994',
      'hum-aapke-hain-koun-1994',
      'phone-swap-2012',
    ],
  },
  {
    name: 'Hollywood sci-fi — Interstellar',
    selection: pick('interstellar-2014'),
    pool: [
      'arrival-2016',
      'ex-machina-2014',
      'project-hail-mary-2026',
      'apollo-13-1995',
      'alien-1979',
      'blade-runner-1982',
      'inception-2010',
      'the-matrix-1999',
      'dune-part-two-2024',
      'mickey-17-2025',
      'the-empire-strikes-back-1980',
      'jurassic-park-1993',
    ],
  },
  {
    name: 'Nollywood + Bollywood drama — Eyimofe + Masaan',
    selection: pick('eyimofe-2020', 'masaan-2015'),
    pool: [
      'roma-2018',
      'in-the-mood-for-love-2000',
      'the-lunchbox-2013',
      'bicycle-thieves-1948',
      'children-of-heaven-1997',
      'shoplifters-2018',
      'a-separation-2011',
      'atlantics-2019',
      'all-we-imagine-as-light-2024',
      'mokalik-2019',
      'tsotsi-2005',
      '96-2018',
    ],
  },
  {
    name: 'Bollywood crime — Gangs of Wasseypur',
    selection: pick('gangs-of-wasseypur-2012'),
    pool: [
      'satya-1998',
      'nayakan-1987',
      'omkara-2006',
      'vada-chennai-2018',
      'asuran-2019',
      'rangasthalam-2018',
      'pushpa-the-rise-2021',
      'goodfellas-1990',
      'the-godfather-1972',
      'deewaar-1975',
      'subramaniapuram-2008',
      'king-of-boys-2018',
    ],
  },
  {
    name: 'Korean class thriller — Parasite',
    selection: pick('parasite-2019'),
    pool: [
      'shoplifters-2018',
      'burning-2018',
      'the-handmaiden-2016',
      'snowpiercer-2013',
      'mother-2009',
      'decision-to-leave-2022',
      'elevator-baby-2019',
      'the-chaser-2008',
      'memories-of-murder-2003',
      'slumdog-millionaire-2008',
      'pariyerum-perumal-2018',
      'oldboy-2003',
    ],
  },
  {
    name: 'Animation / fantasy — Spirited Away',
    selection: pick('spirited-away-2001'),
    pool: [
      'princess-mononoke-1997',
      'my-neighbor-totoro-1988',
      'pans-labyrinth-2006',
      'up-2009',
      'mami-wata-2023',
      'mikolo-2023',
      'harry-potter-and-the-philosophers-stone-2001',
      'the-wizard-of-oz-1939',
      'the-lion-king-1994',
      'finding-nemo-2003',
      'grave-of-the-fireflies-1988',
      'inside-out-2-2024',
    ],
  },
  {
    name: 'Nollywood crime — King of Boys',
    selection: pick('king-of-boys-2018'),
    pool: [
      'gangs-of-lagos-2023',
      'the-black-book-2023',
      'brotherhood-2022',
      'king-of-thieves-2022',
      'rattlesnake-the-ahanna-story-2020',
      'living-in-bondage-breaking-free-2019',
      'oloture-2019',
      'red-circle-2025',
      'suky-2025',
      'ijakumo-2022',
      'gangs-of-wasseypur-2012',
      'nayakan-1987',
    ],
  },
  {
    name: 'Bollywood school comedy — 3 Idiots',
    selection: pick('3-idiots-2009'),
    pool: [
      'taare-zameen-par-2007',
      'munna-bhai-m-b-b-s-2003',
      'udaan-2010',
      'dil-chahta-hai-2001',
      'zindagi-na-milegi-dobara-2011',
      'dead-poets-society-1989',
      '12th-fail-2023',
      'yeh-jawaani-hai-deewani-2013',
      'lage-raho-munna-bhai-2006',
      'dangal-2016',
      'green-white-green-2016',
      'makemation-2025',
    ],
  },
  {
    name: 'Classic action / village — Seven Samurai',
    selection: pick('seven-samurai-1954'),
    pool: [
      'sholay-1975',
      'lagaan-2001',
      'jagun-jagun-2023',
      'lisabi-the-uprising-2024',
      'lisabi-a-legend-is-born-2025',
      'labake-olododo-2025',
      'mother-india-1957',
      'gladiator-2000',
      'baahubali-the-beginning-2015',
      'rrr-2022',
      'hero-2002',
      'crouching-tiger-hidden-dragon-2000',
    ],
  },
  {
    name: 'Dark thriller mix — Oldboy + Se7en',
    selection: pick('oldboy-2003', 'se7en-1995'),
    pool: [
      'memories-of-murder-2003',
      'zodiac-2007',
      'prisoners-2013',
      'i-saw-the-devil-2010',
      'the-chaser-2008',
      'the-silence-of-the-lambs-1991',
      'ratsasan-2018',
      'memento-2000',
      'mother-2009',
      'maharaja-2024',
      'vikram-vedha-2017',
      'andhadhun-2018',
    ],
  },
];

const byId = new Map(MOVIES.map((m) => [m.id, m]));
const title = (id: string) => byId.get(id)?.title ?? id;

/** Every pool id must name a real film, or the score is quietly wrong. */
function checkPools(): void {
  const bad = CASES.flatMap((c) =>
    c.pool.filter((id) => !byId.has(id)).map((id) => `${c.name}: ${id}`),
  );
  if (bad.length > 0) {
    console.error('Pool ids that are not in the corpus:');
    for (const line of bad) console.error('  ' + line);
    process.exit(1);
  }
}

interface Scored {
  name: string;
  hits: number;
  top: { id: string; inPool: boolean }[];
}

function score(genreWeight: number): Scored[] {
  return CASES.map((c) => {
    const top = suggest({
      corpus: MOVIES,
      selection: c.selection,
      limit: TOP,
      genreWeight,
    }).map((s) => ({ id: s.movie.id, inPool: c.pool.includes(s.movie.id) }));
    return { name: c.name, hits: top.filter((t) => t.inPool).length, top };
  });
}

const total = (rows: Scored[]) => rows.reduce((n, r) => n + r.hits, 0);

function report(rows: Scored[]): void {
  for (const row of rows) {
    console.log(`\n${row.name}  —  ${row.hits}/${TOP} in pool`);
    row.top.forEach((t, i) => {
      console.log(`  ${t.inPool ? '✓' : ' '} ${i + 1}. ${title(t.id)}`);
    });
  }
  const best = CASES.length * TOP;
  console.log(`\nTotal: ${total(rows)}/${best}`);
}

const args = process.argv.slice(2);
checkPools();

if (args.includes('--sweep')) {
  console.log('GENRE_WEIGHT sweep, pool hits per case:\n');
  const header = CASES.map((_, i) => String(i + 1).padStart(3)).join('');
  console.log('weight' + header + '  total');
  for (const w of SWEEP) {
    const rows = score(w);
    const cells = rows.map((r) => String(r.hits).padStart(3)).join('');
    console.log(w.toFixed(1).padStart(6) + cells + String(total(rows)).padStart(7));
  }
  process.exit(0);
}

const rows = score(GENRE_WEIGHT);
console.log(`GENRE_WEIGHT ${GENRE_WEIGHT}, ${MOVIES.length} films in the corpus`);
report(rows);

const scored = total(rows);
if (args.includes('--save')) {
  const record = {
    note: 'Written by `npm run benchmark -- --save`. The total is a floor: a scoring change may not lower it. See CLAUDE.md.',
    total: scored,
    best: CASES.length * TOP,
    genreWeight: GENRE_WEIGHT,
    corpusSize: MOVIES.length,
    perCase: Object.fromEntries(rows.map((r) => [r.name, r.hits])),
  };
  writeFileSync(BASELINE, JSON.stringify(record, null, 2) + '\n');
  console.log(`\nBaseline saved: ${scored}/${record.best}`);
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(BASELINE, 'utf8')) as {
  total: number;
  corpusSize: number;
};
const delta = scored - baseline.total;
console.log(
  `\nBaseline ${baseline.total} at ${baseline.corpusSize} films. ` +
    `Now ${scored} (${delta >= 0 ? '+' : ''}${delta}).`,
);
if (delta < 0) {
  console.log(
    'Below the baseline. If the matching changed, that is a failure. If only\n' +
      'the corpus grew, say which film left which pool and what took its place,\n' +
      'then re-save deliberately — do not revert the data to chase the number.',
  );
}
