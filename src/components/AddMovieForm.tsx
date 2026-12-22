'use client';

import { useEffect, useId, useRef, useState } from 'react';

import TitleCard from '@/components/TitleCard';
import { submitCommunityMovie, SUBMISSION_LIMITS } from '@/lib/community';
import {
  UNSURE,
  emptyDraft,
  findLikelyDuplicates,
  validateDraft,
  type Errors,
  type SubmissionDraft,
} from '@/lib/submission';
import {
  COUNTRIES,
  COUNTRY_LABELS,
  GENRES,
  GENRE_LABELS,
  INDUSTRIES,
  INDUSTRY_LABELS,
  LANGUAGES,
  LANGUAGE_LABELS,
  TAGS,
  TAG_GROUPS,
  TAG_GROUP_LABELS,
  TAG_GROUP_ORDER,
  TAG_LABELS,
  type Genre,
  type Tag,
} from '@/lib/taxonomy';
import type { Movie } from '@/types/movie';

/**
 * The "add a movie" form.
 *
 * A native <dialog> opened with showModal(), so focus trapping, Escape, the
 * backdrop and the top layer are the browser's job rather than a pile of
 * handlers that will be subtly wrong on some device.
 *
 * Three states: filling it in, being shown a possible duplicate, and done.
 * The duplicate step is a question, never a wall — two films really can share
 * a title and a year, and the person typing is the one who knows.
 */

type Phase = 'form' | 'duplicate' | 'saving' | 'done';

const toggle = <T,>(list: readonly T[], value: T): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

const sortedBy = <T extends string>(
  values: readonly T[],
  labels: Record<T, string>,
): T[] => [...values].sort((a, b) => labels[a].localeCompare(labels[b]));

export interface AddMovieFormProps {
  /** Pre-fills the title. The search that found nothing supplies it. */
  initialTitle: string;
  /** Everything already known, core and community, for the duplicate check. */
  corpus: readonly Movie[];
  onClose: () => void;
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="block font-body text-[11px] font-medium uppercase tracking-[0.2em] text-cream-muted"
      >
        {label}
      </label>
      {hint && (
        <p className="mt-1 font-body text-xs text-cream-muted/80">{hint}</p>
      )}
      <div className="mt-2">{children}</div>
      {error && (
        <p
          id={`${htmlFor}-error`}
          role="alert"
          className="mt-1.5 font-body text-sm text-amber-marquee"
        >
          {error}
        </p>
      )}
    </div>
  );
}

