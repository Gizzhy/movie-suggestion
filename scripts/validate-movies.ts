/**
 * Validates data/movies.json against the Movie type and the fixed lists.
 * Fails on duplicates, missing or malformed fields, and any value that is not
 * in the fixed lists. Run with `npm run validate`.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  COUNTRIES,
  GENRES,
  INDUSTRIES,
  LANGUAGES,
  TAGS,
  TAG_GROUPS,
  TAG_SET,
  isCountryCode,
  isGenre,
  isIndustry,
  isLanguageCode,
  isTag,
} from '../src/lib/taxonomy';

const DATA_PATH = resolve(process.cwd(), 'data/movies.json');
const MIN_YEAR = 1900;
const MAX_YEAR = new Date().getFullYear() + 2;

const errors: string[] = [];
const warnings: string[] = [];

const fail = (where: string, message: string) =>
  errors.push(`${where}: ${message}`);

/** `where` for a record, falling back to its index when the id is unusable. */
const label = (value: unknown, index: number) => {
  const id = (value as { id?: unknown } | null)?.id;
  return typeof id === 'string' && id ? `${id} (#${index})` : `#${index}`;
};

function checkCodeList(
  where: string,
  field: string,
  value: unknown,
  guard: (v: string) => boolean,
  allowed: readonly string[],
  { min = 1, max = Infinity }: { min?: number; max?: number } = {},
): void {
  if (!Array.isArray(value)) {
    fail(where, `${field} must be an array`);
    return;
  }
  if (value.length < min || value.length > max) {
    const range = max === Infinity ? `at least ${min}` : `${min}-${max}`;
    fail(where, `${field} must have ${range} entries, found ${value.length}`);
  }
  const seen = new Set<string>();
  for (const entry of value) {
    if (typeof entry !== 'string' || !entry) {
      fail(where, `${field} contains a non-string entry: ${JSON.stringify(entry)}`);
      continue;
    }
    if (seen.has(entry)) {
      fail(where, `${field} repeats "${entry}"`);
    }
    seen.add(entry);
    if (!guard(entry)) {
      fail(
        where,
        `${field} value "${entry}" is not in the fixed list (${allowed.length} allowed)`,
      );
    }
  }
}

function checkString(where: string, field: string, value: unknown): void {
  if (typeof value !== 'string') {
    fail(where, `${field} must be a string`);
    return;
  }
  if (!value.trim()) fail(where, `${field} must not be empty`);
  if (value !== value.trim()) fail(where, `${field} has leading or trailing whitespace`);
}

/**
 * Every tag must sit in exactly one picker group. Without this, adding a tag to
 * TAGS and forgetting TAG_GROUPS would drop it from the UI silently.
 */
function checkTagGroups(): void {
  const seen = new Map<string, string>();
  for (const [group, tags] of Object.entries(TAG_GROUPS)) {
    for (const tag of tags) {
      const first = seen.get(tag);
      if (first) {
        fail('TAG_GROUPS', `"${tag}" is in both ${first} and ${group}`);
      } else {
        seen.set(tag, group);
      }
    }
  }
  for (const tag of TAGS) {
    if (!seen.has(tag)) fail('TAG_GROUPS', `"${tag}" is in no group`);
  }
  for (const tag of seen.keys()) {
    if (!TAG_SET.has(tag)) {
      fail('TAG_GROUPS', `"${tag}" is grouped but is not a tag`);
    }
  }
}

