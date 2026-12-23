import type { Metadata } from 'next';

import movies from '../../../data/movies.json';
import TitleCard from '@/components/TitleCard';
import { AA_NORMAL, contrast, mix, ratio } from '@/lib/contrast';
import {
  COMPOSITE,
  GENRE_SURFACE,
  SHELL,
  TITLE_CARD_SIZES,
  type TitleCardSize,
} from '@/lib/design';
import { GENRES, GENRE_LABELS, type Genre } from '@/lib/taxonomy';
import type { Movie } from '@/types/movie';

export const metadata: Metadata = {
  title: 'Design preview — Movie Suggestions',
  description: 'Every genre surface and TitleCard size.',
};

const CORE = movies as Movie[];

/**
 * The lightest a surface ever gets under text: the card's highlight sits over
 * the genre colour. The grain only darkens, so this is the worst case — and it
 * is the background `npm run contrast` checks against, so the ratios printed
 * here are the ones that are actually enforced.
 */
const lit = (color: string) =>
  mix('#ffffff', color, COMPOSITE.highlightAlpha);

/**
 * A real movie for each genre, with that genre moved to the front so it drives
 * the surface. Preferring a film that already leads with the genre keeps the
 * preview honest; `synthetic` marks the one genre no core movie carries yet.
 */
function sampleFor(genre: Genre): { movie: Movie; synthetic: boolean } {
  const lead = CORE.find((m) => m.genres[0] === genre);
  if (lead) return { movie: lead, synthetic: false };

  const carries = CORE.find((m) => m.genres.includes(genre));
  if (carries) {
    return {
      movie: {
        ...carries,
        genres: [genre, ...carries.genres.filter((g) => g !== genre)],
      },
      synthetic: false,
    };
  }

  return {
    movie: {
      id: `sample-${genre}`,
      title: `Sample ${GENRE_LABELS[genre]}`,
      year: 2024,
      director: 'No core movie leads with this genre',
      countries: ['NG'],
      industry: 'other',
      languages: ['en'],
      genres: [genre],
      tags: ['quiet', 'identity', 'grief', 'hopeful'],
      source: 'core',
      status: 'approved',
    },
    synthetic: true,
  };
}

const byId = (id: string): Movie => {
  const m = CORE.find((x) => x.id === id);
  if (!m) throw new Error(`preview references a missing movie: ${id}`);
  return m;
};

const asCommunity = (m: Movie): Movie => ({ ...m, source: 'community' });

/* ------------------------------------------------------------------ chrome */

function Section({
  n,
  title,
  blurb,
  children,
}: {
  n: string;
  title: string;
  blurb?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-cream/15 py-12 sm:py-16">
      <header className="mb-8 max-w-2xl">
        <p className="font-body text-[11px] font-medium uppercase tracking-[0.28em] text-amber-marquee">
          {n}
        </p>
        <h2 className="mt-2 font-display text-3xl text-cream sm:text-4xl">
          {title}
        </h2>
        {blurb && (
          <p className="mt-3 font-body text-sm leading-relaxed text-cream-muted">
            {blurb}
          </p>
        )}
      </header>
      {children}
    </section>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-3 font-body text-[10px] font-medium uppercase tracking-[0.22em] text-cream-muted">
      {children}
    </p>
  );
}

/* ------------------------------------------------------------------- page */

