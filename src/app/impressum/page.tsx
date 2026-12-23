import type { Metadata } from 'next';

import LegalPage from '@/components/LegalPage';
import {
  assertNothingPending,
  CONTACT_EMAIL,
  IMPRESSUM,
  isPending,
  SITE_NAME,
  type Pending,
} from '@/lib/site';

export const metadata: Metadata = {
  title: 'Impressum',
  description: `Who runs ${SITE_NAME}, and how to reach them.`,
  alternates: { canonical: '/impressum/' },
  // Nothing here is worth a search result, and an address in one is worse
  // than useless. Still followed, so the links out are not orphaned.
  robots: { index: false, follow: true },
};

/**
 * One line of the address, or a clearly marked gap where it will go.
 *
 * The gap is never filled with something plausible. An impressum exists so
 * that a reader knows exactly who is behind a site; a made-up name defeats
 * the whole point of having one and is worse than an obviously unfinished
 * page.
 */
function Value({ of }: { of: string | Pending }) {
  if (!isPending(of)) return <>{of}</>;
  return <span className="pending">To be filled in: {of.hint}</span>;
}

export default function ImpressumPage() {
  // The second of the two build gates. `npm run build` runs
  // scripts/check-placeholders.ts first and prints something readable; this
  // one is here so that `next build` on its own cannot slip a production
  // build out with the address still unwritten. It does nothing in
  // development, so the placeholders above stay visible while working.
  assertNothingPending();

  return (
    <LegalPage
      title="Impressum"
      standfirst={`Information required by § 5 DDG and § 18 (2) MStV about who provides ${SITE_NAME}.`}
    >
      <h2>Provider</h2>
      <dl>
        <dt>Name</dt>
        <dd>
          <Value of={IMPRESSUM.name} />
        </dd>
        <dt>Address</dt>
        <dd>
          <Value of={IMPRESSUM.street} />
          <br />
          <Value of={IMPRESSUM.city} />
          <br />
          <Value of={IMPRESSUM.country} />
        </dd>
        <dt>Email</dt>
        <dd>
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </dd>
      </dl>

      <h2>Responsible for the content</h2>
      <p>
        <Value of={IMPRESSUM.responsible} />
      </p>
      <p className="aside">At the address above.</p>

      <h2>What this site is</h2>
      <p>
        {SITE_NAME} suggests films. You name a few you have watched, or pick the
        kinds of film you like, and it works out what to offer you. The working
        out happens in your browser: there is no server behind this site and no
        film service is asked anything about you.
      </p>
      <p>
        The film descriptions, genres and tags are written by hand for this
        site. Film titles, the names of directors and the facts of a film&rsquo;s
        release are matters of record and are used here to describe the films,
        not to claim any association with the people who made them.
      </p>

      <h2>Films added by visitors</h2>
      <p>
        Anyone can suggest a film this site does not have. A suggestion is a
        title, a year, a director and a handful of labels from fixed lists —
        nothing is published until it has been read and approved, and nothing
        in a suggestion is a review or an opinion. If a suggestion naming you
        or your work is on the site and you would rather it were not, write to{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and it will be
        taken down.
      </p>

      <h2>Liability for links</h2>
      <p>
        Pages elsewhere that this site links to are their authors&rsquo;
        responsibility. They were unobjectionable when the link was made; this
        site cannot keep watching them, and a link will be removed if it is
        pointed out as a problem.
      </p>

      <h2>Dispute resolution</h2>
      <p>
        The European Commission provides a platform for online dispute
        resolution at{' '}
        <a
          href="https://ec.europa.eu/consumers/odr/"
          rel="noopener noreferrer"
          target="_blank"
        >
          ec.europa.eu/consumers/odr
        </a>
        . There is nothing to buy here, so there is unlikely to be anything to
        dispute, but the address is given for completeness. This site is not
        willing and not obliged to take part in dispute resolution proceedings
        before a consumer arbitration board.
      </p>
    </LegalPage>
  );
}
