# CLAUDE.md

Movie suggestion website. Users pick movies they've watched, or kinds of movies
they like, and get suggestions back.

## Rules

- Matching runs entirely in the browser. No movie APIs, no AI calls, ever.
- Stack: Next.js (App Router, static export), TypeScript, Tailwind.
- Core movies live in `/data/movies.json`. Community movies come from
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
- `src/lib/filters.ts` — industry, country and language filters. Pure.
- `src/lib/results.ts` — what the results page shows: the quality floor, and
  the split into a feature and the rest. Pure.
- `src/lib/reasons.ts` — a suggestion's reasons written as a sentence. Pure.
- `src/lib/search.ts` — title search for the autocomplete. Also pure.
- `src/lib/storage.ts` — localStorage, with the parsing split out so it can be
  tested without a browser.
- `src/lib/movies.ts` — the typed core corpus.
- `src/lib/firebase.ts` — lazy Firestore handle. Returns null rather than
  throwing when unconfigured.
- `src/lib/community.ts` — loading, validating and caching community movies,
  and writing a submission. The parsing half is pure.
- `src/lib/submission.ts` — the add-a-movie form's shape, validation and
  duplicate detection. Pure.
- `firestore.rules` — generated. `scripts/generate-rules.ts` writes it.
- `scripts/rules.test.ts` — the rules, tested against the emulator.
- `FIREBASE.md` — setting up the project, deploying rules, approving films.
- `RELEASE.md` — what has to be true before a deploy, and what to watch
  afterwards.
- `src/components/TitleCard.tsx` — the poster stand-in, in three sizes.
- `src/components/Home.tsx`, `MovieSearch.tsx`, `TastePicker.tsx` — the home
  page.
- `src/components/Results.tsx`, `FilterBar.tsx`, `Reveal.tsx` — the results
  page.
- `src/components/AddMovieForm.tsx` — the add-a-movie dialog.
- `data/movies.json` — the 150 core movies.
- `scripts/validate-movies.ts` — data validation; run with `npm run validate`.
- `scripts/check-contrast.ts` — contrast check; run with `npm run contrast`.
- `scripts/preview-matches.ts` — prints rankings for fixed selections so they
  can be judged by eye; run with `npm run matches`.
- `scripts/benchmark-match.ts` — ten selections, each with a pool of
  acceptable answers written down in advance; scores the top five against the
  pool and checks the total against `benchmark-baseline.json`. Run with
  `npm run benchmark`, `-- --save` to re-baseline, `-- --sweep` for the genre
  weights.
- `src/app/preview/page.dev.tsx` — the design system on one page. The
  `.dev.tsx` is load-bearing: `pageExtensions` in next.config.mjs counts
  it as a page in `next dev` and not in `next build`, so the route simply
  does not exist in production. Typecheck and lint still cover it.
- `src/app/not-found.tsx` — the 404, which a static export writes to
  `out/404.html`.
- `src/app/icon.svg`, `apple-icon.png`, `favicon.ico`,
  `opengraph-image.png` — picked up by Next from their filenames.
  `scripts/make-images.mjs` renders the three raster ones.
- `src/lib/site.ts` — the site's own facts: name, URL, host, contact, and
  the impressum details, with the unfilled ones marked `PENDING`.
- `src/app/impressum/page.tsx`, `src/app/privacy/page.tsx` — the legal
  pages. `src/components/LegalPage.tsx` is the frame they share and
  `src/components/Footer.tsx` the footer, which the root layout puts on
  every page.
- `scripts/check-placeholders.ts` — the build gate; run with
  `npm run placeholders`, and automatically as `prebuild`.

## Data conventions

- `id` is a kebab-case slug, usually `title-year`.
- Ids are permanent once the site launches. If a title or year is corrected
  later, the id stays as it is — it will no longer match the title, and that is
  fine. Never renumber or re-slug an existing id.
- `countries` are ISO 3166-1 alpha-2 codes.
- `languages` are ISO 639-1 where a code exists, otherwise ISO 639-3. Nigerian
  Pidgin has no 639-1 code, so it is `pcm`, and Edo has none either, so it is
  `bin`.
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

