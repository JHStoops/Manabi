import type { FastifyInstance } from 'fastify';
import { query } from './db/db';
import { requiredRole, SESSION_COOKIE } from './modules/auth/guard';
import { hashPassword } from './modules/auth/passwords';
import { API_PREFIX } from './routeSchemas';
import { testApp } from './test/app';
import type { TestApp } from './test/app';
import { describeWithDb, useTestDatabase } from './test/db';
import { seedUser } from './test/fixtures';

// NFR-14, SDD section 11 (Authorization): a learner cannot read or change another learner's
// progress, notes, settings or sessions. Issue #85.

/**
 * Every learner route that names a record by id. 'probed' routes reach per-learner rows and are
 * exercised with another learner's ids below; the rest name shared course content or another
 * learner on purpose, and act only on the caller's own rows. A new route fails the first test
 * until it is added here.
 */
const ID_ROUTES: Record<string, string> = {
  'DELETE /me/sessions/:id': 'probed',
  'POST /review-sessions/:id/answers': 'probed',
  'POST /lesson-sessions/:id/complete': 'probed',
  'POST /test-out-sessions/:id/complete': 'probed',
  'PUT /lesson-sessions/:id/answers/:index': 'probed',
  'PUT /test-out-sessions/:id/answers/:index': 'probed',
  'GET /lesson-sessions/:id/audio/:index':
    "probed in practiceModes.test.ts (another learner's clip is 404)",
  'PATCH /items/:key/progress': 'probed',
  'GET /items/:key': 'probed',
  'PUT /items/:key/note': 'probed',
  'GET /media/audio/:ownerType/:ownerId': 'course media, shared by all learners',
  'GET /media/strokes/:itemKey': 'course stroke data, shared by all learners',
  'POST /courses/:id/enroll': "a course; writes the caller's own enrollment",
  'GET /courses/:id/path': "a course; progress on it is the caller's own",
  'POST /lessons/:id/sessions': 'course content; starts a session for the caller',
  'POST /units/:id/test-out': 'course content; starts a session for the caller',
  'POST /sections/:id/test-out': 'FR-259: course content; starts a session for the caller',
  'POST /units/:id/challenge': 'course content; starts a session for the caller',
  'POST /items/:key/drill': 'course content; starts a session for the caller',
  'GET /topics/:key': "FR-245: course topic; counts and stages are the caller's own",
  'POST /topics/:key/session': 'FR-245: course topic; starts a session for the caller',
  'GET /stories/:key':
    "FR-253: course story; the position is the caller's own, 404 unless enrolled (stories.test.ts)",
  'PUT /stories/:key/progress':
    "FR-253: writes only the caller's own position, 404 unless enrolled (stories.test.ts)",
  'POST /stories/:key/session':
    "FR-253: course story; starts or resumes only the caller's own session, 404 unless enrolled (stories.test.ts)",
  'GET /courses/:id/components':
    "FR-248: a course; learned counts are the caller's own, 404 unless enrolled",
  'GET /courses/:id/components/:component':
    "FR-248: a course; stages are the caller's own, 404 unless enrolled",
  'POST /courses/:id/components/:component/session':
    'FR-248: a course; starts a session for the caller, 404 unless enrolled',
  'GET /courses/:id/character-practice':
    "FR-252: a course; learned counts are the caller's own, 404 unless enrolled",
  'POST /courses/:id/character-practice/:script/session':
    'FR-252: a course; starts a session for the caller, 404 unless enrolled',
  'GET /courses/:id/practice-modes': 'FR-246: a course; 404 unless the caller is enrolled',
  'POST /courses/:id/practice-modes/:mode/session':
    'FR-246: a course; starts a session for the caller, 404 unless enrolled',
  'POST /courses/:id/listening-session':
    'FR-254: a course; starts a session for the caller, 404 unless enrolled',
  'GET /study-lists/:id': 'FR-250: probed in study-lists.test.ts (another learner gets 404)',
  'PATCH /study-lists/:id': 'FR-250: probed in study-lists.test.ts (another learner gets 404)',
  'DELETE /study-lists/:id': 'FR-250: probed in study-lists.test.ts (another learner gets 404)',
  'PUT /study-lists/:id/items/:itemKey':
    'FR-250: probed in study-lists.test.ts (another learner gets 404)',
  'DELETE /study-lists/:id/items/:itemKey':
    'FR-250: probed in study-lists.test.ts (another learner gets 404)',
  'POST /study-lists/:id/practice':
    'FR-250: probed in study-lists.test.ts (another learner gets 404)',
  'PUT /follows/:userId': "FR-182: names another learner; writes the caller's own follow",
  'DELETE /follows/:userId': "FR-182: names another learner; removes the caller's own follow",
  'GET /users/:userId/profile': 'FR-182: public profile, without email, username or settings',
};

