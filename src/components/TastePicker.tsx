'use client';

import { useMemo, useState } from 'react';

import {
  GENRES,
  GENRE_LABELS,
  TAG_GROUPS,
  TAG_GROUP_LABELS,
  TAG_GROUP_ORDER,
  type Genre,
  type Tag,
  type TagGroup,
} from '@/lib/taxonomy';
import type { Movie } from '@/types/movie';

/**
 * "Or tell us what you like": genres and tags the user can choose directly,
 * for anyone who would rather not name a film.
 *
 * Only values at least one movie actually uses are offered — showing a tag that
 * can never match anything is a dead end dressed up as a choice. Tags are split
 * into mood, theme and plot, and each group opens with its most-used handful
 * rather than all eighty-three at once; the rest are a click away.
 */

const COLLAPSED_PER_GROUP = 10;

export interface TastePickerProps {
  movies: readonly Movie[];
  selectedGenres: readonly Genre[];
  selectedTags: readonly Tag[];
  onToggleGenre: (genre: Genre) => void;
  onToggleTag: (tag: Tag) => void;
}

function Chip({
  label,
  count,
  selected,
  onClick,
}: {
  label: string;
  count: number;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`rounded-full border px-3.5 py-1.5 font-body text-sm transition ${
        selected
          ? 'border-amber-marquee bg-amber-marquee/20 text-cream'
          : 'border-cream/20 text-cream-muted hover:border-cream/45 hover:text-cream'
      } focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee`}
    >
      {label}
      <span className="ml-1.5 text-xs text-cream-muted">{count}</span>
    </button>
  );
}

export default function TastePicker({
  movies,
  selectedGenres,
  selectedTags,
  onToggleGenre,
  onToggleTag,
}: TastePickerProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  /** How many movies carry each genre and tag. Drives both the counts and the
   * ordering, so the most useful choices come first. */
  const counts = useMemo(() => {
    const genre = new Map<string, number>();
    const tag = new Map<string, number>();
    for (const movie of movies) {
      for (const g of new Set(movie.genres)) {
        genre.set(g, (genre.get(g) ?? 0) + 1);
      }
      for (const t of new Set(movie.tags)) {
        tag.set(t, (tag.get(t) ?? 0) + 1);
      }
    }
    return { genre, tag };
  }, [movies]);

  const usableGenres = useMemo(
    () =>
      GENRES.filter((g) => (counts.genre.get(g) ?? 0) > 0).sort(
        (a, b) =>
          (counts.genre.get(b) ?? 0) - (counts.genre.get(a) ?? 0) ||
          GENRE_LABELS[a].localeCompare(GENRE_LABELS[b]),
      ),
    [counts],
  );

  const groupedTags = useMemo(() => {
    const out: { group: TagGroup; tags: Tag[] }[] = [];
    for (const group of TAG_GROUP_ORDER) {
      const tags = (TAG_GROUPS[group] as readonly Tag[])
        .filter((t) => (counts.tag.get(t) ?? 0) > 0)
        .sort(
          (a, b) => (counts.tag.get(b) ?? 0) - (counts.tag.get(a) ?? 0) || a.localeCompare(b),
        );
      if (tags.length) out.push({ group, tags });
    }
    return out;
  }, [counts]);

  const selectedGenreSet = useMemo(() => new Set(selectedGenres), [selectedGenres]);
  const selectedTagSet = useMemo(() => new Set(selectedTags), [selectedTags]);

  const label = (tag: string) =>
    tag.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

  return (
    <section aria-labelledby="taste-heading" className="mt-16">
      <h2
        id="taste-heading"
        className="font-display text-3xl leading-tight text-cream sm:text-4xl"
      >
        Or tell us what you like
      </h2>
      <p className="mt-2 font-body text-sm text-cream-muted">
        Pick as few or as many as you want. The number is how many films carry
        it. You can do this instead of naming films, or as well.
      </p>

      <div className="mt-7">
        <h3 className="font-body text-[11px] font-medium uppercase tracking-[0.24em] text-amber-marquee">
          Genres
        </h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {usableGenres.map((genre) => (
            <Chip
              key={genre}
              label={GENRE_LABELS[genre]}
              count={counts.genre.get(genre) ?? 0}
              selected={selectedGenreSet.has(genre)}
              onClick={() => onToggleGenre(genre)}
            />
          ))}
        </div>
      </div>

      {groupedTags.map(({ group, tags }) => {
        const isOpen = expanded[group] ?? false;
        const shown = isOpen ? tags : tags.slice(0, COLLAPSED_PER_GROUP);
        const hidden = tags.length - shown.length;
        return (
          <div key={group} className="mt-7">
            <h3 className="font-body text-[11px] font-medium uppercase tracking-[0.24em] text-amber-marquee">
              {TAG_GROUP_LABELS[group]}
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {shown.map((tag) => (
                <Chip
                  key={tag}
                  label={label(tag)}
                  count={counts.tag.get(tag) ?? 0}
                  selected={selectedTagSet.has(tag)}
                  onClick={() => onToggleTag(tag)}
                />
              ))}
              {/* Anything selected but folded away stays visible, so a choice
                  never disappears when the group collapses. */}
              {!isOpen &&
                tags
                  .slice(COLLAPSED_PER_GROUP)
                  .filter((t) => selectedTagSet.has(t))
                  .map((tag) => (
                    <Chip
                      key={tag}
                      label={label(tag)}
                      count={counts.tag.get(tag) ?? 0}
                      selected
                      onClick={() => onToggleTag(tag)}
                    />
                  ))}
              {hidden > 0 && (
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setExpanded((e) => ({ ...e, [group]: !e[group] }))
                  }
                  className="rounded-full px-3.5 py-1.5 font-body text-sm text-amber-marquee underline underline-offset-4 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
                >
                  Show {hidden} more
                </button>
              )}
              {isOpen && (
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setExpanded((e) => ({ ...e, [group]: !e[group] }))
                  }
                  className="rounded-full px-3.5 py-1.5 font-body text-sm text-amber-marquee underline underline-offset-4 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
                >
                  Show fewer
                </button>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
