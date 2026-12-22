/**
 * Security rules, tested against the Firestore emulator.
 *
 *   npm run rules:test
 *
 * which runs this under `firebase emulators:exec`, so the emulator is started
 * and stopped around it and nothing needs a real project.
 *
 * The point of these is not to show that a good submission works — that is
 * one test. The point is the other thirty: every way a stranger with a
 * browser console might try to write something they should not. A rules file
 * is only as good as the attempts you made to break it.
 */

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { readFileSync } from 'node:fs';

import { emptyDraft, validateDraft } from '../src/lib/submission';

const PROJECT_ID = 'demo-moviesuggestion';
const COLLECTION = 'communityMovies';

let env: RulesTestEnvironment;
/** An unauthenticated browser: exactly what this site sends. */
let db: Firestore;

/** A submission that should always be accepted. */
const good = () => ({
  title: 'A Film Nobody Has Made',
  year: 2021,
  genres: ['drama'],
  tags: ['grief', 'quiet', 'tender'],
  source: 'community',
  status: 'pending',
  createdAt: serverTimestamp(),
});

const create = (data: Record<string, unknown>, id = crypto.randomUUID()) =>
  setDoc(doc(db, COLLECTION, id), data);

before(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
  db = env.unauthenticatedContext().firestore() as unknown as Firestore;
});

after(async () => {
  await env?.cleanup();
});

describe('reading', () => {
  before(async () => {
    // Seeded with rules off, the way a reviewer approving in the console
    // would create them.
    await env.withSecurityRulesDisabled(async (ctx) => {
      const raw = ctx.firestore() as unknown as Firestore;
      await setDoc(doc(raw, COLLECTION, 'approved-one'), {
        ...good(),
        status: 'approved',
        createdAt: new Date(),
      });
      await setDoc(doc(raw, COLLECTION, 'pending-one'), {
        ...good(),
        createdAt: new Date(),
      });
    });
  });

  it('allows reading an approved movie', async () => {
    await assertSucceeds(getDoc(doc(db, COLLECTION, 'approved-one')));
  });

  it('refuses a pending movie, even by direct id', async () => {
    await assertFails(getDoc(doc(db, COLLECTION, 'pending-one')));
  });

  it('allows a query filtered to approved', async () => {
    const snap = await assertSucceeds(
      getDocs(query(collection(db, COLLECTION), where('status', '==', 'approved'))),
    );
    assert.equal(snap.size, 1);
  });

  it('refuses an unfiltered query, rather than returning what it can', async () => {
    await assertFails(getDocs(collection(db, COLLECTION)));
  });

  it('refuses a query that asks for pending', async () => {
    await assertFails(
      getDocs(query(collection(db, COLLECTION), where('status', '==', 'pending'))),
    );
  });
});

describe('creating', () => {
  it('accepts a minimal submission', async () => {
    await assertSucceeds(create(good()));
  });

  it('accepts one with every optional field', async () => {
    await assertSucceeds(
      create({
        ...good(),
        director: 'A Director',
        countries: ['NG'],
        industry: 'nollywood',
        languages: ['en', 'yo'],
        genres: ['drama', 'crime', 'thriller'],
        tags: ['grief', 'quiet', 'tender', 'poverty', 'big-city', 'bleak', 'corruption'],
      }),
    );
  });

  it('accepts the maximum sizes exactly', async () => {
    await assertSucceeds(
      create({
        ...good(),
        title: 'T'.repeat(120),
        director: 'D'.repeat(120),
        countries: ['NG', 'GB', 'US', 'FR'],
        languages: ['en', 'yo', 'ig', 'ha'],
        genres: ['drama', 'crime', 'thriller'],
        tags: ['grief', 'quiet', 'tender', 'poverty', 'bleak', 'corruption', 'violent'],
      }),
    );
  });
});

describe('creating: status and source cannot be chosen', () => {
  it('refuses a submission that approves itself', async () => {
    await assertFails(create({ ...good(), status: 'approved' }));
  });

  it('refuses an invented status', async () => {
    await assertFails(create({ ...good(), status: 'live' }));
  });

  it('refuses a submission claiming to be core', async () => {
    await assertFails(create({ ...good(), source: 'core' }));
  });
});

describe('creating: shape', () => {
  it('refuses an extra field', async () => {
    await assertFails(create({ ...good(), featured: true }));
  });

  it('refuses a field that is only nearly right', async () => {
    await assertFails(create({ ...good(), genre: ['drama'] }));
  });

  for (const key of ['title', 'year', 'genres', 'tags', 'source', 'status', 'createdAt']) {
    it(`refuses a submission missing ${key}`, async () => {
      const data: Record<string, unknown> = good();
      delete data[key];
      await assertFails(create(data));
    });
  }

  it('refuses null in place of an absent optional field', async () => {
    await assertFails(create({ ...good(), industry: null }));
    await assertFails(create({ ...good(), countries: null }));
  });
});

describe('creating: types and sizes', () => {
  it('refuses a non-string title', async () => {
    await assertFails(create({ ...good(), title: 42 }));
  });

  it('refuses an empty title', async () => {
    await assertFails(create({ ...good(), title: '' }));
  });

  it('refuses an untrimmed title, so padding cannot smuggle length', async () => {
    await assertFails(create({ ...good(), title: '  Spaced  ' }));
  });

  it('refuses a title over the limit', async () => {
    await assertFails(create({ ...good(), title: 'T'.repeat(121) }));
  });

  it('refuses a director over the limit', async () => {
    await assertFails(create({ ...good(), director: 'D'.repeat(121) }));
  });

  it('refuses a year that is a string', async () => {
    await assertFails(create({ ...good(), year: '2021' }));
  });

  it('refuses a year that is not whole', async () => {
    await assertFails(create({ ...good(), year: 2021.5 }));
  });

  it('refuses a year before cinema', async () => {
    await assertFails(create({ ...good(), year: 1700 }));
  });

  it('refuses a year too far ahead', async () => {
    await assertFails(create({ ...good(), year: new Date().getFullYear() + 5 }));
  });
});

