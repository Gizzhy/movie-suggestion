/**
 * Firebase, initialised lazily and never fatally.
 *
 * The site is a static export with no server of its own, so Firestore is
 * talked to straight from the browser. That makes two things load-bearing:
 *
 *  - The config is public. These values identify the project; they are not
 *    secrets, and shipping them in the bundle is how the Firebase web SDK is
 *    meant to work. What actually protects the data is `firestore.rules`.
 *  - Firestore is optional. If it is unconfigured, slow, down, or over quota,
 *    the site runs on the core corpus and the only thing missing is community
 *    films. Nothing here is allowed to throw into a render.
 *
 * Every `process.env.NEXT_PUBLIC_*` below is written out in full rather than
 * looked up dynamically, because Next inlines these at build time by literal
 * text substitution — `process.env[name]` would be `undefined` in the bundle.
 *
 * Nothing from the SDK is imported at the top of this file, and that is
 * load-bearing rather than tidiness. A static `import ... from
 * 'firebase/firestore'` puts the whole SDK — 568 KiB of it — into the first
 * chunk the home page loads, for a feature the page does not need in order to
 * render: the core corpus ships with the page and community films are an
 * addition to it. Both callers of `getDb` were already async, so the cost of
 * loading it only when it is wanted is one await.
 *
 * `import type` is erased by the compiler and pulls in nothing at runtime.
 */

import type { FirebaseApp } from 'firebase/app';
import type { Firestore } from 'firebase/firestore';

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/**
 * Point at the Firestore emulator instead of the real thing. Set only in
 * development and in the end-to-end test; absent in any real build, where it
 * compiles away to `undefined`.
 */
const emulatorHost = process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST;

/** The collection holding community submissions. */
export const COMMUNITY_COLLECTION = 'communityMovies';

/**
 * Whether Firebase has been configured. False in a checkout with no
 * `.env.local`, which has to stay a working state: the site is useful without
 * community films and a contributor should not need project credentials to
 * run it.
 */
export const isFirebaseConfigured = (): boolean =>
  Boolean(config.apiKey && config.projectId && config.appId);

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let failed = false;

/**
 * The Firestore handle, or null if it cannot be had. Never throws, and never
 * rejects.
 *
 * Async because this is where the SDK is fetched. The unconfigured case is
 * answered before anything is downloaded, so a checkout with no `.env.local`
 * costs nothing at all.
 *
 * Once initialisation has failed it is not retried: a failure here means the
 * config is wrong or the SDK could not be loaded, neither of which improves
 * by being asked again on every keystroke. A failed chunk download is caught
 * by the same `catch` as a failed `initializeApp` — from the caller's side
 * they are the same thing, which is that there are no community films this
 * time round.
 */
export async function getDb(): Promise<Firestore | null> {
  if (db) return db;
  if (failed || !isFirebaseConfigured()) return null;
  try {
    const { initializeApp, getApps } = await import('firebase/app');
    const { connectFirestoreEmulator, getFirestore, initializeFirestore } =
      await import('firebase/firestore');
    app = getApps()[0] ?? initializeApp(config);
    // Long polling is auto-detected rather than forced: some networks and
    // corporate proxies break the streaming transport, and without this the
    // first read hangs until it times out instead of falling back.
    db =
      getApps().length > 1
        ? getFirestore(app)
        : initializeFirestore(app, {
            experimentalAutoDetectLongPolling: true,
          });
    if (emulatorHost) {
      const [host, port] = emulatorHost.split(':');
      connectFirestoreEmulator(db, host, Number(port) || 8080);
    }
    return db;
  } catch {
    failed = true;
    return null;
  }
}
