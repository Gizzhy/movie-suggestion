import type { Metadata } from 'next';

import LegalPage from '@/components/LegalPage';
import { CACHE_KEY, CACHE_TTL_MS } from '@/lib/community';
import {
  CONTACT_EMAIL,
  DATABASE,
  HOST,
  SITE_NAME,
  SITE_URL,
} from '@/lib/site';
import { STORAGE_KEY } from '@/lib/storage';

export const metadata: Metadata = {
  title: 'Privacy',
  description: `What ${SITE_NAME} stores, what it sends, and what it does not do.`,
  alternates: { canonical: '/privacy/' },
};

/**
 * What the site actually does with data.
 *
 * Every claim here was read off the code, and the two storage keys and the
 * cache lifetime are imported rather than retyped, so renaming a key cannot
 * leave this page quietly wrong. The things worth checking against if any of
 * it changes:
 *
 *   src/lib/storage.ts    the saved selection
 *   src/lib/community.ts  the Firestore read, the cache, the submission write
 *   src/lib/submission.ts the exact fields a submission carries
 *   src/app/layout.tsx    the fonts, which next/font self-hosts
 */

const cacheHours = Math.round(CACHE_TTL_MS / 3_600_000);

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      standfirst={`What ${SITE_NAME} stores, what it sends, and what it does not do. Written from the code, not from a template.`}
    >
      <h2>The short version</h2>
      <p>
        There are no accounts, no cookies, no analytics and no advertising.
        Nothing you pick is sent anywhere: the suggestions are worked out in
        your browser from a list of films that ships with the page. Two things
        do leave your browser, and both are described below — the site asks a
        database for films other visitors have added, and it writes a film
        there if you choose to add one.
      </p>

      <h2>Stored on your device</h2>
      <p>
        The site uses your browser&rsquo;s local storage. It is not a cookie and
        is never sent to a server; it stays on the device until you clear it.
        There are two entries:
      </p>
      <ul>
        <li>
          <code>{STORAGE_KEY}</code> — the films you have picked and the genres
          and tags you have chosen, as a list of identifiers. This is what lets
          you come back and still have your picks. Marking a suggestion
          &ldquo;already seen it&rdquo; adds it to the same list.
        </li>
        <li>
          <code>{CACHE_KEY}</code> — a copy of the approved films other visitors
          have added, kept for {cacheHours === 1 ? 'an hour' : `${cacheHours} hours`}{' '}
          so that moving around the site does not ask the database the same
          question again.
        </li>
      </ul>
      <p>
        Neither contains a name, an email address, an identifier for you, or
        anything that could be used to recognise you somewhere else. To remove
        both, clear site data for this site in your browser&rsquo;s settings. The
        site works perfectly well afterwards; it has simply forgotten your
        picks.
      </p>
      <p className="aside">
        If local storage is unavailable — private browsing, or a full quota —
        nothing breaks. Your picks last as long as the tab does.
      </p>

      <h2>Requests to the database</h2>
      <p>
        Films added by visitors live in {DATABASE.name}, run by{' '}
        {DATABASE.operator}. When you open the site and the local copy above is
        not fresh, your browser asks that database directly for the films that
        have been approved. The request asks for approved films and nothing
        else; it does not say who is asking, because the site has no idea
        either.
      </p>
      <p>
        That request is an ordinary web request, so it necessarily carries your
        IP address and the usual headers to Google&rsquo;s servers, the same way
        loading any page does. What Google does with that is covered by{' '}
        <a href={DATABASE.privacyUrl} rel="noopener noreferrer" target="_blank">
          Google&rsquo;s privacy policy
        </a>
        . If the database is unreachable, slow, or switched off, the site uses
        the films that came with the page and says nothing about it.
      </p>

      <h2>Adding a film</h2>
      <p>
        If you add a film the site does not have, what gets written is only a
        description of the film:
      </p>
      <ul>
        <li>the title and the year</li>
        <li>the director, if you give one</li>
        <li>
          country, industry and main language, each chosen from a fixed list,
          and each of which you may leave as &ldquo;Not sure&rdquo;
        </li>
        <li>one to three genres and three to seven tags, from fixed lists</li>
        <li>the time the database recorded it, taken from the server clock</li>
      </ul>
      <p>
        There is no name field, no email field and no comment field, and
        nothing about you is attached to the record. A submission is not
        published when you send it: it waits until it has been read and
        approved by hand, and most of the site&rsquo;s visitors will never see
        one that is not. Approved films stay on the site as part of the list.
        Please do not type anything personal into the title or director box —
        there is nowhere for it to go but the film list.
      </p>
      <p>
        To have a film you added removed, write to{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with the title.
        Since nothing identifies you as its sender, the title is the only way
        to find it.
      </p>

      <h2>Hosting</h2>
      <p>
        The site is a set of static files served by {HOST.name} ({HOST.operator}
        ). Serving a page means the host handles your IP address and request
        headers, and it keeps server logs of its own for a limited time to run
        and secure the service. See{' '}
        <a href={HOST.privacyUrl} rel="noopener noreferrer" target="_blank">
          {HOST.name}&rsquo;s privacy notice
        </a>
        . Nobody running this site can see those logs as a record of you.
      </p>

      <h2>What the site does not load</h2>
      <p>
        Apart from the database request above, every file the page needs comes
        from {new URL(SITE_URL).host}. In particular:
      </p>
      <ul>
        <li>
          the two typefaces are built into the site and served from it, not
          fetched from Google Fonts
        </li>
        <li>there is no analytics, no tag manager and no error reporting</li>
        <li>there are no advertisements and no advertising identifiers</li>
        <li>
          there are no embeds, no social buttons, and no images from anywhere
          else — the site has no film posters at all, by design
        </li>
      </ul>

      <h2>Legal basis and consent</h2>
      <p>
        No consent banner is shown because there is nothing to consent to. The
        two local-storage entries are strictly necessary for the service you
        asked for — remembering your picks is the service — which is the
        exception in § 25 (2) TDDDG and the ePrivacy Directive. Keeping and
        showing the film list, including films visitors have added, rests on a
        legitimate interest in running the site at all (Art. 6 (1) (f) GDPR).
        No personal data is processed for any other purpose, because none is
        collected.
      </p>

      <h2>Your rights</h2>
      <p>
        Under the GDPR you have the right to ask what is held about you, to
        have it corrected or erased, to restrict or object to its processing,
        to receive it in a portable form, and to complain to a supervisory
        authority.
      </p>
      <p>
        In practice there is almost nothing here to exercise them against: the
        data on your device is yours to delete in one click of your
        browser&rsquo;s settings, and a submitted film carries nothing that
        points back to you. If you think something about you is on the site
        anyway, write to{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and say what it
        is.
      </p>

      <h2>Changes</h2>
      <p>
        If what the site does with data changes, this page changes with it. It
        describes the code as it is now, not what it might do later.
      </p>

      <h2>Contact</h2>
      <p>
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. The postal
        address is on the{' '}
        <a href="/impressum/">impressum</a>.
      </p>
    </LegalPage>
  );
}
