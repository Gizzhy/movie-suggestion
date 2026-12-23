import type { Metadata } from 'next';
import Link from 'next/link';

import { SITE_NAME } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Nothing on this screen',
  description: `That page is not part of ${SITE_NAME}.`,
  // No `robots` here: Next already puts `noindex` on the 404, and a second
  // meta robots tag beside it is noise.
};

/**
 * The 404.
 *
 * In a static export this becomes out/404.html, which Netlify serves for any
 * path it does not have. It is deliberately a dead end with one way out: a
 * 404 that offers a search box people then type a film into, and get nothing
 * from, is worse than one that admits the page is not there.
 *
 * No TitleCard. The card's whole job is to stand in for a film's poster, and
 * there is no film here.
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-5 py-20 sm:px-8">
      <p className="font-body text-[11px] font-medium uppercase tracking-[0.28em] text-amber-marquee">
        404
      </p>
      <h1 className="mt-5 max-w-3xl font-display text-[clamp(3rem,13vw,7rem)] leading-[0.88] text-cream">
        Nothing on this screen
      </h1>
      <p className="mt-6 max-w-md font-body text-base leading-relaxed text-cream-muted">
        That page is not part of {SITE_NAME}. It may have been a typed address,
        or a link to something that was never here.
      </p>
      <p className="mt-10">
        <Link
          href="/"
          className="inline-block rounded-sm border border-amber-marquee/60 px-6 py-3 font-body text-[11px] font-medium uppercase tracking-[0.24em] text-amber-marquee transition-colors hover:bg-amber-marquee hover:text-shell-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-marquee"
        >
          Find something to watch
        </Link>
      </p>
    </main>
  );
}
