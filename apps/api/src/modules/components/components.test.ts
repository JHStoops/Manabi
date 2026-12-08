import type { FastifyInstance } from 'fastify';
import type {
  ComponentCompletion,
  ComponentDetail,
  ComponentList,
  ComponentSession,
  ExerciseGenerator,
  LanguagePlugin,
} from '@manabi/core';
import type * as Core from '@manabi/core';
import type * as LangJa from '@manabi/lang-ja';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';

// API tests for study by component (#294): FR-248, FR-241, FR-041, FR-050, FR-058, FR-221.

// Test languages as in the topics tests: `test_echo` exercises (answer 'Water'), three per kanji.
// 'plain' is the same without character study.
jest.mock('../../plugins', () => {
  const core = jest.requireActual<typeof Core>('@manabi/core');
  const { japanese } = jest.requireActual<typeof LangJa>('@manabi/lang-ja');
  const { testPlugin } = jest.requireActual<{ testPlugin: LanguagePlugin }>(
    '@manabi/core/src/testExerciseType',
  );
  const three: ExerciseGenerator = (item, { facet, taughtItems }) =>
    (facet ? [facet] : ['1', '2', '3']).map((n) => ({
      type: 'test_echo',
      // `options`: the distractor pool the plugin was given, so tests can see who it holds.
      payload: {
        prompt: `${item.key}-${n}`,
        answer: 'Water',
        options: taughtItems.map((t) => t.key),
      },
    }));
  const test: LanguagePlugin = {
    ...japanese,
    code: 'test',
    checkAnswer: testPlugin.checkAnswer,
    generators: { choice: three },
    reviewFacets: () => ({ meaning: ['test_echo'], reading: ['test_echo'] }),
  };
  const plain: LanguagePlugin = {
    ...test,
    code: 'plain',
    features: { ...test.features, characterStudy: false },
  };
  return { languagePlugins: core.createLanguagePluginRegistry([japanese, test, plain]) };
});

const PASSWORD = 'correct horse battery';
const WATER = encodeURIComponent('水');
const TREE = encodeURIComponent('木');