## Community movies

- Firestore is talked to straight from the browser; there is no server. The
  config in `.env.local` is public by design — it ships in the bundle — so
  `firestore.rules` is the only thing protecting the data. Never put a
  service-account key or Admin SDK credential in this project.
- The site must work with Firestore unconfigured, slow, down or over quota.
  Every failure path returns the core corpus and says nothing. Nothing in
  `src/lib/community.ts` is allowed to throw into a render.
- A community id is `community-` plus the Firestore document id, permanently.
  The usual id rule applies: it never changes, whatever is corrected later.
- Every document is re-validated on load, and on every cache read. Getting
  past the rules once is not a promise about what is there now — a reviewer
  approving in the console can type anything into a field. One bad document is
  skipped; it never costs the others.
- `director`, `countries`, `industry` and `languages` are optional on `Movie`
  because a submitter may answer "Not sure", which is stored as an absent key
  — never null, never an empty list. Core movies must still have all four, and
  `npm run validate` is what enforces that now the type does not. `CoreMovie`
  is the type for `data/movies.json`.
- A film that does not state its industry, country or language cannot satisfy
  a filter on one. Letting unknowns through would mean a Nollywood filter
  returning films nobody has said are Nigerian.
- Filters are applied through `suggest`'s `eligible` predicate, never by
  shrinking the corpus — see the results page rules below.
- A community film the core corpus already holds is hidden behind the core
  entry when merging: same normalised title, within a year either way, and a
  director that agrees or was never given. `mergeCorpus` returns the merged
  list and a map of what it hid, so the hiding can be accounted for rather
  than just happening.
- A present, different director keeps both films. Films do share a title and
  a year — remakes especially — and the director is the field that tells them
  apart. A missing one is not disagreement: "Not sure" is an answer the form
  allows. The match is on the whole normalised director string, so naming one
  of two co-directors does not count; showing a film twice is untidy, hiding
  the wrong one loses it.
- A saved movie id is never dropped for being unrecognised. The corpus is
  not fully known when storage is read: core films are there at once,
  community films arrive afterwards, and the cache that bridges the gap may
  be empty, an hour stale or unreadable. An id that does not resolve is far
  more likely to be a community film in flight than a film that no longer
  exists, and the cost is asymmetric — keeping a dead id costs a few bytes
  nobody sees, dropping a live one loses somebody's pick permanently, because
  the next save writes the shortened list back. `parseSelection` keeps every
  id; `resolvedAgainst` decides what the page may show. Genres and tags come
  from fixed lists and are still dropped when they leave them.
- A saved pick on a hidden community film moves onto the core film rather
  than being dropped. `parseSelection` follows the alias before it checks
  whether the id is known, because a superseded id is by definition no longer
  in the corpus — checking first would drop exactly the picks this saves.
  `applyAliases` does the same for a selection already in hand, which is what
  covers community films arriving from the network after the restore.
- `firestore.rules` is generated from `src/lib/taxonomy.ts` and checked in.
  Never edit it by hand. Run `npm run rules` after any taxonomy change;
  `npm run rules:check` fails if it is stale.
- Approval happens in the Firebase console. `allow update` and `allow delete`
  are `false` for everyone, so there is no admin page and no path from a
  browser to an approved document.

## Home page

- The skip link past the taste picker is absolutely positioned at all times,
  not `sr-only` toggled to static on focus. It therefore occupies no space
  and shifts nothing whether it is showing or not, and the focused styling
  cannot lose a utility-ordering argument with `not-sr-only`, which resets
  position and padding. `opacity: 0` is what hides it, because it keeps the
  link focusable where `display: none` and `visibility: hidden` would not,
  and `pointer-events: none` is what keeps a mouse from ever hitting it.
- It renders only while the button it targets does — something picked, and
  nothing suggested yet. A skip link pointing at an element that is not
  there is worse than none.
