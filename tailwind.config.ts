import type { Config } from 'tailwindcss';

/**
 * Colours come from CSS custom properties holding RGB channels, so the
 * `<alpha-value>` placeholder can build opacity variants such as
 * `text-cream/85`. A hex inside a `var()` cannot do this: Tailwind emits no
 * rule at all and the class silently does nothing.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        shell: {
          base: 'rgb(var(--shell-base) / <alpha-value>)',
          raised: 'rgb(var(--shell-raised) / <alpha-value>)',
        },
        cream: {
          DEFAULT: 'rgb(var(--shell-cream) / <alpha-value>)',
          muted: 'rgb(var(--shell-cream-muted) / <alpha-value>)',
        },
        amber: {
          marquee: 'rgb(var(--shell-amber) / <alpha-value>)',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'ui-sans-serif', 'system-ui'],
        body: ['var(--font-body)', 'ui-sans-serif', 'system-ui'],
      },
    },
  },
  plugins: [],
};

export default config;
