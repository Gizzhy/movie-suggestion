import type { CSSProperties } from 'react';

import {
  BEBAS_ADVANCE,
  surfaceFor,
  type TitleCardSize,
} from '@/lib/design';
import { GENRE_LABELS, INDUSTRY_LABELS } from '@/lib/taxonomy';
import type { Movie } from '@/types/movie';

/**
 * TitleCard stands in for a poster. There are no poster images anywhere in this
 * project, so the card *is* the artwork: the main genre picks a deep surface
 * colour and a grain character, and the title is set large in Bebas Neue on top.
 *
 * Three sizes, one component:
 *   stub    — a ticket stub, for dense lists
 *   card    — poster-shaped, for grids
 *   feature — wide, for a hero
 *
 * Title sizing is done in `cqw` against the card's own width rather than the
 * viewport, so the same component works at 150px and 1400px wide. The
 * coefficient comes from the title's length, which is what keeps "Up" and
 * "The Wedding Party 2: Destination Dubai" both looking deliberate.
 */

/**
 * How a title is sized.
 *
 * Earlier this used coarse length buckets, which broke ordinary words: at a
 * narrow card width "Rashomon" was set large enough to split as "RASHOMO / N".
 * The size is now solved rather than guessed.
 *
 * Two constraints decide it:
 *   1. all the characters must fit in the lines available, and
 *   2. the longest single word must fit on one line, so normal words are never
 *      broken.
 *
 * Lines available is capped by the word count, because a one-word title cannot
 * use three lines however much room it is given. If honouring constraint 2
 * would push the type below the readable floor — a title that is one very long
 * unbroken word — the clamp's minimum wins and the word breaks instead, which
 * is the one case where breaking is the better outcome.
 */
interface SizeRules {
  /** Lines the title may use before it is clamped. */
  lines: number;
  /** Fraction of the card's width taken by padding and any sibling column. */
  reserved: number;
  /** Cap, so a two-letter title does not become absurd. */
  maxCqw: number;
  min: string;
  max: string;
}

const SIZE_RULES: Record<TitleCardSize, SizeRules> = {
  // The stub's title shares its row with the year/industry column, and that
  // column is close to a fixed width — it holds a year and an industry label
  // at a fixed small size — so the share it takes is largest on the narrowest
  // card. Measured at 390px, where the stub is about 250px wide: the meta
  // column and the padding between them take 56%. An earlier 0.38 was the
  // figure at some wider width, and at 390px it sized "INTERSTELLAR" for 149px
  // of room it did not have, breaking it as INTERSTELLA / R. The number has to
  // be the worst case, not the typical one. It costs nothing on a wide stub,
  // where the 26px ceiling is what binds anyway.
  stub: { lines: 2, reserved: 0.56, maxCqw: 12, min: '13px', max: '26px' },
  card: { lines: 3, reserved: 0.2, maxCqw: 48, min: '18px', max: '150px' },
  feature: { lines: 2, reserved: 0.16, maxCqw: 26, min: '28px', max: '150px' },
};

interface TitleMetrics {
  cqw: number;
  min: string;
  max: string;
  lines: number;
}

function metricsFor(title: string, size: TitleCardSize): TitleMetrics {
  const rules = SIZE_RULES[size];
  const text = title.trim();
  const chars = Math.max(text.length, 1);
  const words = text.split(/\s+/).filter(Boolean);
  const longestWord = words.reduce((n, w) => Math.max(n, w.length), 1);

  // A hero keeps a hero's proportions: every feature gets the same two lines,
  // so a long title shrinks to fit rather than making one card half again as
  // tall as its neighbours.
  const allowed = rules.lines;
  const usable = 100 * (1 - rules.reserved) * BEBAS_ADVANCE.safety;

  // Lines only help if there are words to put on them.
  const lines = Math.max(1, Math.min(allowed, words.length));

  const fitsAllChars = (usable * lines) / (chars * BEBAS_ADVANCE.perChar);
  const fitsLongestWord = usable / (longestWord * BEBAS_ADVANCE.perCharWord);

  const cqw = Math.min(rules.maxCqw, fitsAllChars, fitsLongestWord);

  return {
    cqw: Math.round(cqw * 10) / 10,
    min: rules.min,
    max: rules.max,
    lines: allowed,
  };
}

