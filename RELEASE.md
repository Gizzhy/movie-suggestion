# Going live

What has to be true before the first deploy, and what to watch afterwards.
`FIREBASE.md` covers setting the Firebase project up; this is the launch
itself.

## 1. Fill in the impressum

`npm run build` **exits 1 until this is done**, and so will the deploy. That
is deliberate: a legal notice naming nobody is worse than an unfinished site.

Open `src/lib/site.ts` and replace each `PENDING('…')` in `IMPRESSUM` with the
real value as a plain string:

| field         | what goes in it                                        |
| ------------- | ------------------------------------------------------ |
| `name`        | the full legal name of the person or company           |
| `street`      | street and house number — a PO box does not satisfy §5 |
| `city`        | postcode and town                                      |
| `country`     | country, written out                                   |
| `responsible` | who is answerable for the content, usually `name` again |

`npm run placeholders` says what is left without doing a whole build.

**Which law applies depends on that address.** The pages are written for
German law — §5 DDG for the impressum, §18 (2) MStV for the responsible
person, §25 (2) TDDDG for not showing a consent banner — because an impressum
is a German requirement and that is what was asked for. If the address turns
out to be outside Germany, have the wording looked at by somebody who knows
the local rules. Nothing in either page was written by a lawyer.

## 2. Set the build up at the host

- Build command: **`npm run build`**, not `next build`. The gate in step 1
  runs as `prebuild`, and `next build` on its own skips it. (The impressum
  page throws during its own prerender as a second line of defence, but the
  readable error is the `prebuild` one.)
- Publish directory: **`out`**.
- Node 20 or newer.

### Environment variables

The four `NEXT_PUBLIC_FIREBASE_*` values from `.env.local` must be set in the
host's build environment. Next inlines them into the bundle at build time, so
a deploy made without them has no Firestore config baked in and **says
nothing about it**: community films silently never appear and the add form
reports itself unconfigured. The site still works — that is by design — so
nothing will alert you. Check it by adding a film on the live site once.

**`NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST` must not be set.** If it is, the live
site points at `localhost:8080` and no community film ever loads, again
without saying so.

## 3. Deploy the Firestore rules

```
npm run rules:check          # the checked-in file matches the taxonomy
npx firebase deploy --only firestore:rules
```

A new Firebase project starts in test mode, which lets anybody read and write
anything. `firestore.rules` is the only thing protecting the data — there is
no server — so this is not optional and not something to do later.

Then, in the Google Cloud console, restrict the browser API key to the site's
domain and leave only the APIs this site uses enabled. The key is public by
design and that is fine; what is not fine is a key that also reaches a service
nobody has written rules for.

## 4. Release checks

```
npm run validate && npm run contrast && npm run typecheck && npm run lint
npm test && npm run benchmark
npm run rules:check && npm run rules:test
npm run build && npm run thirdparty
```

Then, against the built `out/` served by something that compresses — not
`next dev`, and not a plain `python3 -m http.server`, whose missing gzip and
cache headers fail three Lighthouse audits that the host passes:

- the whole flow at 390px and 1440px: pick, suggest, filter, mark seen,
  reload, add a film
- keyboard only, from the search box to suggestions on screen
- axe-core, WCAG 2.1 A and AA, on every page
- `prefers-reduced-motion: reduce`: no reveal, nothing animating
- Lighthouse

Playwright and `@axe-core/playwright` are installed `--no-save` for that and
removed afterwards; they are not dependencies.

## 5. Afterwards

- **Submissions need a person.** Nothing a visitor adds appears until it is
  approved in the Firebase console, and the submitter is told it is in a
  queue. An unwatched queue is a promise quietly broken.
- **Nothing rate-limits submissions.** There is no App Check and no sign-in,
  by choice. The rules constrain the shape of a document, not how many
  arrive. A script could fill the collection with valid-looking rubbish,
  spend the quota and bury the real submissions. If that happens: tighten the
  rules, or turn App Check on and accept the extra moving part.
- **Watch the Firestore read quota.** Every visitor with a cold cache reads
  the whole approved collection, and the free tier is 50,000 document reads a
  day. Four hundred approved community films is 400 reads per cold visit, so
  roughly 125 cold visits a day. The one-hour cache is what keeps that down;
  if the collection grows, the next step is a single aggregate document
  rather than a collection query.
- **The share image is cached by whoever scrapes it first.** Changing
  `opengraph-image.png` later will not change the preview already held by a
  social network.