describe('learner routes that take an id (NFR-14)', () => {
  it('are each classified, so new ones get a cross-user check', async () => {
    const current = await testApp();
    try {
      await current.app.ready();
      const found = current.app.registeredRoutes
        .filter((r) => r.url.startsWith(API_PREFIX) && r.url.includes(':'))
        .filter((r) => requiredRole(r.url) !== 'admin')
        .flatMap((r) => (Array.isArray(r.method) ? r.method : [r.method]).map((m) => [m, r.url]))
        .filter(([method]) => method !== 'HEAD')
        .map(([method, url]) => `${method} ${url!.slice(API_PREFIX.length)}`);
      expect([...new Set(found)].sort()).toEqual(Object.keys(ID_ROUTES).sort());
    } finally {
      await current.close();
    }
  });
});

describeWithDb('cross-user access (NFR-14)', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;
  const PASSWORD = 'correct horse battery';
  const ITEM = 'ja:kanji:水';
  const itemUrl = `/api/v1/items/${encodeURIComponent(ITEM)}`;

  beforeEach(async () => {
    current = await testApp({ pool: pool() });
    app = current.app;
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  const sql = <R extends object = { id: number }>(text: string, params: unknown[] = []) =>
    query<R>(pool(), text, params);

  async function signIn(username: string) {
    const user = await seedUser(pool(), { username, passwordHash: await hashPassword(PASSWORD) });
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: username, password: PASSWORD },
    });
    const auth = {
      cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
      headers: { origin: 'http://localhost:3000' },
    };
    const call = (method: string, url: string, payload?: object) =>
      app.inject({ method: method as 'GET', url, payload, ...auth });
    return { id: user.id, call };
  }

  /** A published course with one item, a lesson and a unit, both learners enrolled. */
  async function seed() {
    const [course] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('ja-en', 'ja', 'en', 'ja', 'Japanese', 'published') RETURNING id`,
    );
    const [item] = await sql(
      `INSERT INTO items (course_id, key, type, level_code, data)
       VALUES ($1, $2, 'kanji', 'N5', $3) RETURNING id`,
      [
        course!.id,
        ITEM,
        {
          character: '水',
          meanings: ['water'],
          onReadings: ['スイ'],
          kunReadings: ['みず'],
          strokeCount: 4,
          components: ['水'],
        },
      ],
    );
    const [lesson] = await sql<{ id: number; unit_id: number }>(
      `WITH s AS (
         INSERT INTO sections (course_id, key, position, title, level_code)
         VALUES ($1, 'n5', 0, 'N5', 'N5') RETURNING id
       ), u AS (
         INSERT INTO units (section_id, key, position, title, status)
         SELECT id, 'u1', 0, 'Unit 1', 'published' FROM s RETURNING id
       )
       INSERT INTO lessons (unit_id, key, position, type, title, status)
       SELECT id, 'l1', 0, 'vocabulary', 'Lesson 1', 'published' FROM u
       RETURNING id, unit_id`,
      [course!.id],
    );
    const ann = await signIn('ann');
    const bob = await signIn('bob');
    for (const learner of [ann, bob]) {
      expect((await learner.call('POST', `/api/v1/courses/${course!.id}/enroll`)).statusCode).toBe(
        200,
      );
    }
    return { itemId: item!.id, lessonId: lesson!.id, unitId: lesson!.unit_id, ann, bob };
  }

  it("keeps each learner's progress, notes, settings and sessions to themselves", async () => {
    const { itemId, lessonId, unitId, ann, bob } = await seed();

    // Ann's own rows: progress on the item, open sessions, a note and settings.
    await sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'meaning', 4, now())`,
      [ann.id, itemId],
    );
    const [lessonSession] = await sql(
      `INSERT INTO lesson_sessions (user_id, lesson_id, state, expires_at)
       VALUES ($1, $2, '{}', now() + interval '1 day') RETURNING id`,
      [ann.id, lessonId],
    );
    const [testOutSession] = await sql(
      `INSERT INTO lesson_sessions (user_id, unit_id, state, expires_at)
       VALUES ($1, $2, '{}', now() + interval '1 day') RETURNING id`,
      [ann.id, unitId],
    );
    const [reviewSession] = await sql(
      `INSERT INTO review_sessions (user_id, state, expires_at)
       VALUES ($1, '{}', now() + interval '1 day') RETURNING id`,
      [ann.id],
    );
    expect((await ann.call('PUT', `${itemUrl}/note`, { body: 'ann only' })).statusCode).toBe(200);
    const annSettings = { displayName: 'Ann', settings: { dailyGoal: 50, theme: 'matcha' } };
    expect((await ann.call('PATCH', '/api/v1/me', annSettings)).statusCode).toBe(200);
    const annBefore = (await ann.call('GET', '/api/v1/me')).json();
    const [annSignIn] = await sql(`SELECT id FROM sessions WHERE user_id = $1`, [ann.id]);

    // Progress: Ann's sessions are not found for Bob, and his reset touches only his own reviews.
    const tenAnswers = { responses: Array.from({ length: 10 }, () => ({ attempts: ['x'] })) };
    const twentyAnswers = { responses: Array.from({ length: 20 }, () => ({ attempts: ['x'] })) };
    const probes = [
      await bob.call('POST', `/api/v1/lesson-sessions/${lessonSession!.id}/complete`, tenAnswers),
      await bob.call(
        'POST',
        `/api/v1/test-out-sessions/${testOutSession!.id}/complete`,
        twentyAnswers,
      ),
      await bob.call('PUT', `/api/v1/lesson-sessions/${lessonSession!.id}/answers/0`, {
        attempts: ['x'],
      }),
      await bob.call('PUT', `/api/v1/test-out-sessions/${testOutSession!.id}/answers/0`, {
        attempts: ['x'],
      }),
      await bob.call('POST', `/api/v1/review-sessions/${reviewSession!.id}/answers`, {
        index: 0,
        skipped: true,
      }),
      await bob.call('PATCH', `${itemUrl}/progress`, { action: 'retire' }),
      // Sessions: Bob cannot sign Ann out.
      await bob.call('DELETE', `/api/v1/me/sessions/${annSignIn!.id}`),
    ];
    expect(probes.map((r) => [r.statusCode, r.json().error?.code])).toEqual(
      Array(probes.length).fill([404, 'not_found']),
    );
    expect(
      await sql(`SELECT user_id, stage FROM item_progress WHERE item_id = $1`, [itemId]),
    ).toEqual([{ user_id: ann.id, stage: 4 }]);
    expect(await sql(`SELECT count(*)::int AS n FROM lesson_sessions`)).toEqual([{ n: 2 }]);
    expect(await sql(`SELECT count(*)::int AS n FROM review_sessions`)).toEqual([{ n: 1 }]);
    expect(await sql(`SELECT count(*)::int AS n FROM xp_events`)).toEqual([{ n: 0 }]);
    expect(await sql(`SELECT count(*)::int AS n FROM review_log`)).toEqual([{ n: 0 }]);

    // Notes and progress as Bob sees the item: his own (none), not Ann's.
    const bobItem = (await bob.call('GET', itemUrl)).json();
    expect({ note: bobItem.note, facets: bobItem.facets }).toEqual({ note: null, facets: [] });
    expect((await bob.call('PUT', `${itemUrl}/note`, { body: 'bob only' })).statusCode).toBe(200);
    expect((await ann.call('GET', itemUrl)).json().note).toBe('ann only');

    // Settings: Bob's change stays on his row, and he never sees Ann's.
    const bobMe = await bob.call('PATCH', '/api/v1/me', { settings: { dailyGoal: 10 } });
    expect(bobMe.json().settings.theme).not.toBe('matcha');
    expect((await ann.call('GET', '/api/v1/me')).json()).toEqual(annBefore);

    // Sessions: Bob lists only his own, and Ann is still signed in.
    const bobSessions = (await bob.call('GET', '/api/v1/me/sessions')).json().sessions;
    expect(bobSessions.map((s: { id: number }) => s.id)).not.toContain(annSignIn!.id);
    expect(bobSessions).toHaveLength(1);
    expect((await ann.call('GET', '/api/v1/me')).statusCode).toBe(200);
  });
});
