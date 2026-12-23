/**
 * The preview page is a development tool — every genre at every TitleCard
 * size, for judging the design system by eye. It is not part of the site.
 *
 * Rather than ship it and hide it, the route simply does not exist in a
 * production build: `src/app/preview/page.dev.tsx` is only a page when
 * `dev.tsx` is a page extension, which it is in `next dev` and is not in
 * `next build`. The directory is then a directory with no page in it, so
 * nothing is generated, nothing is routed, and nothing can be found by
 * guessing the URL.
 *
 * `npm run typecheck` and `npm run lint` still cover the file, so it cannot
 * rot quietly.
 */
const isDev = process.env.NODE_ENV === 'development';

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  images: { unoptimized: true },
  trailingSlash: true,
  pageExtensions: isDev ? ['dev.tsx', 'tsx', 'ts'] : ['tsx', 'ts'],
};

export default nextConfig;
