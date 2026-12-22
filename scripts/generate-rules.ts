/**
 * Writes `firestore.rules` from `src/lib/taxonomy.ts`.
 *
 * The rules have to name every allowed genre, tag, industry, country and
 * language. Maintaining that list by hand guarantees it drifts: someone adds
 * a tag, the picker offers it, the form sends it, and the rules reject it —
 * or worse, someone removes a tag and the rules keep accepting it. So the
 * file is generated and checked in, and `npm run rules:check` fails if what
 * is checked in no longer matches the taxonomy.
 *
 *   npm run rules          — regenerate firestore.rules
 *   npm run rules:check    — fail if it is out of date
 */

import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

import { COMMUNITY_COLLECTION } from '../src/lib/firebase';
import { SUBMISSION_LIMITS, YEAR_LOOKAHEAD } from '../src/lib/community';
import {
  COUNTRIES,
  GENRES,
  INDUSTRIES,
  LANGUAGES,
  TAGS,
} from '../src/lib/taxonomy';

const OUT = join(process.cwd(), 'firestore.rules');

/** A rules-language list literal, wrapped so the file stays readable. */
function list(values: readonly string[], indent: string): string {
  const lines: string[] = [];
  let line = '';
  for (const value of values) {
    const next = `'${value}', `;
    if (line.length + next.length > 72) {
      lines.push(indent + line.trimEnd());
      line = '';
    }
    line += next;
  }
  if (line) lines.push(indent + line.trimEnd().replace(/,$/, ''));
  return `[\n${lines.join('\n')}\n${indent.slice(2)}]`;
}

const L = SUBMISSION_LIMITS;

const rules = `rules_version = '2';

// GENERATED FILE — do not edit by hand.
// Written by scripts/generate-rules.ts from src/lib/taxonomy.ts.
// Regenerate with \`npm run rules\`; \`npm run rules:check\` fails if this is
// out of date. The allowed values below are the taxonomy, so the rules and
// the app cannot disagree about what a valid genre or tag is.

service cloud.firestore {
  match /databases/{database}/documents {

    function genres() { return ${list(GENRES, '      ')}; }

    function industries() { return ${list(INDUSTRIES, '      ')}; }

    function tags() { return ${list(TAGS, '      ')}; }

    function countries() { return ${list(COUNTRIES, '      ')}; }

    function languages() { return ${list(LANGUAGES, '      ')}; }

    // Every key a community document may ever have. Anything else is a
    // rejection: an attacker does not get to add fields of their own, and a
    // typo'd field name fails loudly instead of being stored and ignored.
    function allowedKeys() {
      return ['title', 'year', 'director', 'countries', 'industry',
              'languages', 'genres', 'tags', 'source', 'status', 'createdAt'];
    }

    function requiredKeys() {
      return ['title', 'year', 'genres', 'tags', 'source', 'status',
              'createdAt'];
    }

    // A list of known values, of a sane length, with no duplicates.
    function validList(value, allowed, minSize, maxSize) {
      return value is list
        && value.size() >= minSize
        && value.size() <= maxSize
        && value.hasOnly(allowed)
        && value.toSet().size() == value.size();
    }

    // Optional fields: absent is fine, present means it must be valid. "Not
    // sure" on the form is stored as an absence, never as null or ''.
    function validOptionalList(data, field, allowed, minSize, maxSize) {
      return !(field in data)
        || validList(data[field], allowed, minSize, maxSize);
    }

    function validSubmission(d) {
      return d.keys().hasOnly(allowedKeys())
        && d.keys().hasAll(requiredKeys())

        // Only ever pending, only ever community. A submission cannot
        // publish itself; approval happens in the Firebase console.
        && d.source == 'community'
        && d.status == 'pending'

        && d.title is string
        && d.title.size() >= ${L.title.min}
        && d.title.size() <= ${L.title.max}
        && d.title.trim() == d.title
        && d.title.trim().size() >= ${L.title.min}

        // Years are read from request.time rather than written in at build
        // time, so a generated file does not go stale on New Year's Day.
        && d.year is int
        && d.year >= ${L.year.min}
        && d.year <= request.time.year() + ${YEAR_LOOKAHEAD}

        && (!('director' in d)
            || (d.director is string && d.director.size() <= ${L.director.max}))

        && validList(d.genres, genres(), ${L.genres.min}, ${L.genres.max})
        && validList(d.tags, tags(), ${L.tags.min}, ${L.tags.max})

        && validOptionalList(d, 'countries', countries(), ${L.countries.min}, ${L.countries.max})
        && validOptionalList(d, 'languages', languages(), ${L.languages.min}, ${L.languages.max})
        && (!('industry' in d) || d.industry in industries())

        // Stamped by the server, so a submission cannot backdate itself to
        // the top of a reviewer's list.
        && d.createdAt == request.time;
    }

    match /${COMMUNITY_COLLECTION}/{movieId} {
      // Approved documents only. This is a per-document rule, so a query that
      // does not filter on status is rejected outright rather than returning
      // a partial result — see the \`where\` in src/lib/community.ts.
      allow read: if resource.data.status == 'approved';

      allow create: if validSubmission(request.resource.data);

      // Nothing is editable or removable from a browser. Approving a movie,
      // correcting one, and deleting one are all console or Admin SDK jobs,
      // which bypass these rules.
      allow update, delete: if false;
    }

    // Any collection not named above is closed. Without this a future
    // collection would inherit no rule at all, which in Firestore means
    // denied — but saying so is cheaper than finding out.
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
`;

const check = process.argv.includes('--check');

if (check) {
  if (!existsSync(OUT)) {
    console.error('firestore.rules is missing. Run `npm run rules`.');
    process.exit(1);
  }
  const current = readFileSync(OUT, 'utf8');
  if (current !== rules) {
    console.error(
      'firestore.rules is out of date with src/lib/taxonomy.ts.\n' +
        'Run `npm run rules` and commit the result.',
    );
    process.exit(1);
  }
  console.log('firestore.rules is up to date.');
} else {
  writeFileSync(OUT, rules);
  console.log(
    `Wrote firestore.rules — ${GENRES.length} genres, ${TAGS.length} tags, ` +
      `${INDUSTRIES.length} industries, ${COUNTRIES.length} countries, ` +
      `${LANGUAGES.length} languages.`,
  );
}
