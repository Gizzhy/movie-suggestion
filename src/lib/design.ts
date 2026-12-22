/**
 * Design tokens. The direction is a cinema just as the lights go down: warm
 * near-black, cream text, one marquee-amber accent.
 *
 * Every genre colour is a deep "gel" — the colours a lighting desk throws, kept
 * inside a narrow value band so they differ by hue rather than brightness. That
 * band is what lets cream text clear WCAG AA on all eighteen. The band is not a
 * stylistic preference: `npm run contrast` fails the build-time check if any
 * colour drifts out of it, so new genres have to earn their place.
 */

import type { Genre } from '@/lib/taxonomy';

/**
 * Compositing constants. The card lays a highlight over the surface and the
 * stamp lays an ink plate over that, so the background under text is never the
 * raw surface colour. These are the values `npm run contrast` composites with,
 * and globals.css is checked against them — if the two drift, the check fails.
 */
export const COMPOSITE = {
  /** White, top of card: the "projector catching dust" lift. */
  highlightAlpha: 0.07,
  /** Opacity of secondary text (genre, industry) on a surface. */
  labelAlpha: 0.85,
  /** Black plate behind the community stamp, so amber clears AA. */
  stampPlate: 0.35,
  /** Opacity of the hairline rule on a surface. Decorative, not text. */
  ruleAlpha: 0.25,
} as const;

/** The room. */
export const SHELL = {
  /** Warm near-black: a dimmed auditorium, not a black screen. */
  base: '#14110F',
  /** One step up, for cards and wells that sit on the base. */
  raised: '#1D1916',
  /** Cream, not white — projector light on a screen. */
  cream: '#F5EFE3',
  /** Cream at reading weight for secondary text on the shell. */
  creamMuted: '#B8AE9E',
  /** The marquee bulb. The only accent, used sparingly. */
  amber: '#FFB22E',
} as const;

/**
 * Per-genre surface. `grain` sets how coarse the texture reads (0-1 opacity)
 * and `grainScale` how large the grain is in px, so horror can sit heavier than
 * animation without needing its own asset.
 */
export interface GenreSurface {
  /** Card background. Cream text must clear 4.5:1 on it. */
  color: string;
  /**
   * Grain strength, 0-1. The grain is composited with `multiply`, so it can
   * only darken the surface, never lighten it. That is deliberate: a texture
   * that only darkens can never push text below the contrast it was checked
   * at, so the check only has to consider the highlight.
   */
  grain: number;
  grainScale: number;
}

export const GENRE_SURFACE: Record<Genre, GenreSurface> = {
  action: { color: '#8A1C1C', grain: 0.2, grainScale: 180 },
  adventure: { color: '#1C5647', grain: 0.17, grainScale: 200 },
  animation: { color: '#4A2270', grain: 0.1, grainScale: 240 },
  biography: { color: '#2C4463', grain: 0.15, grainScale: 200 },
  comedy: { color: '#5F460D', grain: 0.14, grainScale: 210 },
  crime: { color: '#242930', grain: 0.22, grainScale: 160 },
  documentary: { color: '#374539', grain: 0.24, grainScale: 150 },
  drama: { color: '#64203A', grain: 0.16, grainScale: 200 },
  family: { color: '#255127', grain: 0.12, grainScale: 230 },
  fantasy: { color: '#412C72', grain: 0.13, grainScale: 220 },
  historical: { color: '#55401F', grain: 0.21, grainScale: 170 },
  horror: { color: '#3A1012', grain: 0.3, grainScale: 140 },
  musical: { color: '#7E2050', grain: 0.12, grainScale: 230 },
  mystery: { color: '#282D58', grain: 0.19, grainScale: 180 },
  romance: { color: '#7E243F', grain: 0.13, grainScale: 220 },
  'sci-fi': { color: '#154152', grain: 0.16, grainScale: 200 },
  thriller: { color: '#653012', grain: 0.2, grainScale: 175 },
  war: { color: '#454527', grain: 0.23, grainScale: 160 },
} as const;

/** Fallback for a movie with no genres, so the card never renders bare. */
export const NEUTRAL_SURFACE: GenreSurface = {
  color: '#2B2521',
  grain: 0.18,
  grainScale: 190,
};

export const surfaceFor = (genres: readonly Genre[]): GenreSurface =>
  GENRE_SURFACE[genres[0]] ?? NEUTRAL_SURFACE;

/** The three sizes a TitleCard comes in. */
export type TitleCardSize = 'stub' | 'card' | 'feature';

export const TITLE_CARD_SIZES: readonly TitleCardSize[] = [
  'stub',
  'card',
  'feature',
];

/**
 * Measured advance widths for Bebas Neue, uppercased, at the letter-spacing the
 * title uses. Taken across all 150 core titles rendered in the browser, not
 * estimated: see the calibration note in CLAUDE.md.
 *
 * `perChar` is the 90th-percentile em width per character, used to decide how
 * much text fits on a line. `perCharWord` is the worst single word seen, used
 * to keep an ordinary word like "Rashomon" from being broken across lines.
 */
export const BEBAS_ADVANCE = {
  perChar: 0.405,
  perCharWord: 0.482,
  /** Shaves the fit so a title never lands exactly on the boundary. */
  safety: 0.96,
} as const;
