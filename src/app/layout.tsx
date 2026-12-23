import type { Metadata } from 'next';
import { Bebas_Neue, Inter } from 'next/font/google';

import Footer from '@/components/Footer';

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

export const metadata: Metadata = {
  title: 'Movie Suggestions',
  description: 'Pick what you have watched, get something new to watch.',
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