- Its `href` is a real fragment, so it works before React has hydrated, the
  same window `MovieSearch` is careful about. After hydration the click
  handler takes over and focuses the button with `preventScroll`, then
  centres it: `focus()` alone scrolls the button only just into view, which
  on a phone leaves it against the bottom edge.
- It took the search box to the suggest button from 65 tab stops to 2.

## Results page

- The reveal plays only when the user asks for suggestions. Changing a filter
  or a pick updates the results in place — a light show every time someone
  toggles a chip would be punishment, not delight.
- The reveal is capped at 1.5s end to end, measured from the click to the
  overlay leaving the DOM, not from the animation's own duration. It is 1250ms
  of keyframes, which measured 1.3s in the browser. The duration lives in
  `--reveal-ms` in globals.css and `Reveal.tsx` reads it back, so the timer and
  the keyframes cannot drift apart.
- Any key, any click or the Skip button ends the reveal at once, and
  `prefers-reduced-motion` means it is never mounted at all.
- Scores are never shown. The reason sentence is the whole explanation, so it
  has to carry its weight: the two or three rarest shared tags, written out in
  words from `TAG_LABELS`.
- `big-city` is never given as a reason. It earns its place in matching but
  "because you liked Taxi Driver: a big city" tells a reader nothing. The list
  of tags too broad to say out loud is `UNSPOKEN` in `src/lib/reasons.ts`.
- Reasons are chosen from the contributions `suggest` returned, so what is
  shown is always something the ranking rests on. Rarity only orders them.
- Filters are applied through `suggest`'s `eligible` predicate, never by
  shrinking the corpus. idf comes from the corpus, so filtering it first would
  make a tag's rarity depend on the filters and the same two films would score
  differently with a filter on. That is the one way this codebase can break the
  "filters never affect the score" rule by accident.
- A short list beats a padded one. `MIN_SCORE` and `MIN_SHARE_OF_BEST` in
  `src/lib/results.ts` cut the tail; both were measured across thirteen
  selections rather than guessed. If fewer than ten clear the floor, fewer are
  shown and the page says so.
- "Already seen it" puts the film in the watched list. That removes it for
  good and tells the matcher something true at the same time, so the next
  suggestion moves up into the gap. It never replays the reveal.

## Search

- Typo tolerance is earned by length: nothing up to four characters, one slip
  from five to seven, two from eight and never more. Four characters is the
  line because at that length one edit reaches most of the corpus — "dark" is
  one edit from "park", "bark", "dart" and "dare".
- A typo match must share its first letter with the query. People mistype the
  middle and end of words, not the start.
- Typo matches are withheld entirely when anything matched literally, not
  merely ranked below. A guess is only worth offering when there is nothing
  else to offer.
- Ranking: exact title, then titles starting with the query, then titles with
  a word starting with it, then titles containing it anywhere.
- Distance is Damerau-Levenshtein, optimal string alignment: two swapped
  neighbours are one slip, not two. Swapping is the commonest typo there is,
  and on plain Levenshtein it cost two edits, so the five-to-seven tier
  forgave every mistake except the one people actually make.
- Optimal string alignment is the restricted variant — a substring may be
  transposed once, not edited and then transposed as well. Keep it that way.
  Unrestricted Damerau-Levenshtein costs an alphabet-sized table to buy
  shorter distances between strings no typist would confuse.
- The first-letter rule is what the swap rule is paid for with: swapping the
  first two letters changes the first letter, so it is the one transposition
  not forgiven. Across the corpus that is 124 of 583 possible swaps, and it
  is the deliberate trade, not a gap. Every one of the other 459 finds its
  film.
- The last row of the autocomplete is always an invitation to add the film,
  from two characters up. It is a real ARIA option — arrowed to, announced,
  chosen with Enter — because an escape hatch only a mouse can reach is not
  one. It is never the option highlighted first while there are matches.
- The page is server-rendered, so the search input is real and focusable
  before the bundle arrives. Anything typed into it in that window is adopted
  on mount: React hydrates a controlled input back to the empty string and
  would otherwise throw the text away silently. The mount effect runs after
  hydration but before that reset lands, so the DOM still holds what was
  typed. It cannot move into a `useState` initialiser — that also runs on the
  server, where there is no input to read.
