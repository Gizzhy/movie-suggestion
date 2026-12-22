# CLAUDE.md

Movie suggestion website. Users pick movies they've watched, or kinds of movies
they like, and get suggestions back.

## Rules

- Matching runs entirely in the browser. No movie APIs, no AI calls, ever.
- Stack: Next.js (App Router, static export), TypeScript, Tailwind.
- Core movies live in `/data/movies.json`. Community movies come later from
  Firestore, using the same `Movie` type.
- Genres, tags, industries, countries and languages come from fixed lists in one
  file (`src/lib/taxonomy.ts`). Never use free text for them.
- Matching uses genres and tags only. Language, country and industry are
  filters: they narrow which movies are eligible and never affect the score.
- No poster images anywhere.
- We build in stages. Only build the stage the user asks for.

## Layout

- `src/types/movie.ts` — the `Movie` type.
- `src/lib/taxonomy.ts` — the fixed lists and their derived union types.
- `data/movies.json` — the 150 core movies.
- `scripts/validate-movies.ts` — data validation; run with `npm run validate`.

## Data conventions

- `id` is a kebab-case slug, usually `title-year`.
- Ids are permanent once the site launches. If a title or year is corrected
  later, the id stays as it is — it will no longer match the title, and that is
  fine. Never renumber or re-slug an existing id.
- `countries` are ISO 3166-1 alpha-2 codes.
- `languages` are ISO 639-1 where a code exists, otherwise ISO 639-3. Nigerian
  Pidgin has no 639-1 code, so it is `pcm`.
- `languages` lists a film's main languages only, not every language heard in
  it. A single character speaking another language is not a main language.
- Keep both `hi` and `ur` where a film is genuinely both.
- `year` is the year of the film's first public screening, festival premieres
  included — not the wider cinema or streaming release. A private or invite-only
  screening does not count.
- For a co-directed film, `director` credits all directors, comma-separated, in
  the order the film credits them.
- Each movie gets 1-3 genres and 4-7 tags.
- Core movies are always `source: "core"` and `status: "approved"`.
- Only include movies that are confident, real releases.

## Checks

Run `npm run validate` after any change to `data/movies.json`, the taxonomy or
the `Movie` type. It fails on duplicates, missing fields, or values outside the
fixed lists.
