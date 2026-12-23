/**
 * The footer, on every page because it is rendered in the root layout.
 *
 * Deliberately quiet. The legal links have to be reachable from everywhere,
 * which is not the same as being loud: a thin rule, muted text, and the
 * marquee amber kept for hover so it reads as the room's house lights rather
 * than part of the show.
 *
 * Not a client component — it has no state and no handlers, so it costs the
 * bundle nothing.
 */

import Link from 'next/link';

import { CONTACT_EMAIL, SITE_NAME } from '@/lib/site';

const linkClass =
  'rounded-sm underline decoration-cream/25 underline-offset-4 ' +
  'transition-colors hover:text-amber-marquee hover:decoration-amber-marquee ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 ' +
  'focus-visible:outline-amber-marquee';

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-cream/10 px-5 py-8 sm:px-8">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 sm:flex-row sm:items-baseline sm:justify-between">
        <p className="font-body text-[11px] uppercase tracking-[0.24em] text-cream-muted">
          {SITE_NAME}
        </p>
        <nav aria-label="Legal and contact">
          <ul className="flex flex-wrap items-baseline gap-x-6 gap-y-2 font-body text-sm text-cream-muted">
            <li>
              <Link href="/impressum/" className={linkClass}>
                Impressum
              </Link>
            </li>
            <li>
              <Link href="/privacy/" className={linkClass}>
                Privacy
              </Link>
            </li>
            <li>
              <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
                Contact
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
