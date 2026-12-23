import type { Metadata } from 'next';
import { Bebas_Neue, Inter } from 'next/font/google';

import Footer from '@/components/Footer';
import { SITE_NAME, SITE_URL } from '@/lib/site';

import './globals.css';

/** Movie titles. Condensed, uppercase-only — it is the stand-in for a poster. */
const display = Bebas_Neue({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

/** Everything else. */
const body = Inter({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

const TAGLINE = 'Tell it what you have watched. It tells you what to watch next.';

/**
 * Site-wide metadata. Each page sets its own `title`, which the template
 * below suffixes; the home page overrides `title.absolute` so it does not
 * read "Movies Suggestion · Movies Suggestion".
 *
 * `metadataBase` is what makes the relative image paths below resolve to
 * absolute URLs in the tags — a social card with a relative og:image is
 * simply not shown.
 *
 * There is deliberately no `alternates.canonical` here. Metadata is merged
 * down the tree, so one in the layout would put `<link rel="canonical"
 * href="/">` on the privacy page too and tell a crawler it is a duplicate of
 * the home page. Each page states its own.
 *
 * The icons are not listed here. Next picks up `icon.svg`, `apple-icon.png`
 * and `favicon.ico` from this directory by their filenames, and listing them
 * as well would emit each tag twice.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — what to watch next`,
    template: `%s · ${SITE_NAME}`,
  },
  description:
    'Name a few films you have seen, or just the kinds of film you like, and ' +
    'get suggestions worked out in your browser. Nollywood, Hollywood, ' +
    'Bollywood, Korean and more. No account, no tracking.',
  applicationName: SITE_NAME,
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: `${SITE_NAME} — what to watch next`,
    description: TAGLINE,
    url: '/',
    locale: 'en',
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NAME} — what to watch next`,
    description: TAGLINE,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      {/* A column so the footer can be pushed to the bottom of a short page
          by its own `mt-auto`, without a min-height calculation that has to
          know how tall the footer is. */}
      <body className="flex min-h-[100dvh] flex-col font-body antialiased">
        {children}
        <Footer />
      </body>
    </html>
  );
}