function main(): void {
  let raw: string;
  try {
    raw = readFileSync(DATA_PATH, 'utf8');
  } catch {
    console.error(`Cannot read ${DATA_PATH}`);
    process.exit(1);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    console.error(`${DATA_PATH} is not valid JSON: ${(err as Error).message}`);
    process.exit(1);
  }

  if (!Array.isArray(parsed)) {
    console.error(`${DATA_PATH} must contain an array`);
    process.exit(1);
  }

  const ids = new Map<string, number>();
  const titleYears = new Map<string, number>();

  parsed.forEach((movie, index) => {
    const where = label(movie, index);

    if (typeof movie !== 'object' || movie === null || Array.isArray(movie)) {
      fail(where, 'must be an object');
      return;
    }

    const m = movie as Record<string, unknown>;

    const KNOWN = new Set([
      'id',
      'title',
      'year',
      'director',
      'countries',
      'industry',
      'languages',
      'genres',
      'tags',
      'source',
      'status',
    ]);
    for (const key of Object.keys(m)) {
      if (!KNOWN.has(key)) fail(where, `unknown field "${key}"`);
    }
    for (const key of KNOWN) {
      if (!(key in m)) fail(where, `missing field "${key}"`);
    }

    checkString(where, 'id', m.id);
    if (typeof m.id === 'string') {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.id)) {
        fail(where, `id "${m.id}" is not kebab-case`);
      }
      const first = ids.get(m.id);
      if (first !== undefined) {
        fail(where, `duplicate id "${m.id}", first seen at #${first}`);
      } else {
        ids.set(m.id, index);
      }
    }

    checkString(where, 'title', m.title);
    checkString(where, 'director', m.director);

    if (typeof m.year !== 'number' || !Number.isInteger(m.year)) {
      fail(where, 'year must be an integer');
    } else if (m.year < MIN_YEAR || m.year > MAX_YEAR) {
      fail(where, `year ${m.year} is outside ${MIN_YEAR}-${MAX_YEAR}`);
    }

    if (typeof m.title === 'string' && typeof m.year === 'number') {
      const key = `${m.title.toLowerCase()} (${m.year})`;
      const first = titleYears.get(key);
      if (first !== undefined) {
        fail(where, `duplicate title/year "${key}", first seen at #${first}`);
      } else {
        titleYears.set(key, index);
      }
    }

    if (typeof m.industry !== 'string' || !isIndustry(m.industry)) {
      fail(
        where,
        `industry ${JSON.stringify(m.industry)} is not in the fixed list (${INDUSTRIES.join(', ')})`,
      );
    }

    checkCodeList(where, 'countries', m.countries, isCountryCode, COUNTRIES);
    checkCodeList(where, 'languages', m.languages, isLanguageCode, LANGUAGES);
    checkCodeList(where, 'genres', m.genres, isGenre, GENRES, { min: 1, max: 3 });
    checkCodeList(where, 'tags', m.tags, isTag, TAGS, { min: 4, max: 7 });

    if (m.source !== 'core' && m.source !== 'community') {
      fail(where, `source ${JSON.stringify(m.source)} must be "core" or "community"`);
    }
    if (m.status !== 'pending' && m.status !== 'approved') {
      fail(where, `status ${JSON.stringify(m.status)} must be "pending" or "approved"`);
    }
    if (m.source === 'core' && m.status !== 'approved') {
      fail(where, 'core movies must have status "approved"');
    }
  });

  checkTagGroups();

  // Unused taxonomy values are not errors, but worth knowing about.
  const used = {
    genres: new Set<string>(),
    tags: new Set<string>(),
    industries: new Set<string>(),
  };
  for (const movie of parsed as Record<string, unknown>[]) {
    for (const g of (movie?.genres as string[]) ?? []) used.genres.add(g);
    for (const t of (movie?.tags as string[]) ?? []) used.tags.add(t);
    if (typeof movie?.industry === 'string') used.industries.add(movie.industry);
  }
  const unusedGenres = GENRES.filter((g) => !used.genres.has(g));
  const unusedTags = TAGS.filter((t) => !used.tags.has(t));
  const unusedIndustries = INDUSTRIES.filter((i) => !used.industries.has(i));
  if (unusedGenres.length) warnings.push(`unused genres: ${unusedGenres.join(', ')}`);
  if (unusedTags.length) warnings.push(`unused tags: ${unusedTags.join(', ')}`);
  if (unusedIndustries.length) {
    warnings.push(`unused industries: ${unusedIndustries.join(', ')}`);
  }

  const byIndustry = new Map<string, number>();
  for (const movie of parsed as Record<string, unknown>[]) {
    const key = String(movie?.industry);
    byIndustry.set(key, (byIndustry.get(key) ?? 0) + 1);
  }

  console.log(`Checked ${parsed.length} movies in data/movies.json`);
  console.log(
    '  by industry: ' +
      [...byIndustry.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k} ${v}`)
        .join(', '),
  );
  console.log(
    `  taxonomy in use: ${used.genres.size}/${GENRES.length} genres, ` +
      `${used.tags.size}/${TAGS.length} tags`,
  );

  for (const w of warnings) console.warn(`warning: ${w}`);

  if (errors.length) {
    console.error(`\n${errors.length} error(s):`);
    for (const e of errors) console.error(`  ${e}`);
    process.exit(1);
  }

  console.log('\nOK');
}

main();
