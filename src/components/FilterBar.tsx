'use client';

import { useState } from 'react';

import {
  activeFilterCount,
  type FilterOption,
  type FilterOptions,
  type Filters,
} from '@/lib/filters';
import {
  COUNTRY_LABELS,
  INDUSTRY_LABELS,
  LANGUAGE_LABELS,
  type CountryCode,
  type Industry,
  type LanguageCode,
} from '@/lib/taxonomy';

/**
 * Industry, country and language filters.
 *
 * Only values some movie actually has are offered, so a chip can never promise
 * a filter that returns nothing on its own. Industries are few enough to show
 * outright; countries and languages run to about thirty each, so those start
 * folded at eight — the same shape as the taste picker, and for the same
 * reason. A value the user has already selected is always shown, even when it
 * would otherwise be folded away, so a filter can never be on and invisible.
 */

const COLLAPSED = 8;

interface ChipGroupProps<T extends string> {
  id: string;
  legend: string;
  options: FilterOption<T>[];
  selected: readonly T[];
  labels: Record<T, string>;
  onToggle: (value: T) => void;
  collapsible?: boolean;
}

function ChipGroup<T extends string>({
  id,
  legend,
  options,
  selected,
  labels,
  onToggle,
  collapsible = false,
}: ChipGroupProps<T>) {
  const [expanded, setExpanded] = useState(false);
  if (options.length === 0) return null;

  const visible =
    !collapsible || expanded
      ? options
      : options.filter(
          (o, i) => i < COLLAPSED || selected.includes(o.value),
        );
  const hidden = options.length - visible.length;

  return (
    <fieldset className="mt-5 first:mt-0">
      <legend className="font-body text-[11px] font-medium uppercase tracking-[0.2em] text-cream-muted">
        {legend}
      </legend>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {visible.map((option) => {
          const on = selected.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(option.value)}
              className={`rounded-full border px-3 py-1.5 font-body text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee ${
                on
                  ? 'border-amber-marquee bg-amber-marquee/15 text-cream'
                  : 'border-cream/20 text-cream-muted hover:border-cream/45 hover:text-cream'
              }`}
            >
              {labels[option.value]}
              <span className="ml-1.5 text-xs text-cream-muted/70">
                {option.count}
              </span>
            </button>
          );
        })}
        {hidden > 0 && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={id}
            onClick={() => setExpanded(true)}
            className="rounded-full px-3 py-1.5 font-body text-sm text-amber-marquee underline underline-offset-4 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
          >
            Show {hidden} more
          </button>
        )}
        {collapsible && expanded && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={id}
            onClick={() => setExpanded(false)}
            className="rounded-full px-3 py-1.5 font-body text-sm text-amber-marquee underline underline-offset-4 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
          >
            Show fewer
          </button>
        )}
      </div>
    </fieldset>
  );
}

export interface FilterBarProps {
  options: FilterOptions;
  filters: Filters;
  onToggleIndustry: (value: Industry) => void;
  onToggleCountry: (value: CountryCode) => void;
  onToggleLanguage: (value: LanguageCode) => void;
  onClear: () => void;
}

export default function FilterBar({
  options,
  filters,
  onToggleIndustry,
  onToggleCountry,
  onToggleLanguage,
  onClear,
}: FilterBarProps) {
  const active = activeFilterCount(filters);

  return (
    <section
      aria-labelledby="filters-heading"
      className="rounded-xl border border-cream/15 bg-shell-raised/60 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h3
          id="filters-heading"
          className="font-body text-[11px] font-medium uppercase tracking-[0.24em] text-amber-marquee"
        >
          Narrow it down
          {active > 0 && (
            <span className="ml-2 normal-case tracking-normal text-cream-muted">
              {active} on
            </span>
          )}
        </h3>
        {active > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="font-body text-sm text-amber-marquee underline underline-offset-4 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
          >
            Clear filters
          </button>
        )}
      </div>
      <p className="mt-2 font-body text-sm text-cream-muted">
        Filters decide which films are eligible. They never change how well a
        film matches.
      </p>

      <div id="filter-groups" className="mt-5">
        <ChipGroup
          id="filter-industries"
          legend="Industry"
          options={options.industries}
          selected={filters.industries}
          labels={INDUSTRY_LABELS}
          onToggle={onToggleIndustry}
        />
        <ChipGroup
          id="filter-countries"
          legend="Country"
          options={options.countries}
          selected={filters.countries}
          labels={COUNTRY_LABELS}
          onToggle={onToggleCountry}
          collapsible
        />
        <ChipGroup
          id="filter-languages"
          legend="Language"
          options={options.languages}
          selected={filters.languages}
          labels={LANGUAGE_LABELS}
          onToggle={onToggleLanguage}
          collapsible
        />
      </div>
    </section>
  );
}