const inputClass =
  'w-full rounded-md border border-cream/25 bg-shell-base px-3 py-2.5 font-body text-base text-cream placeholder:text-cream-muted/60 focus-visible:border-amber-marquee focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-marquee';

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 font-body text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee ${
        on
          ? 'border-amber-marquee bg-amber-marquee/15 text-cream'
          : 'border-cream/20 text-cream-muted hover:border-cream/45 hover:text-cream'
      }`}
    >
      {children}
    </button>
  );
}

export default function AddMovieForm({
  initialTitle,
  corpus,
  onClose,
}: AddMovieFormProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [draft, setDraft] = useState<SubmissionDraft>(() =>
    emptyDraft(initialTitle),
  );
  const [errors, setErrors] = useState<Errors>({});
  const [phase, setPhase] = useState<Phase>('form');
  const [duplicates, setDuplicates] = useState<Movie[]>([]);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog?.isConnected || dialog.open) return;
    dialog.showModal();
  }, []);

  const field = <K extends keyof SubmissionDraft>(
    key: K,
    value: SubmissionDraft[K],
  ) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const close = () => {
    dialogRef.current?.close();
    onClose();
  };

  const attemptSave = async (skipDuplicateCheck: boolean) => {
    const { errors: found, payload } = validateDraft(draft);
    setErrors(found);
    if (!payload) {
      // Put the user on the first thing that is wrong rather than making them
      // hunt for it in a long form.
      const first = Object.keys(found)[0];
      document.getElementById(`${id}-${first}`)?.focus();
      return;
    }

    if (!skipDuplicateCheck) {
      const likely = findLikelyDuplicates(draft, corpus);
      if (likely.length > 0) {
        setDuplicates(likely);
        setPhase('duplicate');
        return;
      }
    }

    setPhase('saving');
    setFailure(null);
    const outcome = await submitCommunityMovie(payload);
    if (outcome.ok) {
      setPhase('done');
      return;
    }
    setPhase('form');
    setFailure(
      outcome.reason === 'unconfigured'
        ? 'Adding films is not switched on in this copy of the site, so there is nowhere to send it.'
        : outcome.reason === 'rejected'
          ? 'That was refused. Something in the form is not allowed — check the year and that every genre and tag came from the lists.'
          : 'We could not reach the server. Check your connection and try again; nothing was saved.',
    );
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby={`${id}-heading`}
      className="w-[min(46rem,calc(100vw-1.5rem))] rounded-xl border border-cream/20 bg-shell-raised p-0 text-cream backdrop:bg-black/75 open:animate-none"
    >
      <div className="max-h-[85dvh] overflow-y-auto p-5 sm:p-7">
        {phase === 'done' ? (
          <div>
            <h2
              id={`${id}-heading`}
              className="font-display text-3xl leading-tight text-cream"
            >
              Thank you — it is in the queue
            </h2>
            <p className="mt-4 font-body text-base leading-relaxed text-cream-muted">
              <span className="text-cream">{draft.title.trim()}</span> has been
              sent for review. It will appear in searches and suggestions once
              somebody has checked it over. Nothing else is needed from you.
            </p>
            <button
              type="button"
              onClick={close}
              className="mt-6 rounded-full bg-amber-marquee px-6 py-3 font-body text-sm font-semibold uppercase tracking-[0.16em] text-shell-base transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
            >
              Done
            </button>
          </div>
        ) : phase === 'duplicate' ? (
          <div>
            <h2
              id={`${id}-heading`}
              className="font-display text-3xl leading-tight text-cream"
            >
              Did you mean this one?
            </h2>
            <p className="mt-3 font-body text-base leading-relaxed text-cream-muted">
              {duplicates.length === 1
                ? 'We already have a film with this title from around this year.'
                : 'We already have films with this title from around this year.'}{' '}
              If yours is a different film — a remake, or another film that
              happens to share the name — carry on.
            </p>
            <ul className="mt-5 space-y-3">
              {duplicates.map((m) => (
                <li key={m.id}>
                  <TitleCard movie={m} size="stub" headingLevel={3} />
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={close}
                className="rounded-full bg-amber-marquee px-6 py-3 font-body text-sm font-semibold uppercase tracking-[0.16em] text-shell-base transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
              >
                Yes, that is it
              </button>
              <button
                type="button"
                onClick={() => void attemptSave(true)}
                className="rounded-full border border-cream/30 px-6 py-3 font-body text-sm text-cream transition hover:border-cream/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
              >
                No, mine is different
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void attemptSave(false);
            }}
            noValidate
          >
            <div className="flex items-start justify-between gap-4">
              <h2
                id={`${id}-heading`}
                className="font-display text-3xl leading-tight text-cream"
              >
                Add a film
              </h2>
              <button
                type="button"
                onClick={close}
                className="shrink-0 rounded-md border border-cream/20 px-3 py-1.5 font-body text-sm text-cream-muted transition hover:border-cream/50 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
              >
                Cancel
              </button>
            </div>
            <p className="mt-3 max-w-prose font-body text-sm leading-relaxed text-cream-muted">
              <span className="text-cream">Movies only, no TV series.</span> It
              goes into a queue and appears once somebody has checked it.
              If you are not sure about where a film is from, what industry
              made it or what language it is in, say so — a blank is easy to
              fill in later, a wrong answer has to be spotted first.
            </p>

            {failure && (
              <p
                role="alert"
                className="mt-5 rounded-md border border-amber-marquee/50 bg-amber-marquee/10 px-4 py-3 font-body text-sm text-cream"
              >
                {failure}
              </p>
            )}

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label="Title" htmlFor={`${id}-title`} error={errors.title}>
                  <input
                    id={`${id}-title`}
                    className={inputClass}
                    value={draft.title}
                    maxLength={SUBMISSION_LIMITS.title.max}
                    aria-invalid={Boolean(errors.title)}
                    aria-describedby={
                      errors.title ? `${id}-title-error` : undefined
                    }
                    onChange={(e) => field('title', e.target.value)}
                  />
                </Field>
              </div>

              <Field
                label="Year"
                htmlFor={`${id}-year`}
                error={errors.year}
                hint="The first public screening, festival premieres included."
              >
                <input
                  id={`${id}-year`}
                  className={inputClass}
                  inputMode="numeric"
                  value={draft.year}
                  placeholder="2021"
                  aria-invalid={Boolean(errors.year)}
                  aria-describedby={errors.year ? `${id}-year-error` : undefined}
                  onChange={(e) => field('year', e.target.value)}
                />
              </Field>

              <Field
                label="Director"
                htmlFor={`${id}-director`}
                error={errors.director}
                hint="Optional. Several? Separate them with commas."
              >
                <input
                  id={`${id}-director`}
                  className={inputClass}
                  value={draft.director}
                  maxLength={SUBMISSION_LIMITS.director.max}
                  onChange={(e) => field('director', e.target.value)}
                />
              </Field>

              <Field label="Country" htmlFor={`${id}-country`} error={errors.country}>
                <select
                  id={`${id}-country`}
                  className={inputClass}
                  value={draft.country}
                  onChange={(e) =>
                    field('country', e.target.value as SubmissionDraft['country'])
                  }
                >
                  <option value={UNSURE}>Not sure</option>
                  {sortedBy(COUNTRIES, COUNTRY_LABELS).map((c) => (
                    <option key={c} value={c}>
                      {COUNTRY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Industry" htmlFor={`${id}-industry`} error={errors.industry}>
                <select
                  id={`${id}-industry`}
                  className={inputClass}
                  value={draft.industry}
                  onChange={(e) =>
                    field('industry', e.target.value as SubmissionDraft['industry'])
                  }
                >
                  <option value={UNSURE}>Not sure</option>
                  {INDUSTRIES.map((i) => (
                    <option key={i} value={i}>
                      {INDUSTRY_LABELS[i]}
                    </option>
                  ))}
                </select>
              </Field>

              <div className="sm:col-span-2">
                <Field label="Language" htmlFor={`${id}-language`} error={errors.language}>
                  <select
                    id={`${id}-language`}
                    className={inputClass}
                    value={draft.language}
                    onChange={(e) =>
                      field('language', e.target.value as SubmissionDraft['language'])
                    }
                  >
                    <option value={UNSURE}>Not sure</option>
                    {sortedBy(LANGUAGES, LANGUAGE_LABELS).map((l) => (
                      <option key={l} value={l}>
                        {LANGUAGE_LABELS[l]}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </div>

            <fieldset className="mt-7" id={`${id}-genres`} tabIndex={-1}>
              <legend className="font-body text-[11px] font-medium uppercase tracking-[0.2em] text-cream-muted">
                Genres{' '}
                <span className="normal-case tracking-normal">
                  ({draft.genres.length} of {SUBMISSION_LIMITS.genres.max})
                </span>
              </legend>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {GENRES.map((g: Genre) => (
                  <Chip
                    key={g}
                    on={draft.genres.includes(g)}
                    onClick={() => field('genres', toggle(draft.genres, g))}
                  >
                    {GENRE_LABELS[g]}
                  </Chip>
                ))}
              </div>
              {errors.genres && (
                <p role="alert" className="mt-2 font-body text-sm text-amber-marquee">
                  {errors.genres}
                </p>
              )}
            </fieldset>

            <fieldset className="mt-7" id={`${id}-tags`} tabIndex={-1}>
              <legend className="font-body text-[11px] font-medium uppercase tracking-[0.2em] text-cream-muted">
                Tags{' '}
                <span className="normal-case tracking-normal">
                  ({draft.tags.length} of {SUBMISSION_LIMITS.tags.min}&ndash;
                  {SUBMISSION_LIMITS.tags.max})
                </span>
              </legend>
              <p className="mt-1 font-body text-xs text-cream-muted/80">
                What it feels like, what it is about, what happens, and where.
              </p>
              {TAG_GROUP_ORDER.map((group) => (
                <div key={group} className="mt-4">
                  <h3 className="font-body text-[11px] uppercase tracking-[0.18em] text-cream-muted/80">
                    {TAG_GROUP_LABELS[group]}
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(TAG_GROUPS[group] as readonly Tag[]).map((t) => (
                      <Chip
                        key={t}
                        on={draft.tags.includes(t)}
                        onClick={() => field('tags', toggle(draft.tags, t))}
                      >
                        {TAG_LABELS[t]}
                      </Chip>
                    ))}
                  </div>
                </div>
              ))}
              {errors.tags && (
                <p role="alert" className="mt-2 font-body text-sm text-amber-marquee">
                  {errors.tags}
                </p>
              )}
            </fieldset>

            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-cream/15 pt-6">
              <button
                type="submit"
                disabled={phase === 'saving'}
                className="rounded-full bg-amber-marquee px-7 py-3.5 font-body text-sm font-semibold uppercase tracking-[0.16em] text-shell-base transition hover:brightness-110 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-marquee"
              >
                {phase === 'saving' ? 'Sending…' : 'Send for review'}
              </button>
              <p className="font-body text-sm text-cream-muted">
                {TAGS.length} tags to choose from, grouped as in the picker.
              </p>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
