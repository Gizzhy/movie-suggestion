/**
 * Fails if the built site would reach anywhere this project has not agreed to.
 *
 * The privacy notice promises that nothing is loaded from a third party
 * except Firestore. A promise like that goes stale the moment somebody adds a
 * script tag, an icon font or an analytics snippet, so it is checked rather
 * than trusted.
 *
 * This is the static half: it scans everything in `out/` for absolute URLs
 * and fails on any host not in the list below. It cannot tell a fetch from a
 * link in a sentence, so link targets are listed too, with the reason. The
 * other half is the browser check, which records the requests a real page
 * actually makes — see the launch notes. Both are needed: this one catches a
 * dependency that only phones home on some code path, the browser one catches
 * a host assembled at runtime from strings this scan would not recognise.
 *
 * Run `npm run build` first, then `npm run thirdparty`.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUT = resolve(process.cwd(), 'out');

/**
 * Hosts the built output is allowed to mention, and why.
 *
 * `loaded` marks a host the browser actually talks to. Everything else is a
 * destination a human can click, which costs the visitor nothing until they
 * do and which the privacy notice does not have to account for.
 */
const ALLOWED: { host: string; loaded: boolean; why: string }[] = [
  // Loaded.
  {
    host: 'firestore.googleapis.com',
    loaded: true,
    why: 'community movies: the one third party the site talks to',
  },
  {
    host: 'firebasestorage.googleapis.com',
    loaded: true,
    why: 'referenced by the Firebase SDK bundle; unused, nothing is stored',
  },
  {
    host: 'firebaseinstallations.googleapis.com',
    loaded: true,
    why: 'referenced by the Firebase SDK bundle; not reached without Analytics',
  },
  {
    host: 'www.googleapis.com',
    loaded: true,
    why: 'referenced by the Firebase SDK bundle',
  },
  {
    host: 'securetoken.google.com',
    loaded: true,
    why: 'Firebase Auth token endpoint; unreachable, the site has no sign-in',
  },
  // Links and namespaces, never fetched.
  { host: 'www.w3.org', loaded: false, why: 'XML namespace in inline SVG' },
  { host: 'policies.google.com', loaded: false, why: 'privacy notice link' },
  { host: 'www.netlify.com', loaded: false, why: 'privacy notice link' },
  { host: 'ec.europa.eu', loaded: false, why: 'impressum link' },
  { host: 'movie-suggestionss.netlify.app', loaded: false, why: 'own canonical URL' },
  { host: 'nextjs.org', loaded: false, why: 'error message in the framework' },
  { host: 'react.dev', loaded: false, why: 'error message in React' },
  { host: 'github.com', loaded: false, why: 'error message in a dependency' },
  { host: 'stackoverflow.com', loaded: false, why: 'error message in a dependency' },
  { host: 'schema.org', loaded: false, why: 'vocabulary URL, not fetched' },
];

/**
 * Hosts that must never appear at all, with or without a scheme in front.
 *
 * Searched as bare strings, because an SDK writes its own host that way:
 * `firestore.googleapis.com` is in the bundle with no `https://` before it,
 * and a scheme-only scan would miss a font or analytics host written the same
 * way.
 */
const FORBIDDEN = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'www.google-analytics.com',
  'www.googletagmanager.com',
  'connect.facebook.net',
  'cdn.jsdelivr.net',
  'unpkg.com',
  'cdnjs.cloudflare.com',
];

function* files(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}

const TEXT = /\.(html|js|mjs|css|txt|json|svg|xml)$/;

/*
 * A host has to have a dot and a real-looking suffix. Minified code is full
 * of `"https://"+a+"/v1"`, and without this the scan reports hosts called `a`,
 * `n` and `x` and drowns a genuine finding in them.
 */
const URL_RE = /https?:\/\/((?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,})/g;

let scanned = 0;
const found = new Map<string, Set<string>>();

try {
  statSync(OUT);
} catch {
  console.error(
    '\n  No out/ directory. Run `npm run build` first — this checks what\n' +
      '  would actually be deployed, not what is in src/.\n',
  );
  process.exit(1);
}

for (const path of files(OUT)) {
  if (!TEXT.test(path)) continue;
  scanned += 1;
  const text = readFileSync(path, 'utf8');
  for (const match of text.matchAll(URL_RE)) {
    const host = match[1];
    if (!found.has(host)) found.set(host, new Set());
    found.get(host)!.add(path.slice(OUT.length + 1));
  }
}

const allowedHosts = new Set(ALLOWED.map((a) => a.host));
const failures: string[] = [];

// Bare-string sweep for the hosts that must never be here at all.
for (const path of files(OUT)) {
  if (!TEXT.test(path)) continue;
  const text = readFileSync(path, 'utf8');
  for (const host of FORBIDDEN) {
    if (text.includes(host)) {
      failures.push(`${host} appears in ${path.slice(OUT.length + 1)}`);
    }
  }
}

for (const host of [...found.keys()].sort()) {
  if (!allowedHosts.has(host)) {
    const where = [...found.get(host)!].slice(0, 3).join(', ');
    failures.push(`${host} is not in the allowed list (in ${where})`);
  }
}

console.log(`Scanned ${scanned} files in out/.\n`);
console.log('  Hosts mentioned anywhere in the build:');
for (const host of [...found.keys()].sort()) {
  const entry = ALLOWED.find((a) => a.host === host);
  const mark = entry ? (entry.loaded ? 'loaded' : 'link  ') : 'NEW   ';
  console.log(`    ${mark}  ${host}${entry ? ` — ${entry.why}` : ''}`);
}

// The one host that matters most is written without a scheme by the SDK, so
// say plainly whether it is there rather than leaving it out of the report.
const firestorePresent = [...files(OUT)].some(
  (p) =>
    TEXT.test(p) &&
    readFileSync(p, 'utf8').includes('firestore.googleapis.com'),
);
console.log(
  `\n  firestore.googleapis.com in the bundle: ${
    firestorePresent ? 'yes — the one third party the site talks to' : 'no'
  }`,
);

const fontFiles = [...files(OUT)].filter((p) => /\.(woff2?|ttf|otf)$/.test(p));
console.log(
  `\n  ${fontFiles.length} font file(s) served from this origin ` +
    '(next/font downloads them at build time).',
);
if (fontFiles.length === 0) {
  failures.push('no self-hosted font files — are the fonts being fetched?');
}

if (failures.length > 0) {
  console.error('\n  Third-party check FAILED:');
  for (const f of failures) console.error(`    ${f}`);
  console.error(
    '\n  If the new host is deliberate, add it to ALLOWED in this file with\n' +
      '  a reason, and update the "What the site does not load" section of\n' +
      '  src/app/privacy/page.tsx if the browser will actually fetch it.\n',
  );
  process.exit(1);
}

console.log('\nOK — nothing is loaded from a third party except Firestore.');
