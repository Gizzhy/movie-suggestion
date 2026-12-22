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
- `src/lib/match.ts` — the matching engine. A pure function: no data imports,
  no storage, no DOM.
- `src/lib/search.ts` — title search for the autocomplete. Also pure.
- `src/lib/storage.ts` — localStorage, with the parsing split out so it can be
  tested without a browser.
- `src/lib/movies.ts` — the typed core corpus.
- `src/components/TitleCard.tsx` — the poster stand-in, in three sizes.
- `src/components/Home.tsx`, `MovieSearch.tsx`, `TastePicker.tsx` — the home
  page.
- `data/movies.json` — the 150 core movies.
- `scripts/validate-movies.ts` — data validation; run with `npm run validate`.
- `scripts/check-contrast.ts` — contrast check; run with `npm run contrast`.
- `scripts/preview-matches.ts` — prints rankings for fixed selections so they
  can be judged by eye; run with `npm run matches`.
- `scripts/benchmark-match.ts` — ten selections with expected results written
  down in advance, scored against a sweep of genre weights; run with
  `npm run benchmark`.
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
- Each movie gets 1-3 genres and 4-9 tags.
- Tags belong to one of four groups: mood (how it feels), theme (what it is
  about), plot (what happens) and setting and premise (where it happens and
  what the situation is). A tag lives in exactly one group, and every tag must
  be in a group — `npm run validate` fails otherwise.
- `big-city` goes only where the city is a presence the story is about — its
  geography, crowds, anonymity or underworld shape what happens. Not on every
  film that happens to be set in one, or it stops meaning anything: it reached
  73 of 154 movies that way and had to be cut back to 27.
- A new tag must fit at least three movies. A tag that fits one or two films
  earns nothing: idf gives it a huge weight and it then pairs those films off
  with each other and no one else.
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

## Matching

- `suggest()` in `src/lib/match.ts` is pure and stays pure. It takes a corpus
  and a selection and returns suggestions. Keep data loading, storage and React
  out of it — that is what makes it testable and what lets it move to a worker
  later if the corpus grows.
- Scoring, in order: an idf weight per tag and genre so rare features count for
  more; tags weighted above genres, because genre is a shelf label and over two
  thirds of the corpus is drama; one equal vote per selected thing, with a
  picked movie spreading its vote across its features and a directly chosen tag
  spending its whole vote on itself; then cosine similarity, which divides by
  the movie's own magnitude so a heavily tagged movie cannot win on volume.
- A movie the user picked is never suggested back, and only `approved` movies
  are ever suggested.
- Every suggestion carries its reasons: which tags matched, which picked movie
  each came from, and what share of the score it was. If a change makes the
  reasons unable to explain the ranking, the change is wrong.
- Ties break on title, so output is stable and reviewable.
- `GENRE_WEIGHT` is 0.6, chosen by sweeping 0.4 / 0.6 / 0.8 / 1.0 over the
  benchmark. It stays below `TAG_WEIGHT`: genre is a shelf label, and idf alone
  is not allowed to be the only thing holding genres down.
- There is no bonus for sharing a main genre. `genres[0]` picks the card
  colour; it is not a stronger signal than the other genres.
- Tags have to say what a film is about, not only how it feels. Mood and theme
  tags alone could not tell a physics film from a sentimental drama that
  happened to share `grief` and `hopeful` — that is why the setting and premise
  group exists.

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
- `npm run benchmark` after any change to scoring or to the weights. Its
  expected results were written before the first run and are not to be edited
  to match the output — a benchmark tuned to its own answers measures nothing.
  A change that drops a case to zero expected hits is wrong.
- `npm test` runs the unit tests on matching, search and storage. It uses
  Node's built-in test runner, so there is no test framework to install.
- `npm run typecheck` and `npm run build` should both pass before a stage is
  called done.