export default function PreviewPage() {
  const genreRatios = GENRES.map((g) =>
    contrast(SHELL.cream, lit(GENRE_SURFACE[g].color)),
  );
  const worst = Math.min(...genreRatios);

  const shortest = byId('up-2009');
  const longest = byId('the-wedding-party-2-destination-dubai-2017');
  const alsoLong = byId('eternal-sunshine-of-the-spotless-mind-2004');

  /** One word, no spaces to break on — the hardest case for wrapping. */
  const unbroken: Movie = {
    ...byId('parasite-2019'),
    id: 'sample-unbroken',
    title: 'Unbrokenlongtitlewithnospaces',
  };

  return (
    <main className="mx-auto max-w-6xl px-5 pb-24 pt-16 sm:px-8">
      <header className="max-w-3xl">
        <p className="font-body text-[11px] font-medium uppercase tracking-[0.28em] text-amber-marquee">
          Design system
        </p>
        <h1 className="mt-3 font-display text-5xl leading-[0.9] text-cream sm:text-7xl">
          A cinema, just as
          <br />
          the lights go down
        </h1>
        <p className="mt-6 font-body text-base leading-relaxed text-cream-muted">
          Warm near-black, cream text, one marquee amber. There are no poster
          images anywhere in this project, so the TitleCard is the artwork: the
          main genre sets a deep surface colour and a grain character, and the
          title is set large in Bebas Neue on top. Everything else is Inter.
        </p>
        <p className="mt-4 font-body text-sm leading-relaxed text-cream-muted">
          Cream on the eighteen genre surfaces ranges from{' '}
          <strong className="font-semibold text-cream">{ratio(worst)}</strong> to{' '}
          <strong className="font-semibold text-cream">
            {ratio(Math.max(...genreRatios))}
          </strong>
          , against a WCAG AA requirement of {AA_NORMAL}:1 for normal text.
          Those are measured on the surface as composited — highlight included —
          not on the raw colour, because the raw colour is never what text
          actually sits on.{' '}
          <code className="text-cream">npm run contrast</code> fails if any pair
          drops below it.
        </p>
      </header>

      <Section
        n="01"
        title="The three sizes"
        blurb="One component. Title size is solved from the card's own width in cqw units, the title's length and its longest word, so the same code serves a 96px stub and a full-bleed feature without ever breaking an ordinary word."
      >
        <div className="space-y-8">
          <div>
            <Label>Feature — hero</Label>
            <TitleCard movie={byId('seven-samurai-1954')} size="feature" />
          </div>
          <div className="grid gap-8 sm:grid-cols-[minmax(0,260px)_1fr]">
            <div>
              <Label>Card — grid</Label>
              <TitleCard movie={byId('parasite-2019')} size="card" />
            </div>
            <div>
              <Label>Stub — dense list</Label>
              <div className="space-y-3">
                <TitleCard movie={byId('parasite-2019')} size="stub" />
                <TitleCard movie={byId('oldboy-2003')} size="stub" />
                <TitleCard movie={byId('kahaani-2012')} size="stub" />
              </div>
            </div>
          </div>
        </div>
      </Section>

      <Section
        n="02"
        title="Every genre, every size"
        blurb="Eighteen surfaces, each a deep lighting gel held inside a narrow value band so they differ by hue rather than brightness. Ratios are measured on the surface as composited, which is what the contrast check enforces."
      >
        <div className="space-y-16">
          {GENRES.map((genre) => {
            const { movie, synthetic } = sampleFor(genre);
            const surface = GENRE_SURFACE[genre];
            const bg = lit(surface.color);
            const r = contrast(SHELL.cream, bg);
            const muted = contrast(
              mix(SHELL.cream, bg, COMPOSITE.labelAlpha),
              bg,
            );
            const stamp = contrast(
              SHELL.amber,
              mix('#000000', bg, COMPOSITE.stampPlate),
            );
            return (
              <div key={genre}>
                <div className="mb-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-cream/15 pb-3">
                  <h3 className="font-display text-2xl text-cream">
                    {GENRE_LABELS[genre]}
                  </h3>
                  <code className="font-body text-xs text-cream-muted">
                    {surface.color}
                  </code>
                  <span className="font-body text-xs text-cream-muted">
                    cream {ratio(r)} · label {ratio(muted)} · stamp{' '}
                    {ratio(stamp)} · grain {surface.grain}
                  </span>
                  {synthetic && (
                    <span className="font-body text-xs text-amber-marquee">
                      no core movie carries this genre — placeholder
                    </span>
                  )}
                </div>
                <div className="space-y-5">
                  <TitleCard movie={movie} size="feature" headingLevel={4} />
                  <div className="grid gap-5 sm:grid-cols-[minmax(0,220px)_1fr]">
                    <TitleCard movie={movie} size="card" headingLevel={4} />
                    <div>
                      <TitleCard movie={movie} size="stub" headingLevel={4} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Section>

      <Section
        n="03"
        title="Long and short titles"
        blurb={`Length buckets drive the type scale. "Up" is two characters, "The Wedding Party 2: Destination Dubai" is thirty-eight, and the last row is a single unbroken word with nowhere to wrap.`}
      >
        <div className="space-y-12">
          {[
            { movie: shortest, note: '2 characters' },
            { movie: byId('rrr-2022'), note: '3 characters' },
            { movie: alsoLong, note: '37 characters' },
            { movie: longest, note: '38 characters — the longest in the data' },
            { movie: unbroken, note: '28 characters, no spaces to break on' },
          ].map(({ movie, note }) => (
            <div key={movie.id}>
              <Label>
                {movie.title} — {note}
              </Label>
              <div className="space-y-5">
                <TitleCard movie={movie} size="feature" headingLevel={4} />
                <div className="grid gap-5 sm:grid-cols-[minmax(0,220px)_1fr]">
                  <TitleCard movie={movie} size="card" headingLevel={4} />
                  <div>
                    <TitleCard movie={movie} size="stub" headingLevel={4} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section
        n="04"
        title="Community stamp"
        blurb="Movies with source: community carry a festival-style mark in marquee amber. Amber clears 4.5:1 on all eighteen surfaces, so the stamp stays legible at its small size."
      >
        <div className="space-y-5">
          <TitleCard
            movie={asCommunity(byId('mami-wata-2023'))}
            size="feature"
            headingLevel={4}
          />
          <div className="grid gap-5 sm:grid-cols-[minmax(0,220px)_1fr]">
            <TitleCard
              movie={asCommunity(byId('the-figurine-2009'))}
              size="card"
              headingLevel={4}
            />
            <div className="space-y-3">
              <TitleCard
                movie={asCommunity(byId('up-2009'))}
                size="stub"
                headingLevel={4}
              />
              <TitleCard
                movie={asCommunity(longest)}
                size="stub"
                headingLevel={4}
              />
            </div>
          </div>
          <div>
            <Label>Community stamp on every surface — card size</Label>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {GENRES.map((genre) => (
                <TitleCard
                  key={genre}
                  movie={asCommunity(sampleFor(genre).movie)}
                  size="card"
                  headingLevel={4}
                />
              ))}
            </div>
          </div>
        </div>
      </Section>

      <Section
        n="05"
        title="In a grid"
        blurb="Cards at the density they will actually be used, so the surfaces can be judged against each other rather than one at a time."
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {CORE.slice(0, 20).map((movie) => (
            <TitleCard key={movie.id} movie={movie} headingLevel={4} />
          ))}
        </div>
      </Section>

      <Section n="06" title="Palette">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ['Base', SHELL.base, SHELL.cream],
              ['Raised', SHELL.raised, SHELL.cream],
              ['Cream', SHELL.cream, SHELL.base],
              ['Cream muted', SHELL.creamMuted, SHELL.base],
              ['Marquee amber', SHELL.amber, SHELL.base],
            ] as const
          ).map(([name, bg, fg]) => (
            <div
              key={name}
              className="flex items-baseline justify-between rounded-sm border border-cream/15 p-4"
              style={{ backgroundColor: bg, color: fg }}
            >
              <span className="font-body text-sm font-medium">{name}</span>
              <code className="font-body text-xs opacity-80">{bg}</code>
            </div>
          ))}
        </div>
        <p className="mt-6 font-body text-sm text-cream-muted">
          Sizes available: {TITLE_CARD_SIZES.join(', ')}. Checked at{' '}
          {GENRES.length} genres ×{' '}
          {(TITLE_CARD_SIZES as readonly TitleCardSize[]).length} sizes.
        </p>
      </Section>
    </main>
  );
}