- To test that window you have to create it. Hydration beats a typist even at
  20x CPU throttling, because the bundle is small; delay `**/_next/static/**`
  in the browser harness and assert no listbox exists at the moment of typing,
  or the test passes without proving anything.
- That row is `position: sticky` at the bottom of the scroll area, and the
  list has no padding-bottom. A sticky child stops at the padding box, so a
  padding-bottom would leave a strip under it with scrolled titles showing
  through.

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

## Launch

- The site is **Movies Suggestion**, at movie-suggestionss.netlify.app. The
  name, the URL, the host and the contact address are all in
  `src/lib/site.ts`; nothing hard-codes them.
- Page titles come from the root layout's `title.template`, so a page sets
  only its own half. The home page uses `title.absolute`, or it would read
  "Movies Suggestion · Movies Suggestion".
- **`alternates.canonical` belongs on a page, never on the layout.** Metadata
  merges down the tree, so one canonical in the layout puts
  `rel="canonical" href="/"` on the privacy page too and tells a crawler it
  is a duplicate of the home page. Each page states its own, with the
  trailing slash `trailingSlash: true` produces.
- `/preview` is not in production. It is a tool for judging the design
  system, not part of the site, and it is excluded by not being a page rather
  than by being hidden — there is nothing to find by guessing the URL.
- The share image and the raster icons are generated and committed, by
  `node scripts/make-images.mjs`. They have to be: `output: 'export'` has no
  runtime to draw them at. The script renders them in a real browser with the
  real woff2 files out of `out/`, found by parsing the built CSS, so the card
  is set in Bebas Neue and Inter rather than in something that looks close.
  Playwright is installed for as long as that takes and removed after, like
  every other browser check here.
- Two traps in that script, both of which produce a plausible-looking wrong
  file rather than an error: a page handed to the browser with `setContent`
  has no origin and cannot fetch a font, so the card comes out set in Times;
  and Next parses `favicon.ico` at build time and rejects an embedded PNG
  that is not RGBA, so the 32px shot has to be taken with
  `omitBackground: true`. The script asserts every font loaded before it
  takes the picture.
- Re-run `node scripts/make-images.mjs` after changing `icon.svg`, a shell
  colour, or either typeface.
- Nothing from the Firebase SDK is imported at the top of
  `src/lib/firebase.ts`. A static import of `firebase/firestore` puts 568 KiB
  into the first chunk the home page loads, for something the page does not
  need to render — the core corpus ships with the page. `getDb()` is async
  for that reason and must stay async; both callers already were. Keeping it
  lazy took the first-paint payload from 1352 KiB to 762 KiB.
- The release checks run against the production build in `out/`, served
  statically — not against `next dev`. A dev bundle is not the thing being
  shipped, and the preview route exists in it.
- A local static server sends no compression and no cache headers, so
  Lighthouse's text-compression, cache-TTL and document-latency audits all
  fail locally and all pass on Netlify. Read the scores, not those three
  audits.

## Legal pages

- The footer is in the root layout, so every page has it — including the 404
  and the legal pages themselves. It is not a client component and costs the
  bundle nothing.
- **Never invent an impressum detail.** Not a name, not a street, not a town,
  not even a plausible-looking placeholder address. An impressum exists so a
  reader knows exactly who is behind a site, and one naming the wrong person
  is worse than an obviously unfinished page. Unfilled details are `PENDING`
  in `src/lib/site.ts` and the page shows them as marked gaps.
- A production build refuses to run while any detail is still pending. There
  are two gates on purpose: `scripts/check-placeholders.ts` runs as `prebuild`
  and prints every unfilled field with a hint, and `assertNothingPending()` is
  called while the impressum page is prerendered, which catches `next build`
  run on its own. `npm run dev` is unaffected, so the rest of the site can be
  worked on with the gaps still showing.
