import type { Metadata } from 'next';

import Home from '@/components/Home';
import { SITE_NAME } from '@/lib/site';

/**
 * `absolute` rather than a plain string: the root layout's template appends
 * the site name to every title, and the home page's title is already the
 * site name.
 */
export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} — what to watch next` },
  alternates: { canonical: '/' },
};

export default function Page() {
  return <Home />;
}
