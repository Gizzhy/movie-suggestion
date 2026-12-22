# Firebase setup

Everything here is done once. The site reads and writes Firestore straight
from the browser; there is no server and no Admin SDK anywhere in this
project.

## 1. Create the project

In the [Firebase console](https://console.firebase.google.com):

1. Create a project. Turn **Google Analytics off** — this project does not use
   it, and the config below has no measurement id.
2. **Build → Firestore Database → Create database**. Pick a region close to
   your readers. Start in **production mode**: the rules in this repo replace
   whatever it starts with, and production mode denies everything until they
   are deployed, which is the right way round.
3. **Project settings → General → Your apps → Web (`</>`)**. Register an app.
   It does not need Firebase Hosting. Copy the `firebaseConfig` object it
   shows you.

## 2. Fill in `.env.local`

```sh
cp .env.local.example .env.local
```

Four values, all from that `firebaseConfig` object:

| Variable | From `firebaseConfig` | Looks like |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | `apiKey` | `AIzaSy...` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `authDomain` | `your-project.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `projectId` | `your-project` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | `appId` | `1:123...:web:abc...` |

`storageBucket` and `messagingSenderId` are not needed; nothing here uses
Storage or messaging.

These four are **not secrets**. They are compiled into the JavaScript every
visitor downloads — that is how the Firebase web SDK works, and it is why
`firestore.rules` has to be the thing that protects the data. `.env.local` is
gitignored anyway, because it is machine-local configuration rather than
because it is sensitive.

Restart `npm run dev` after editing it: Next reads env files at startup, and
`NEXT_PUBLIC_*` values are substituted into the bundle at build time.

For a deployed build, set the same four variables in your host's build
environment.

## 3. Deploy the rules

`firestore.rules` is generated from `src/lib/taxonomy.ts` — never edit it by
hand. If you change the taxonomy, regenerate it:

```sh
npm run rules          # rewrite firestore.rules from the taxonomy
npm run rules:check    # fails if it is out of date (run this in CI)
```

Point the CLI at your project once:

```sh
cp .firebaserc.example .firebaserc
# then edit it and replace your-firebase-project-id
```

Then deploy, from the repository root:

```sh
npx firebase login
npx firebase deploy --only firestore:rules
```

Test them first — this needs no project and touches nothing real:

```sh
npm run rules:test
```

That starts the Firestore emulator, runs 52 tests against the rules, and
stops it again.

> The emulator needs Java. `firebase-tools` is pinned to 14.27.0 here because
> 15 requires Java 21 and this machine has 17. If you have Java 21 or newer,
> `npm i -D firebase-tools@latest` works too.

## 4. Approving submissions

Submissions arrive in the `communityMovies` collection with
`status: "pending"`. The browser cannot change that — `allow update` is
`false` for everyone — so approving is a console job:

1. **Firestore Database → Data → `communityMovies`**.
2. Sort by `createdAt` to see the newest. Open a document and check it: the
   title and year against a reliable source, and that the genres and tags
   actually describe the film.
3. Fix anything that needs fixing, including filling in a `countries`,
   `industry` or `languages` field the submitter left out by choosing
   "Not sure".
4. Change `status` to `approved`.

It appears on the site within the hour — that is the client-side cache in
`src/lib/community.ts`. A hard reload with an empty localStorage shows it
immediately.

To remove a film, delete the document or set `status` back to `pending`.
Either way it disappears from the site within the hour.

### What the rules allow

- **Read**: approved documents only. A query that does not filter on
  `status == "approved"` is rejected outright rather than returning a partial
  result.
- **Create**: anyone, but only a document that is `pending`, `community`, has
  no fields beyond the known ones, and whose every genre, tag, industry,
  country and language comes from the taxonomy. `createdAt` must be the
  server's clock, so a submission cannot backdate itself to the top of your
  list.
- **Update and delete**: nobody, from a browser. Console and Admin SDK writes
  bypass rules, which is why approving works there and only there.