describe('creating: list values must come from the taxonomy', () => {
  it('refuses an unknown genre', async () => {
    await assertFails(create({ ...good(), genres: ['western'] }));
  });

  it('refuses an unknown tag', async () => {
    await assertFails(create({ ...good(), tags: ['grief', 'quiet', 'spaceships'] }));
  });

  it('refuses an unknown industry', async () => {
    await assertFails(create({ ...good(), industry: 'ghollywood' }));
  });

  it('refuses an unknown country', async () => {
    await assertFails(create({ ...good(), countries: ['XX'] }));
  });

  it('refuses an unknown language', async () => {
    await assertFails(create({ ...good(), languages: ['klingon'] }));
  });

  it('refuses no genres', async () => {
    await assertFails(create({ ...good(), genres: [] }));
  });

  it('refuses more than three genres', async () => {
    await assertFails(
      create({ ...good(), genres: ['drama', 'crime', 'thriller', 'horror'] }),
    );
  });

  it('refuses fewer than three tags', async () => {
    await assertFails(create({ ...good(), tags: ['grief', 'quiet'] }));
  });

  it('refuses more than seven tags', async () => {
    await assertFails(
      create({
        ...good(),
        tags: ['grief', 'quiet', 'tender', 'poverty', 'bleak', 'corruption', 'violent', 'tense'],
      }),
    );
  });

  it('refuses duplicates padding a list to length', async () => {
    await assertFails(create({ ...good(), tags: ['grief', 'grief', 'grief'] }));
  });

  it('refuses a genre list that is not a list', async () => {
    await assertFails(create({ ...good(), genres: 'drama' }));
  });

  it('refuses a nested object smuggled into a list', async () => {
    await assertFails(create({ ...good(), tags: ['grief', 'quiet', { evil: true }] }));
  });

  it('refuses too many countries or languages', async () => {
    await assertFails(create({ ...good(), countries: ['NG', 'GB', 'US', 'FR', 'IT'] }));
    await assertFails(
      create({ ...good(), languages: ['en', 'yo', 'ig', 'ha', 'fr'] }),
    );
  });

  it('refuses an empty optional list, which is not the same as absent', async () => {
    await assertFails(create({ ...good(), countries: [] }));
  });
});

describe('creating: createdAt must be the server clock', () => {
  it('refuses a client-chosen timestamp', async () => {
    await assertFails(create({ ...good(), createdAt: new Date(2000, 0, 1) }));
  });

  it('refuses a backdated submission jumping the review queue', async () => {
    await assertFails(create({ ...good(), createdAt: new Date(1990, 0, 1) }));
  });

  it('refuses a string in place of a timestamp', async () => {
    await assertFails(create({ ...good(), createdAt: 'now' }));
  });
});

describe('updating and deleting', () => {
  before(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const raw = ctx.firestore() as unknown as Firestore;
      await setDoc(doc(raw, COLLECTION, 'target'), {
        ...good(),
        status: 'approved',
        createdAt: new Date(),
      });
    });
  });

  it('refuses an update', async () => {
    await assertFails(updateDoc(doc(db, COLLECTION, 'target'), { title: 'New' }));
  });

  it('refuses self-approval by update', async () => {
    await assertFails(
      updateDoc(doc(db, COLLECTION, 'target'), { status: 'approved' }),
    );
  });

  it('refuses an overwrite dressed up as a create', async () => {
    await assertFails(create(good(), 'target'));
  });

  it('refuses a delete', async () => {
    await assertFails(deleteDoc(doc(db, COLLECTION, 'target')));
  });
});

describe('the payload the form actually builds', () => {
  // The unit tests prove validateDraft produces what we think it does, and
  // the tests above prove the rules accept what we think they do. Neither
  // notices if those two drift apart, so the form's real output is sent here.
  const send = (draft: Parameters<typeof validateDraft>[0]) => {
    const { payload, errors } = validateDraft(draft);
    assert.ok(payload, `draft should be valid, got ${JSON.stringify(errors)}`);
    return create({ ...payload, createdAt: serverTimestamp() });
  };

  it('accepts a draft with everything left as "Not sure"', async () => {
    await assertSucceeds(
      send({
        ...emptyDraft('A Film With No Details'),
        year: '2021',
        genres: ['drama'],
        tags: ['grief', 'quiet', 'tender'],
      }),
    );
  });

  it('accepts a draft with every field answered', async () => {
    await assertSucceeds(
      send({
        title: 'A Fully Described Film',
        year: '2022',
        director: 'A Director',
        country: 'NG',
        industry: 'nollywood',
        language: 'yo',
        genres: ['drama', 'crime'],
        tags: ['grief', 'quiet', 'tender', 'poverty', 'corruption'],
      }),
    );
  });

  it('accepts a title the form trimmed on the way out', async () => {
    await assertSucceeds(
      send({
        ...emptyDraft('   Padded On Both Sides   '),
        year: '2020',
        genres: ['comedy'],
        tags: ['feel-good', 'tender', 'hopeful'],
      }),
    );
  });
});

describe('other collections', () => {
  it('refuses reads and writes anywhere else', async () => {
    await assertFails(getDoc(doc(db, 'secrets', 'anything')));
    await assertFails(setDoc(doc(db, 'secrets', 'anything'), { a: 1 }));
    await assertFails(setDoc(doc(db, 'users', 'me'), { admin: true }));
  });
});
