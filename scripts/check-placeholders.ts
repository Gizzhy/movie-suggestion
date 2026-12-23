/**
 * Refuse to build while the impressum still has placeholders in it.
 *
 * An impressum is a legal requirement, not a nice-to-have, and a placeholder
 * one is worse than none: it looks like a real notice and names nobody. The
 * details cannot be guessed, so the only safe default is that the site cannot
 * be built until a person has supplied them.
 *
 * Wired as `prebuild` in package.json, so `npm run build` runs it. The second
 * gate is `assertNothingPending()` in src/lib/site.ts, which the impressum
 * page calls while it is prerendered — that one catches `next build` run on
 * its own.
 *
 *   npm run placeholders   check without building
 */

import { pendingImpressumFields, SITE_NAME } from '../src/lib/site';

const pending = pendingImpressumFields();

if (pending.length === 0) {
  console.log(`No placeholders left. ${SITE_NAME} is ready to build.`);
  process.exit(0);
}

const width = Math.max(...pending.map((p) => p.field.length));

console.error(
  `\n  Cannot build: ${pending.length} impressum detail${
    pending.length === 1 ? '' : 's'
  } still unfilled.\n`,
);
for (const { field, hint } of pending) {
  console.error(`    ${field.padEnd(width)}  ${hint}`);
}
console.error(
  '\n  Fill these in at src/lib/site.ts, in IMPRESSUM. Replace each\n' +
    "  PENDING('…') with the real value as a plain string. Do not invent\n" +
    '  them: an impressum naming the wrong person is worse than no site.\n' +
    '\n  `npm run dev` works meanwhile and shows the placeholders on the\n' +
    '  page, so the rest of the site can be worked on.\n',
);
process.exit(1);
