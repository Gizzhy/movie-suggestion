import next from 'eslint-config-next';

/**
 * ESLint, flat config.
 *
 * `eslint-config-next` is Next's recommended set: its own rules for Next
 * pitfalls (next/no-img-element, next/no-html-link-for-pages and the rest),
 * plus React, React Hooks and the typescript-eslint layer.
 *
 * Note on TypeScript: typescript-eslint refuses to load against TypeScript 7
 * — it throws outright rather than warning — so this project is pinned to
 * TypeScript 6.0.3. See https://github.com/typescript-eslint/typescript-eslint/issues/10940
 * and lift the pin once that lands; `npm run typecheck` and `npm run build`
 * both pass on either version, so nothing else depends on the choice.
 */
const config = [
  {
    ignores: [
      '.next/**',
      'out/**',
      'node_modules/**',
      'next-env.d.ts',
    ],
  },
  ...next,
  {
    // Scripts are run by tsx from a terminal, not shipped to a browser, so
    // writing to stdout is the point rather than a mistake.
    files: ['scripts/**/*.ts'],
    rules: {
      'no-console': 'off',
    },
  },
];

export default config;
