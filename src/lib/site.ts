/**
 * The site's own facts: what it is called, where it lives, who runs it.
 *
 * Everything a legal page needs is here rather than typed into the pages, so
 * there is one place to correct a detail and one place for the build gate to
 * look.
 *
 * Fields the operator has to supply are `PENDING`. They are not guesses and
 * must never be filled in with a plausible-looking name or address: an
 * impressum naming the wrong person is worse than one that says it is not
 * finished. `npm run build` refuses to produce a production build while any
 * of them is still pending — see `scripts/check-placeholders.ts`.
 */

export const SITE_NAME = 'Movies Suggestion';

export const SITE_URL = 'https://movie-suggestionss.netlify.app';

/**
 * Who the site is hosted by, named in the privacy notice because serving a
 * page means the host necessarily handles the visitor's IP address.
 *
 * Taken from the deployment: `SITE_URL` is a netlify.app address. If the site
 * moves, this and the sentence in `src/app/privacy/page.tsx` that names the
 * host's own privacy notice are the two places to change.
 */
export const HOST = {
  name: 'Netlify',
  operator: 'Netlify, Inc.',
  privacyUrl: 'https://www.netlify.com/privacy/',
} as const;

/** Firestore's operator, named for the same reason as the host. */
export const DATABASE = {
  name: 'Google Cloud Firestore',
  operator: 'Google Ireland Limited / Google LLC',
  privacyUrl: 'https://policies.google.com/privacy',
} as const;

export const CONTACT_EMAIL = 'gideonakinlotan16@gmail.com';

/**
 * A detail the operator must supply before launch.
 *
 * The `hint` is what the page shows in place of the value and what the build
 * gate prints, so it should say what is wanted, not merely that something is
 * missing.
 */
export interface Pending {
  readonly pending: true;
  readonly hint: string;
}

const PENDING = (hint: string): Pending => ({ pending: true, hint });

export const isPending = (v: unknown): v is Pending =>
  typeof v === 'object' && v !== null && (v as Pending).pending === true;

/**
 * The impressum's contents. German law (§5 DDG, formerly §5 TMG) wants a
 * name and a postal address that post can actually be delivered to, which is
 * not something this file can invent.
 */
export interface ImpressumFields {
  name: string | Pending;
  street: string | Pending;
  city: string | Pending;
  country: string | Pending;
  responsible: string | Pending;
  email: string;
}

/*
 * Typed as `string | Pending` on purpose rather than inferred. Once every
 * field is filled in, an inferred type would be all strings, and the
 * `isPending` checks below would stop compiling just as they stopped being
 * needed — which is a confusing way to be told the job is done.
 */
export const IMPRESSUM: ImpressumFields = {
  /** Legal name of the person or company responsible. */
  name: PENDING('the full legal name of the person or company running the site'),
  /** Street and number. A PO box does not satisfy §5 DDG. */
  street: PENDING('street and house number — a PO box is not enough'),
  /** Postcode and town. */
  city: PENDING('postcode and town'),
  /** Country, written out. */
  country: PENDING('country'),
  /**
   * The person answerable for the content. Usually the same as `name`; it is
   * a separate field because it is a separate legal requirement (§18 (2)
   * MStV) and the two can differ.
   */
  responsible: PENDING(
    'the person answerable for the content — usually the same name again',
  ),
  email: CONTACT_EMAIL,
};

/** Every impressum field still waiting on the operator, in page order. */
export function pendingImpressumFields(): { field: string; hint: string }[] {
  return Object.entries(IMPRESSUM)
    .filter(([, value]) => isPending(value))
    .map(([field, value]) => ({
      field,
      hint: isPending(value) ? value.hint : '',
    }));
}

/**
 * Throw if a production build is being made with details still pending.
 *
 * `scripts/check-placeholders.ts` is the gate that gives a readable message;
 * this is the one that cannot be walked around by running `next build`
 * directly, because the impressum page evaluates it while being prerendered.
 * In development it does nothing, so the page renders with its placeholders
 * visible and can be worked on.
 */
export function assertNothingPending(): void {
  if (process.env.NODE_ENV !== 'production') return;
  const pending = pendingImpressumFields();
  if (pending.length === 0) return;
  throw new Error(
    `Refusing to build: ${pending.length} impressum detail(s) still unfilled ` +
      `in src/lib/site.ts — ${pending.map((p) => p.field).join(', ')}. ` +
      'Run `npm run build` for the full list.',
  );
}
