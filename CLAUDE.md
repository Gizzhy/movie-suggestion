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
- `src/lib/taxonomy.ts` — the fixed lists, their derived union types and their
  display labels.
- `src/lib/design.ts` — design tokens: the shell palette and the per-genre
  surface colour and grain.
- `src/lib/contrast.ts` — WCAG contrast maths, shared by the check and /preview.
- `src/components/TitleCard.tsx` — the poster stand-in, in three sizes.
- `data/movies.json` — the 150 core movies.
- `scripts/validate-movies.ts` — data validation; run with `npm run validate`.
- `scripts/check-contrast.ts` — contrast check; run with `npm run contrast`.
- `src/app/preview/page.tsx` — the design system on one page.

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

## Design

- The direction is a cinema just as the lights go down: warm near-black shell,
  cream text, one marquee-amber accent. Not a streaming-service grid.
- Bebas Neue sets movie titles, Inter sets everything else, both via
  `next/font`. Bebas Neue has no lowercase, so titles always render uppercase.
- There are no poster images, so `TitleCard` is the artwork. The main genre
  (`genres[0]`) picks the surface colour and grain character.
- Genre colours live in a narrow value band on purpose. That band is what keeps
  cream text above AA on all eighteen, so a new genre colour must clear
  `npm run contrast`, not just look right.
- Title size is solved, not bucketed. `TitleCard` fits the title to the card's
  own width in `cqw` under two constraints: all the characters must fit in the
  lines available, and the longest single word must fit on one line so ordinary
  words are never broken. Lines available is capped by the word count, because a
  one-word title cannot use three lines. A single very long unbroken word is the
  one case allowed to break, at the clamp's minimum size.
- The advance widths that sizing depends on (`BEBAS_ADVANCE` in
  `src/lib/design.ts`) were measured in the browser across all 150 core titles,
  not estimated. If the display font changes, re-measure them: render the titles
  at a known font-size and take the 90th-percentile em width per character, plus
  the worst single word.
- Titles carry a little top padding. Bebas Neue is all caps and the line box is
  tight, and without that padding `overflow: hidden` shaves the accents off
  ÒLÒTŪRÉ, ANÍKÚLÁPÓ and AMÉLIE.

## Checks

- `npm run validate` after any change to `data/movies.json`, the taxonomy or
  the `Movie` type. Fails on duplicates, missing fields, or values outside the
  fixed lists.
- `npm run contrast` after any change to a colour in `src/lib/design.ts` or to
  the custom properties in `globals.css`. It composites what is actually
  painted — the card lays a highlight over the genre colour and the stamp lays
  an ink plate over that — so it catches colours that pass on the raw hex and
  fail on screen. It also fails if `globals.css` and `design.ts` disagree.
- Grain is composited with `multiply` so it can only darken. That is load-
  bearing: a texture that only darkens can never drag text below the contrast it
  was checked at. Do not change it to `overlay` or `screen`.
- `npm run typecheck` and `npm run build` should both pass before a stage is
  called done.
