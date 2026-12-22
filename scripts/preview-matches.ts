/**
 * Prints the top suggestions for a few fixed selections, so the ranking can be
 * judged by eye rather than only by unit test. Run with `npm run matches`.
 */
import { suggest, type Selection, type Suggestion } from '../src/lib/match';
import { MOVIES } from '../src/lib/movies';
import { GENRE_LABELS, INDUSTRY_LABELS, type Genre } from '../src/lib/taxonomy';

const TOP = 10;

const byId = new Map(MOVIES.map((m) => [m.id, m]));
const need = (id: string) => {
  const m = byId.get(id);
  if (!m) throw new Error(`no such movie: ${id}`);
  return m;
};

const label = (tag: string) => tag.replace(/-/g, ' ');

function describe(id: string): string {
  const m = need(id);
  return `${m.title} (${m.year}, ${INDUSTRY_LABELS[m.industry]} — ${m.genres
    .map((g) => GENRE_LABELS[g])
    .join('/')})`;
}

function show(title: string, selection: Selection): void {
  console.log('\n' + '='.repeat(74));
  console.log(title);
  for (const id of selection.movieIds) console.log('  picked: ' + describe(id));
  for (const g of selection.genres) console.log('  genre:  ' + g);
  for (const t of selection.tags) console.log('  tag:    ' + t);
  console.log('='.repeat(74));

  const results: Suggestion[] = suggest({
    corpus: MOVIES,
    selection,
    limit: TOP,
    maxReasons: 4,
  });

  results.forEach((s, i) => {
    const m = s.movie;
    console.log(
      `\n${String(i + 1).padStart(2)}. ${s.score.toFixed(3)}  ${m.title} (${m.year})` +
        `  [${INDUSTRY_LABELS[m.industry]} · ${m.genres.map((g) => GENRE_LABELS[g as Genre]).join('/')}]`,
    );
    for (const r of s.reasons) {
      const where = r.chosenDirectly
        ? 'you chose it'
        : r.from.map((f) => f.title).join(', ') || '—';
      console.log(
        `      ${String(Math.round(r.share * 100)).padStart(3)}%  ` +
          `${r.kind === 'genre' ? 'genre ' : 'tag   '}${label(r.value).padEnd(24)} from ${where}`,
      );
    }
  });
}

show('1. One Nollywood comedy', {
  movieIds: ['the-wedding-party-2016'],
  genres: [],
  tags: [],
});

show('2. One Hollywood sci-fi', {
  movieIds: ['interstellar-2014'],
  genres: [],
  tags: [],
});

show('3. One Nollywood drama and one Bollywood drama', {
  movieIds: ['eyimofe-2020', 'masaan-2015'],
  genres: [],
  tags: [],
});

console.log('');