- The privacy notice describes this code and nothing else. Every claim in it
  was read off the source, and the storage keys and the cache lifetime are
  imported from `src/lib/storage.ts` and `src/lib/community.ts` rather than
  retyped, so renaming a key cannot leave the page quietly wrong. If what the
  site does with data changes, that page changes in the same commit.
- Nothing is loaded from a third party except Firestore. No analytics, no tag
  manager, no error reporting, no externally hosted fonts — `next/font`
  downloads Bebas Neue and Inter at build time and serves them from this
  origin, which is why the privacy notice can say there is no request to
  Google Fonts.
- `npm run thirdparty` scans `out/` after a build and fails on any host that
  is not in its list, with a separate bare-string sweep for hosts an SDK
  writes without a scheme — `firestore.googleapis.com` is in the bundle that
  way, and so would a font or analytics host be. It cannot tell a fetch from
  a link in a sentence, so link targets are listed too, each with its reason.
  The other half of the check is a browser recording every request a real
  page makes; the scan catches a dependency that only phones home on some
  code path, the recording catches a host assembled at runtime. Run both
  before a release.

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
- `npm run benchmark` after any change to scoring or to the weights. Each of
  its ten picks carries a pool of 8-12 films a fan of that pick would be happy
  to be offered, chosen by reading titles and plots and written down before the
  benchmark was run. The score is how many of the top five fall in the pool:
  5 a case, 50 in all.
- The pool is wider than five on purpose. It is not a ranking and not an
  exhaustive right answer, it is the set of answers that would not be a
  mistake — so reordering two films inside a pool costs nothing and only
  pushing one out costs anything. That is what makes the number comparable
  from run to run.
- The baseline is in `benchmark-baseline.json`, written by
  `npm run benchmark -- --save`. **A change to scoring or to the weights may
  not lower it.** If it does, the change is wrong.
- Adding movies may lower it, and that is not automatically a failure — a new
  film can be a better answer than the one it displaced. A drop from new data
  needs a reviewed explanation: name the film that left a pool and the film
  that took its place, judge whether the swap is an improvement, and only then
  re-save the baseline. Never revert data to chase the number.
- The pools are not to be edited to match the output. A bad case is either a
  data gap or a scoring bug, and widening the pool hides both. Adding a film
  to a pool is honest only when a fan really would accept it and it was
  overlooked — never because the matcher returned it.
- `npm test` runs the unit tests on matching, search and storage. It uses
  Node's built-in test runner, so there is no test framework to install.
- `npm run rules:check` after any change to the taxonomy or to the submission
  limits, and `npm run rules:test` after any change to `firestore.rules` or to
  what the form sends. The rules tests are mostly attempts to break the rules;
  a rules file is only as good as the attacks tried against it.
- `npm run typecheck` and `npm run build` should both pass before a stage is
  called done.
- Check any layout change at 390px and 1440px in a real browser, not by
  reading it. Four separate bugs in this project — a broken word in a title, a
  stamp running off its card, `text-cream/70` emitting no CSS at all, and a
  stub sized for 149px of room it did not have — looked right in review and
  were only visible rendered.
- A clipping check must not compare `scrollHeight` with `clientHeight`.
  `line-height` is below 1, so that is true of every title and the test passes
  nothing. Clone the element with the line clamp lifted and compare line
  counts.
- `npm run lint` runs ESLint with `eslint-config-next`, in flat config
  (`eslint.config.mjs`). It must be clean before a stage is called done.
- TypeScript is pinned to 6.0.3, not 7. typescript-eslint throws outright on
  TypeScript 7 rather than warning, so the whole Next lint config fails to
  load. Nothing else needs the pin — typecheck and build pass on either — so
  lift it once typescript-eslint supports 7:
  https://github.com/typescript-eslint/typescript-eslint/issues/10940
- There is exactly one rule suppression in the project, on the localStorage
  restore in `Home.tsx`, and it carries its reason. Prefer deriving a value
  during render to correcting it in an effect: three of the four errors ESLint
  first reported were state that should have been derived, and one of them was
  leaving `aria-activedescendant` pointing at an option that no longer existed.
