/**
 * Fails if any text the design system renders misses WCAG AA (4.5:1).
 *
 * The point of this check is that it composites what is actually painted, not
 * the nominal surface colour. A TitleCard lays a white highlight over the genre
 * colour, and the community stamp lays a black plate over that, so the
 * background under a given piece of text is never the raw hex in design.ts.
 * Checking the hex alone passes colours that fail on screen.
 *
 * The grain is composited with `multiply` and so can only darken; a darker
 * background can only raise contrast against cream or amber, which is why it
 * does not appear here.
 *
 * Every pair is held to the 4.5:1 normal-text bar, including the large title,
 * rather than taking AA's 3:1 large-text allowance.
 *
 * Run with `npm run contrast`.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { AA_NORMAL, contrast, mix, ratio } from '../src/lib/contrast';
import {
  COMPOSITE,
  GENRE_SURFACE,
  NEUTRAL_SURFACE,
  SHELL,
  type GenreSurface,
} from '../src/lib/design';
import { GENRES, type Genre } from '../src/lib/taxonomy';

const WHITE = '#ffffff';
const BLACK = '#000000';

const failures: string[] = [];
const rows: string[] = [];

function check(label: string, fg: string, bg: string, min = AA_NORMAL): void {
  const r = contrast(fg, bg);
  const ok = r >= min;
  if (!ok) failures.push(`${label}: ${ratio(r)}, needs ${min}:1`);
  rows.push(`  ${ok ? 'ok  ' : 'FAIL'} ${ratio(r).padStart(7)}  ${label}`);
}

/* ---- globals.css must agree with the tokens it mirrors ------------------ */

function checkCssInSync(): void {
  const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8');

  const num = (name: string): number | null => {
    const m = new RegExp(`--${name}:\\s*([0-9.]+)\\s*;`).exec(css);
    return m ? Number(m[1]) : null;
  };
  const channels = (name: string): string | null => {
    const m = new RegExp(`--${name}:\\s*(\\d+)\\s+(\\d+)\\s+(\\d+)\\s*;`).exec(css);
    if (!m) return null;
    return (
      '#' +
      m
        .slice(1, 4)
        .map((v) => Number(v).toString(16).padStart(2, '0'))
        .join('')
    );
  };

  const expectedColours: [string, string][] = [
    ['shell-base', SHELL.base],
    ['shell-raised', SHELL.raised],
    ['shell-cream', SHELL.cream],
    ['shell-cream-muted', SHELL.creamMuted],
    ['shell-amber', SHELL.amber],
  ];
  for (const [cssVar, hex] of expectedColours) {
    const got = channels(cssVar);
    if (got === null) {
      failures.push(`globals.css is missing --${cssVar}`);
    } else if (got.toLowerCase() !== hex.toLowerCase()) {
      failures.push(
        `globals.css --${cssVar} is ${got}, design.ts says ${hex}`,
      );
    }
  }

  const expectedAlphas: [string, number][] = [
    ['highlight-alpha', COMPOSITE.highlightAlpha],
    ['label-alpha', COMPOSITE.labelAlpha],
    ['stamp-plate', COMPOSITE.stampPlate],
    ['rule-alpha', COMPOSITE.ruleAlpha],
  ];
  for (const [cssVar, value] of expectedAlphas) {
    const got = num(cssVar);
    if (got === null) {
      failures.push(`globals.css is missing --${cssVar}`);
    } else if (Math.abs(got - value) > 1e-9) {
      failures.push(`globals.css --${cssVar} is ${got}, design.ts says ${value}`);
    }
  }

  rows.push(
    `  ---  globals.css checked against design.ts ` +
      `(${expectedColours.length} colours, ${expectedAlphas.length} alphas)`,
  );
}

/* ---- the shell ---------------------------------------------------------- */

for (const [name, bg] of [
  ['base', SHELL.base],
  ['raised', SHELL.raised],
] as const) {
  check(`cream on ${name}`, SHELL.cream, bg);
  check(`muted cream on ${name}`, SHELL.creamMuted, bg);
  check(`amber on ${name}`, SHELL.amber, bg);
}

/* ---- every genre surface, as composited --------------------------------- */

const surfaces: [string, GenreSurface][] = [
  ...GENRES.map((g: Genre): [string, GenreSurface] => [g, GENRE_SURFACE[g]]),
  ['(neutral fallback)', NEUTRAL_SURFACE],
];

const litRatios: number[] = [];

for (const [name, surface] of surfaces) {
  // The lightest the surface ever gets under text: the top highlight.
  const lit = mix(WHITE, surface.color, COMPOSITE.highlightAlpha);
  // The stamp's ink plate sits on top of that.
  const plate = mix(BLACK, lit, COMPOSITE.stampPlate);

  litRatios.push(contrast(SHELL.cream, lit));

  check(`title cream on lit ${name}`, SHELL.cream, lit);
  check(
    `label cream @${COMPOSITE.labelAlpha} on lit ${name}`,
    mix(SHELL.cream, lit, COMPOSITE.labelAlpha),
    lit,
  );
  check(`amber stamp on plated ${name}`, SHELL.amber, plate);
}

checkCssInSync();

console.log(`Contrast: ${rows.length - 1} pairs, composited as rendered\n`);
console.log(rows.join('\n'));
console.log(
  `\nCream on lit genre surfaces: min ${ratio(Math.min(...litRatios))}, ` +
    `max ${ratio(Math.max(...litRatios))}`,
);

if (failures.length) {
  console.error(`\n${failures.length} failure(s):`);
  for (const f of failures) console.error(`  ${f}`);
  process.exit(1);
}

console.log(`\nOK — every pair meets WCAG AA (${AA_NORMAL}:1)`);