export interface TitleCardProps {
  movie: Movie;
  size?: TitleCardSize;
  /**
   * Heading level for the title, so the card slots into whatever page it is
   * used on without breaking the document outline.
   */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  className?: string;
}

/** The festival-style mark on community submissions. */
function CommunityStamp({ size }: { size: TitleCardSize }) {
  const scale =
    size === 'stub'
      ? 'whitespace-nowrap px-1.5 py-0.5 text-[7px] tracking-[0.12em]'
      : size === 'feature'
        ? 'px-3 py-1.5 text-[11px] tracking-[0.2em]'
        : 'px-2 py-1 text-[8px] leading-tight tracking-[0.14em]';
  return (
    <span
      className={`community-stamp inline-block rounded-[2px] font-semibold uppercase ${scale}`}
    >
      Community added
    </span>
  );
}

export default function TitleCard({
  movie,
  size = 'card',
  headingLevel = 3,
  className = '',
}: TitleCardProps) {
  const surface = surfaceFor(movie.genres);
  const metrics = metricsFor(movie.title, size);
  const Heading = `h${headingLevel}` as 'h3';
  const isCommunity = movie.source === 'community';

  const style = {
    '--surface': surface.color,
    '--grain-opacity': surface.grain,
    '--grain-scale': `${surface.grainScale}px`,
    '--title-cqw': metrics.cqw,
    '--title-min': metrics.min,
    '--title-max': metrics.max,
    '--title-lines': metrics.lines,
  } as CSSProperties;

  const mainGenre = movie.genres[0];
  const genreLabel = mainGenre ? GENRE_LABELS[mainGenre] : 'Uncategorised';
  const industryLabel = INDUSTRY_LABELS[movie.industry];

  const title = (
    <Heading className="titlecard-title font-display text-cream">
      {movie.title}
    </Heading>
  );

  /* Metadata is identical across sizes, only its scale changes. */
  const meta = (classes: { year: string; industry: string }) => (
    <>
      <span className={`font-display text-cream ${classes.year}`}>
        {movie.year}
      </span>
      <span
        className={`on-surface-muted font-body font-medium uppercase ${classes.industry}`}
      >
        {industryLabel}
      </span>
    </>
  );

  const shared = `titlecard text-cream ${className}`;

  if (size === 'stub') {
    return (
      <article className={`${shared} flex min-h-[96px] rounded-sm`} style={style}>
        <div
          className="stub-perforation w-3 shrink-0 rule-on-surface border-r border-dashed"
          aria-hidden="true"
        />
        <div className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            {title}
            {isCommunity && (
              <div className="mt-1.5">
                <CommunityStamp size={size} />
              </div>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-0.5 rule-on-surface border-l pl-3 text-right">
            {meta({
              year: 'text-xl leading-none',
              industry: 'text-[9px] tracking-[0.16em]',
            })}
          </div>
        </div>
      </article>
    );
  }

  if (size === 'feature') {
    return (
      <article
        className={`${shared} flex min-h-[300px] flex-col justify-between rounded-md p-7 sm:min-h-[360px] sm:p-10`}
        style={style}
      >
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <span className="font-body on-surface-muted min-w-0 truncate text-[11px] font-medium uppercase tracking-[0.24em]">
            {genreLabel}
          </span>
          {isCommunity && (
            <span className="ml-auto">
              <CommunityStamp size={size} />
            </span>
          )}
        </header>
        <div className="mt-10">
          {title}
          <div className="mt-5 flex items-baseline justify-between gap-4 rule-on-surface border-t pt-4">
            {meta({
              year: 'text-3xl leading-none sm:text-4xl',
              industry: 'text-[11px] tracking-[0.24em]',
            })}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`${shared} flex aspect-[2/3] flex-col justify-between rounded-sm p-4 sm:p-5`}
      style={style}
    >
      <header className="flex flex-col gap-2">
        <span className="font-body on-surface-muted truncate text-[9px] font-medium uppercase tracking-[0.2em]">
          {genreLabel}
        </span>
        {isCommunity && (
          <span className="flex justify-end">
            <CommunityStamp size={size} />
          </span>
        )}
      </header>
      <div className="mt-4">
        {title}
        <div className="mt-3 flex items-baseline justify-between gap-2 rule-on-surface border-t pt-2">
          {meta({
            year: 'text-lg leading-none sm:text-xl',
            industry: 'text-[9px] tracking-[0.16em]',
          })}
        </div>
      </div>
    </article>
  );
}
