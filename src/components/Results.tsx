'use client';

import TitleCard from '@/components/TitleCard';
import type { Suggestion } from '@/lib/match';
import { explain } from '@/lib/reasons';
import type { ResultSet } from '@/lib/results';

/**
 * The results page: one large "Tonight's feature" and a grid of up to nine
 * more.
 *
 * No score is ever shown. The reason sentence is the whole explanation, which
 * is why it has to name real things — see src/lib/reasons.ts for what gets
 * named and what is kept quiet.
 */

export interface ResultsProps {
  results: ResultSet;
  tagFrequency: ReadonlyMap<string, number>;
  /** Marks a suggestion watched and brings in the next one. */
  onSeen: (id: string) => void;
  /** Animate the entrance. False once the page is already up. */
  animate: boolean;
}

function Reason({
  suggestion,
  tagFrequency,
  large = false,
}: {
  suggestion: Suggestion;
  tagFrequency: ReadonlyMap<string, number>;
  large?: boolean;
}) {
  const { lead, features } = explain(suggestion, tagFrequency);
  return (
    <p
      data-reason
      className={`font-body text-cream-muted ${
        large ? 'text-base leading-relaxed sm:text-lg' : 'text-sm leading-snug'
      }`}
    >
      <span className="text-cream-muted">{lead}</span>
      {features.length > 0 && (
        <>
          {': '}
          <span className="text-cream">{features.join(', ')}</span>
        </>
      )}
    </p>
  );
}

function SeenButton({
  suggestion,
  onSeen,
}: {
  suggestion: Suggestion;
  onSeen: (id: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSeen(suggestion.movie.id)}
      className="rounded-md border border-cream/20 px-3 py-1.5 font-body text-xs uppercase tracking-[0.14em] text-cream-muted transition hover:border-cream/50 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
    >
      Already seen it
      <span className="sr-only"> — {suggestion.movie.title}</span>
    </button>
  );
}

export default function Results({
  results,
  tagFrequency,
  onSeen,
  animate,
}: ResultsProps) {
  const { feature, rest, all } = results;
  if (!feature) return null;

  const enter = animate ? 'reveal-enter' : '';

  return (
    <div className={enter}>
      <section aria-labelledby="feature-heading">
        <h3
          id="feature-heading"
          className="font-body text-[11px] font-medium uppercase tracking-[0.28em] text-amber-marquee"
        >
          Tonight&rsquo;s feature
        </h3>
        <div className="mt-4">
          <TitleCard movie={feature.movie} size="feature" headingLevel={4} />
        </div>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <Reason suggestion={feature} tagFrequency={tagFrequency} large />
          </div>
          <div className="shrink-0">
            <SeenButton suggestion={feature} onSeen={onSeen} />
          </div>
        </div>
      </section>

      {rest.length > 0 && (
        <section aria-labelledby="more-heading" className="mt-14">
          <h3
            id="more-heading"
            className="font-body text-[11px] font-medium uppercase tracking-[0.28em] text-amber-marquee"
          >
            {rest.length === 1 ? 'One more' : `${rest.length} more`}
          </h3>
          {/* Two across even at 390px: the card sizes its title against its own
              width in cqw, so a 165px card is still legible. */}
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-3 lg:gap-x-6">
            {rest.map((s) => (
              <li key={s.movie.id} className="flex flex-col">
                <TitleCard movie={s.movie} size="card" headingLevel={4} />
                <div className="mt-3 flex flex-1 flex-col justify-between gap-3">
                  <Reason suggestion={s} tagFrequency={tagFrequency} />
                  <div>
                    <SeenButton suggestion={s} onSeen={onSeen} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {all.length < 10 && (
        <p className="mt-10 border-t border-cream/15 pt-5 font-body text-sm text-cream-muted">
          {all.length === 1
            ? 'Only one film in the collection matches these picks closely.'
            : `Only ${all.length} films match these picks closely, so that is all we are showing.`}{' '}
          Add another film you liked, or loosen the filters, to widen the field.
        </p>
      )}
    </div>
  );
}
