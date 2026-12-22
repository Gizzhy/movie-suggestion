/**
 * Turning a suggestion's reasons into a sentence. Pure: no DOM, no data
 * imports.
 *
 * The results page never shows a score, so this sentence is the whole of the
 * explanation. It names the picked films the match came from and the two or
 * three rarest tags they share — rarest, because a tag seventy films carry
 * explains nothing even when it is technically shared.
 *
 * Candidates come from the reasons `suggest` returned, which are its largest
 * contributions, so what is shown is always something the ranking actually
 * rests on. Rarity only decides the order within that set.
 */

import type { MatchReason, ReasonSource, Suggestion } from '@/lib/match';
import {
  GENRE_LABELS,
  TAG_LABELS,
  type Genre,
  type Tag,
} from '@/lib/taxonomy';
import type { Movie } from '@/types/movie';

/** Most tags to name in one sentence. Beyond three it stops being a reason. */
export const MAX_REASON_TAGS = 3;

/**
 * Tags too broad to be told as a reason, however much they contribute.
 *
 * `big-city` is on 27 of 154 films. It earns its place in matching — it pairs
 * Taxi Driver with City of God — but "because you liked Taxi Driver: a big
 * city" tells a reader nothing they could not have guessed.
 */
const UNSPOKEN: ReadonlySet<string> = new Set<Tag>(['big-city']);

/** How many movies in the corpus carry each tag. */
export function buildTagFrequency(
  corpus: readonly Movie[],
): ReadonlyMap<string, number> {
  const df = new Map<string, number>();
  for (const movie of corpus) {
    for (const tag of new Set(movie.tags)) {
      df.set(tag, (df.get(tag) ?? 0) + 1);
    }
  }
  return df;
}

export interface Explanation {
  /**
   * "Because you liked Interstellar", or "Because you asked for" when the
   * match comes only from tags the user chose. Never empty.
   */
  lead: string;
  /** The tags or genres named, already written out for a reader. */
  features: string[];
  /** Whole sentence, for a screen reader or a title attribute. */
  sentence: string;
}

const label = (reason: MatchReason): string =>
  reason.kind === 'genre'
    ? GENRE_LABELS[reason.value as Genre].toLowerCase()
    : TAG_LABELS[reason.value as Tag];

/** "A", "A and B", "A, B and C". */
export function listWords(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? '';
  if (words.length === 2) return `${words[0]} and ${words[1]}`;
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/**
 * Pick what to say about a suggestion.
 *
 * Tags are preferred to genres outright: a shared genre is a shelf label, and
 * saying "because you liked Parasite: drama" is worse than saying nothing. A
 * genre is named only when there is no shared tag left to name.
 */
export function explain(
  suggestion: Suggestion,
  tagFrequency: ReadonlyMap<string, number>,
): Explanation {
  const speakable = suggestion.reasons.filter((r) => !UNSPOKEN.has(r.value));
  const tags = speakable.filter((r) => r.kind === 'tag');
  const chosen = (tags.length > 0 ? tags : speakable)
    .slice()
    .sort(
      (a, b) =>
        // Rarest first. A genre has no tag frequency, so it sorts last.
        (tagFrequency.get(a.value) ?? Number.MAX_SAFE_INTEGER) -
          (tagFrequency.get(b.value) ?? Number.MAX_SAFE_INTEGER) ||
        b.share - a.share,
    )
    .slice(0, MAX_REASON_TAGS);

  const features = chosen.map(label);

  // Credit only the films that carry something actually being named, so the
  // sentence cannot claim a film is the reason for a tag it does not have.
  const sources = new Map<string, ReasonSource>();
  for (const reason of chosen) {
    for (const source of reason.from) sources.set(source.id, source);
  }
  const fromAll = suggestion.reasons.flatMap((r) => r.from);
  const credited = sources.size > 0 ? [...sources.values()] : fromAll;

  const titles = [...new Map(credited.map((s) => [s.id, s.title])).values()];
  const lead =
    titles.length > 0
      ? `Because you liked ${listWords(titles)}`
      : 'Because you asked for';

  const sentence =
    features.length > 0
      ? `${lead}: ${listWords(features)}`
      : // Reached only when every contribution was unspeakable — rare, and
        // better than a dangling colon.
        `${lead} something like this`;

  return { lead, features, sentence };
}
