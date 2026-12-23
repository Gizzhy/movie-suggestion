/**
 * The frame the impressum, the privacy notice and the 404 share.
 *
 * A Bebas title because that is what the site uses for a headline, a date or
 * subtitle under it, then running text styled by `.legal` in globals.css.
 * Narrower than the home page's measure on purpose: prose wants about 70
 * characters a line, and the 5xl the results grid needs would give it 130.
 */

import Link from 'next/link';

import { SITE_NAME } from '@/lib/site';

export default function LegalPage({
  title,
  standfirst,
  children,
}: {
  title: string;
  /** One line under the title: what this page is, or when it was updated. */
  standfirst?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-5xl px-5 pb-24 pt-14 sm:px-8 sm:pt-20">
      <Link
        href="/"
        className="inline-block rounded-sm font-body text-[11px] font-medium uppercase tracking-[0.28em] text-cream-muted transition-colors hover:text-amber-marquee focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-marquee"
      >
        ← {SITE_NAME}
      </Link>

      <h1 className="mt-6 font-display text-[clamp(2.5rem,9vw,4.5rem)] leading-[0.9] text-cream">
        {title}
      </h1>
      {standfirst && (
        <p className="mt-3 max-w-xl font-body text-sm text-cream-muted">
          {standfirst}
        </p>
      )}

      <div className="legal mt-10">{children}</div>
    </main>
  );
}