describeWithDb('components API', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;

  beforeEach(async () => {
    current = await testApp({ pool: pool(), env: {} });
    app = current.app;
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  const sql = <R extends object = { id: number }>(text: string, params: unknown[] = []) =>
    query<R>(pool(), text, params);

  /**
   * Course 'test-en' (character study): lesson a (N5 / Greetings) teaches k1, k2, k3, k6, k7;
   * lesson b (N4 / Travel) teaches k5. Radical 水: k1 k2 k3 k5 active, k4 archived, k8 in no
   * lesson (a family member nothing teaches). Radical 木: k6 k7. Radical 火: k9 alone. In another
   * course: x1 x2 with 水. Course 'plain-en' (no character study): p1 p2 with 水, taught.
   */
  async function seed() {
    const [course, away, plain] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('test-en', 'ja', 'en', 'test', 'Test', 'published'),
              ('away-en', 'ja', 'en', 'test', 'Away', 'published'),
              ('plain-en', 'ja', 'en', 'plain', 'Plain', 'published') RETURNING id`,
    );
    const courseId = course!.id;
    const sections = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 's:n5', 0, 'N5', 'N5'), ($1, 's:n4', 1, 'N4', 'N4'),
              ($2, 's:p', 0, 'P', 'N5') RETURNING id`,
      [courseId, plain!.id],
    );
    const units = await sql(
      `INSERT INTO units (section_id, key, position, title, status)
       VALUES ($1, 'u1', 0, 'Greetings', 'published'), ($2, 'u2', 0, 'Travel', 'published'),
              ($3, 'u3', 0, 'Plain', 'published') RETURNING id`,
      [sections[0]!.id, sections[1]!.id, sections[2]!.id],
    );
    const lessons = await sql(
      `INSERT INTO lessons (unit_id, key, position, type, title, status)
       VALUES ($1, 'a', 0, 'vocabulary', 'a', 'published'),
              ($2, 'b', 0, 'vocabulary', 'b', 'published'),
              ($3, 'c', 0, 'vocabulary', 'c', 'published') RETURNING id`,
      [units[0]!.id, units[1]!.id, units[2]!.id],
    );
    const rows: [string, number, string, boolean][] = [
      ['k1', courseId, '水', false],
      ['k2', courseId, '水', false],
      ['k3', courseId, '水', false],
      ['k4', courseId, '水', true],
      ['k5', courseId, '水', false],
      ['k6', courseId, '木', false],
      ['k7', courseId, '木', false],
      ['k8', courseId, '水', false],
      ['k9', courseId, '火', false],
      ['x1', away!.id, '水', false],
      ['x2', away!.id, '水', false],
      ['p1', plain!.id, '水', false],
      ['p2', plain!.id, '水', false],
    ];
    const item: Record<string, number> = {};
    for (const [key, course, radical, archived] of rows) {
      const [row] = await sql(
        `INSERT INTO items (course_id, key, type, level_code, data, radical, archived_at)
         VALUES ($1, $2, 'kanji', 'N5', $3, $4, CASE WHEN $5 THEN now() END) RETURNING id`,
        [
          course,
          key,
          JSON.stringify({
            character: key,
            meanings: ['water'],
            onReadings: [],
            kunReadings: [],
            strokeCount: 4,
            components: [radical],
          }),
          radical,
          archived,
        ],
      );
      item[key] = row!.id;
    }
    const taught = (lesson: number, keys: string[]) =>
      sql(
        `INSERT INTO lesson_items (lesson_id, item_id, position)
         SELECT $1, id, (row_number() OVER (ORDER BY id))::int - 1 FROM items WHERE key = ANY ($2::text[])`,
        [lesson, keys],
      );
    await taught(lessons[0]!.id, ['k1', 'k2', 'k3', 'k4', 'k6', 'k7', 'k9', 'x1', 'x2']);
    await taught(lessons[1]!.id, ['k5']);
    await taught(lessons[2]!.id, ['p1', 'p2']);
    return { courseId, awayId: away!.id, plainId: plain!.id, item };
  }

  async function learner(username: string, courseIds: number[]) {
    const user = await seedUser(pool(), { username, passwordHash: await hashPassword(PASSWORD) });
    for (const id of courseIds) {
      await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [user.id, id]);
    }
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: username, password: PASSWORD },
    });
    return {
      userId: user.id,
      session: {
        cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
        headers: { origin: 'http://localhost:3000' },
      },
    };
  }

  type Session = Awaited<ReturnType<typeof learner>>['session'];

  /** Review entries for the item: one meaning facet at `stage`, due now or in a day. */
  const learn = (userId: number, itemId: number, stage = 1, due = true) =>
    sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'meaning', $3, now() + CASE WHEN $4 THEN interval '0' ELSE interval '1 day' END)`,
      [userId, itemId, stage, due],
    );

  const get = (url: string, session: Session) =>
    app.inject({ method: 'GET', url: `/api/v1${url}`, ...session });
  const start = (courseId: number, component: string, session: Session) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/courses/${courseId}/components/${component}/session`,
      ...session,
    });
  const complete = (id: number, session: Session, key?: string) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${id}/complete`,
      cookies: session.cookies,
      headers: { ...session.headers, ...(key ? { 'idempotency-key': key } : {}) },
      payload: { responses: Array.from({ length: 10 }, () => ({ attempts: ['Water'] })) },
    });
  const kanjiOf = (body: ComponentSession) => [
    ...new Set(body.exercises.map((e) => String(e.payload.prompt).split('-')[0])),
  ];

  it('lists components with 2 or more active course kanji, largest first, with learned counts and names', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    // k1 has two facets but is one learned kanji; k4 is archived and does not count.
    await learn(userId, item.k1!);
    await sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'reading', 2, now()), ($1, $3, 'meaning', 1, now())`,
      [userId, item.k1, item.k4],
    );
    const ben = await learner('ben', [courseId]);
    await learn(ben.userId, item.k2!);

    const res = await get(`/courses/${courseId}/components`, session);
    expect(res.statusCode).toBe(200);
    // 火 has one kanji and 水 of another course does not count here.
    expect(res.json<ComponentList>().components).toEqual([
      { component: '水', name: 'さんずい', meaning: 'water', learned: 1, total: 5 },
      { component: '木', name: 'きへん', meaning: 'tree', learned: 0, total: 2 },
    ]);
  });

  it('lists nothing without character study, 404s a course the caller is not in, and requires sign-in', async () => {
    const { courseId, plainId } = await seed();
    const { session } = await learner('aiko', [courseId, plainId]);
    const ben = await learner('ben', []);
    expect((await get(`/courses/${plainId}/components`, session)).json()).toEqual({
      components: [],
    });
    expect((await get(`/courses/${courseId}/components`, ben.session)).statusCode).toBe(404);
    expect((await get(`/courses/${courseId}/components/${WATER}`, ben.session)).statusCode).toBe(
      404,
    );
    expect((await start(courseId, WATER, ben.session)).statusCode).toBe(404);
    for (const [method, url] of [
      ['GET', `/api/v1/courses/${courseId}/components`],
      ['GET', `/api/v1/courses/${courseId}/components/${WATER}`],
      ['POST', `/api/v1/courses/${courseId}/components/${WATER}/session`],
    ] as const) {
      expect((await app.inject({ method, url })).statusCode).toBe(401);
    }
  });

  it('shows the family: only this course, archived left out, with lowest facet stage and taught flag', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    await learn(userId, item.k1!, 3);
    await sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'reading', 2, now())`,
      [userId, item.k1],
    );

    const res = await get(`/courses/${courseId}/components/${WATER}`, session);
    expect(res.statusCode).toBe(200);
    const body = res.json<ComponentDetail>();
    expect(body).toMatchObject({
      component: '水',
      name: 'さんずい',
      meaning: 'water',
      learned: 1,
      total: 5,
    });
    // Item order; k4 (archived) and the other course's x1 x2 are out; k8 is in no lesson.
    expect(body.members.map((m) => [m.item.key, m.stage, m.taught])).toEqual([
      ['k1', 2, true],
      ['k2', null, true],
      ['k3', null, true],
      ['k5', null, true],
      ['k8', null, false],
    ]);
  });

  it('answers 404 for a component no active kanji has, and for a course without character study', async () => {
    const { courseId, plainId } = await seed();
    const { session } = await learner('aiko', [courseId, plainId]);
    for (const component of [encodeURIComponent('金'), encodeURIComponent('火') + 'x']) {
      expect((await get(`/courses/${courseId}/components/${component}`, session)).statusCode).toBe(
        404,
      );
    }
    // A family in a course whose plugin has no character study is hidden too.
    expect((await get(`/courses/${plainId}/components/${WATER}`, session)).statusCode).toBe(404);
    expect((await start(plainId, WATER, session)).statusCode).toBe(404);
    // Bad shapes are validation errors, not lookups.
    expect(
      (await get(`/courses/${courseId}/components/${encodeURIComponent('123456789')}`, session))
        .statusCode,
    ).toBe(400);
    expect((await start(courseId, 'a'.repeat(9), session)).statusCode).toBe(400);
  });

  it('practises learned and not-yet-learned kanji of the family, with teaching cards and a beyond note (FR-248, FR-041)', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    await learn(userId, item.k1!);

    const res = await start(courseId, WATER, session);
    expect(res.statusCode).toBe(200);
    const body = res.json<ComponentSession>();
    expect(body).toMatchObject({
      component: '水',
      name: 'さんずい',
      courseId,
      plugin: 'test',
      sectionLevel: 'N5',
    });
    expect(body).not.toHaveProperty('itemIds');
    expect(body.exercises).toHaveLength(10);
    // 4 taught kanji (k8 is in no lesson, k4 archived): all 4 fit in the 5 allowed.
    expect(new Set(kanjiOf(body))).toEqual(new Set(['k1', 'k2', 'k3', 'k5']));
    // k1 is learned (no card); the others are new, the first on the path being k2 (N5).
    expect(body.teachingCards.map((c) => c.item.key).sort()).toEqual(['k2', 'k3', 'k5']);
    expect(body.beyond).toEqual({ levelCode: 'N5', unitTitle: 'Greetings' });
  });

  it('has no cards and no beyond note when every taught kanji is learned', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    for (const k of ['k6', 'k7']) await learn(userId, item[k]!, 1, false);
    const body = (await start(courseId, TREE, session)).json<ComponentSession>();
    expect(body.teachingCards).toEqual([]);
    expect(body.beyond).toBeNull();
    expect(new Set(kanjiOf(body))).toEqual(new Set(['k6', 'k7']));
  });

  it('names the earliest taught place of the new kanji when only a later one is new', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    for (const k of ['k1', 'k2', 'k3']) await learn(userId, item[k]!);
    const body = (await start(courseId, WATER, session)).json<ComponentSession>();
    expect(body.teachingCards.map((c) => c.item.key)).toEqual(['k5']);
    expect(body.beyond).toEqual({ levelCode: 'N4', unitTitle: 'Travel' });
  });

  it('answers 404 when no taught kanji has the component at all (FR-248)', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', [courseId]);
    expect((await start(courseId, encodeURIComponent('金'), session)).statusCode).toBe(404);
    // The family is only the taught kanji: with none taught, 木 is empty too.
    await sql(
      `DELETE FROM lesson_items WHERE item_id IN (SELECT id FROM items WHERE key IN ('k6', 'k7'))`,
    );
    expect((await start(courseId, TREE, session)).statusCode).toBe(404);
  });

  it('offers family kanji taught later as distractors of a kanji (FR-248)', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const body = (await start(courseId, WATER, session)).json<ComponentSession>();
    // k5 is taught in lesson b, after k1's lesson a, so only the family can bring it in.
    const ofK1 = body.exercises.filter((e) => String(e.payload.prompt).startsWith('k1-'));
    expect(ofK1.length).toBeGreaterThan(0);
    for (const e of ofK1) expect(e.payload.options).toContain('k5');
  });

  it('resumes the unexpired session per component, and starts a new one after it expired (FR-050)', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const first = (await start(courseId, WATER, session)).json<ComponentSession>();
    const again = (await start(courseId, WATER, session)).json<ComponentSession>();
    expect(again.id).toBe(first.id);
    expect(again.exercises).toEqual(first.exercises);
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toHaveLength(1);
    expect(
      (await sql<{ practice_mode: string }>(`SELECT practice_mode FROM lesson_sessions`))[0]!
        .practice_mode,
    ).toBe('component:水');

    // Another component gets its own session.
    expect((await start(courseId, TREE, session)).json<ComponentSession>().id).not.toBe(first.id);

    await sql(
      `UPDATE lesson_sessions SET created_at = now() - interval '2 days',
       expires_at = now() - interval '1 minute' WHERE id = $1`,
      [first.id],
    );
    expect((await start(courseId, WATER, session)).json<ComponentSession>().id).not.toBe(first.id);
  });

  it('completes with 5 drill XP, moves stages only of due kanji, and writes no review entries or path progress', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    // k1 due at stage 1; k2 learned but not due until tomorrow; k3, k5 never learned.
    await learn(userId, item.k1!);
    await learn(userId, item.k2!, 2, false);
    const body = (await start(courseId, WATER, session)).json<ComponentSession>();
    expect(new Set(kanjiOf(body))).toEqual(new Set(['k1', 'k2', 'k3', 'k5']));
    const k2Before = await sql(`SELECT * FROM item_progress WHERE item_id = $1`, [item.k2]);

    const done = await complete(body.id, session, 'key-1');
    expect(done.statusCode).toBe(200);
    expect(done.json<ComponentCompletion>()).toMatchObject({
      component: '水',
      accuracy: 100,
      xpEarned: 5,
      totalXp: 5,
    });
    expect(done.json()).not.toHaveProperty('lessonId');
    expect(done.json()).not.toHaveProperty('path');

    // Drill XP, tied to no item.
    expect(await sql(`SELECT reason, ref_id, amount, course_id FROM xp_events`)).toEqual([
      { reason: 'drill', ref_id: null, amount: 5, course_id: courseId },
    ]);
    const stage = (id: number) =>
      sql<{ stage: number }>(`SELECT stage FROM item_progress WHERE item_id = $1`, [id]);
    expect((await stage(item.k1!))[0]!.stage).toBeGreaterThan(1);
    expect(await sql(`SELECT * FROM item_progress WHERE item_id = $1`, [item.k2])).toEqual(
      k2Before,
    );
    // New kanji get no review entries; only the due one is logged.
    expect(await stage(item.k3!)).toEqual([]);
    expect(await stage(item.k5!)).toEqual([]);
    expect(await sql(`SELECT DISTINCT item_id FROM review_log`)).toEqual([{ item_id: item.k1 }]);
    expect(await sql(`SELECT 1 FROM item_progress WHERE user_id = $1`, [userId])).toHaveLength(2);
    for (const table of ['lesson_progress', 'unit_completions']) {
      expect(await sql(`SELECT 1 FROM ${table} WHERE user_id = $1`, [userId])).toEqual([]);
    }

    // A retry with the same key replays; without it the used-up session is gone.
    expect((await complete(body.id, session, 'key-1')).json()).toEqual(done.json());
    expect(await sql(`SELECT 1 FROM xp_events`)).toHaveLength(1);
    expect((await complete(body.id, session)).statusCode).toBe(404);
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toEqual([]);
  });

  it('keeps a due kanji where it is when its answers are wrong, and counts accuracy', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    await learn(userId, item.k6!, 3);
    const body = (await start(courseId, TREE, session)).json<ComponentSession>();
    const wrong = await app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${body.id}/complete`,
      ...session,
      payload: { responses: Array.from({ length: 10 }, () => ({ attempts: ['Fire'] })) },
    });
    expect(wrong.statusCode).toBe(200);
    expect(wrong.json<ComponentCompletion>().accuracy).toBe(0);
    const [row] = await sql<{ stage: number }>(
      `SELECT stage FROM item_progress WHERE item_id = $1`,
      [item.k6],
    );
    expect(row!.stage).toBeLessThan(3);
  });

  it('cannot be completed by another learner', async () => {
    const { courseId } = await seed();
    const aiko = await learner('aiko', [courseId]);
    const ben = await learner('ben', [courseId]);
    const body = (await start(courseId, WATER, aiko.session)).json<ComponentSession>();
    expect((await complete(body.id, ben.session)).statusCode).toBe(404);
    expect((await complete(body.id, aiko.session)).statusCode).toBe(200);
  });
});
