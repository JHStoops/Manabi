import type { FastifyInstance } from 'fastify';
import type {
  DrillCompletion,
  DrillSession,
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

// API tests for practice drills (issue #76): FR-094, FR-050, NFR-20.

// A test language whose choice generator makes test exercises (answer 'Water'), and whose words
// have two review facets reviewed by choice.
jest.mock('../../plugins', () => {
  const core = jest.requireActual<typeof Core>('@manabi/core');
  const { japanese } = jest.requireActual<typeof LangJa>('@manabi/lang-ja');
  const { testPlugin } = jest.requireActual<{ testPlugin: LanguagePlugin }>(
    '@manabi/core/src/testExerciseType',
  );
  // Three exercises per item, or one per review facet asked for.
  const three: ExerciseGenerator = (item, { facet }) =>
    (facet ? [facet] : ['1', '2', '3']).map((n) => ({
      type: 'test_echo',
      payload: { prompt: `${item.key}-${n}`, answer: 'Water' },
    }));
  const test: LanguagePlugin = {
    ...japanese,
    code: 'test',
    checkAnswer: testPlugin.checkAnswer,
    generators: { choice: three },
    reviewFacets: () => ({ meaning: ['choice'], reading: ['choice'] }),
  };
  return { languagePlugins: core.createLanguagePluginRegistry([japanese, test]) };
});

const PASSWORD = 'correct horse battery';

describeWithDb('drill API', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;

  beforeEach(async () => {
    current = await testApp({ pool: pool() });
    app = current.app;
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  async function sql<R extends object = { id: number }>(text: string, params: unknown[] = []) {
    return query<R>(pool(), text, params);
  }

  /**
   * Course 'test': section N5 with unit 'Greetings' (lesson a teaching w1), section N4 with unit
   * 'Travel' (lesson b teaching w2). w3 is in no lesson.
   */
  async function seed() {
    const [course] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('test-en', 'ja', 'en', 'test', 'Test', 'published') RETURNING id`,
    );
    const courseId = course!.id;
    const sections = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 's:n5', 0, 'N5', 'N5'), ($1, 's:n4', 1, 'N4', 'N4') RETURNING id`,
      [courseId],
    );
    const units = await sql(
      `INSERT INTO units (section_id, key, position, title, status)
       VALUES ($1, 'u1', 0, 'Greetings', 'published'), ($2, 'u2', 0, 'Travel', 'published')
       RETURNING id`,
      [sections[0]!.id, sections[1]!.id],
    );
    const lessons = await sql(
      `INSERT INTO lessons (unit_id, key, position, type, title, status)
       VALUES ($1, 'a', 0, 'vocabulary', 'a', 'published'),
              ($2, 'b', 0, 'vocabulary', 'b', 'published')
       RETURNING id`,
      [units[0]!.id, units[1]!.id],
    );
    const items = await sql<{ id: number; key: string }>(
      `INSERT INTO items (course_id, key, type, level_code, data)
       SELECT $1, 'w' || n, 'word', 'N5', '{"written": "水", "reading": "みず", "meanings": ["water"]}'
         FROM generate_series(1, 3) AS n RETURNING id, key`,
      [courseId],
    );
    const item = Object.fromEntries(items.map((i) => [i.key, i.id]));
    await sql(
      `INSERT INTO lesson_items (lesson_id, item_id, position) VALUES ($1, $2, 0), ($3, $4, 0)`,
      [lessons[0]!.id, item.w1, lessons[1]!.id, item.w2],
    );
    return { courseId, item };
  }

  /** Signs a learner in (enrolled unless `enroll` is false); returns their id and request options. */
  async function learner(username: string, courseId: number, enroll = true) {
    const user = await seedUser(pool(), { username, passwordHash: await hashPassword(PASSWORD) });
    if (enroll) {
      await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [
        user.id,
        courseId,
      ]);
    }
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: username, password: PASSWORD },
    });
    const session = {
      cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
      headers: { origin: 'http://localhost:3000' },
    };
    return { userId: user.id, session };
  }

  /** Marks the item learned: it has a review entry, as completing its lesson writes. */
  const learn = (userId: number, itemId: number) =>
    sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'meaning', 1, now())`,
      [userId, itemId],
    );

  const start = (key: string, session: object) =>
    app.inject({ method: 'POST', url: `/api/v1/items/${key}/drill`, ...session });

  const complete = (
    sessionId: number,
    learnerSession: { cookies: Record<string, string>; headers: object },
    key?: string,
  ) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${sessionId}/complete`,
      cookies: learnerSession.cookies,
      headers: { ...learnerSession.headers, ...(key ? { 'idempotency-key': key } : {}) },
      payload: { responses: Array.from({ length: 10 }, () => ({ attempts: ['Water'] })) },
    });

  it('has 10 exercises, every facet asked, repeating too few in turn, and resumes (FR-094)', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await learn(userId, item.w1!);
    // An item-level exercise comes first, as in reviews.
    await sql(
      `INSERT INTO exercises (item_id, type, payload, origin)
       VALUES ($1, 'test_echo', '{"prompt": "stored", "answer": "Water"}', 'authored')`,
      [item.w1],
    );

    const started = await start('w1', session);
    expect(started.statusCode).toBe(200);
    const body = started.json<DrillSession>();
    expect(body).toMatchObject({
      drill: true,
      item: expect.objectContaining({ key: 'w1' }),
      plugin: 'test',
      sectionLevel: 'N5',
      beyond: null,
      teachingCards: [],
    });
    expect(body.exercises.map((e) => e.payload.prompt)).toEqual([
      'stored',
      'w1-1',
      'w1-2',
      'w1-3',
      'w1-meaning',
      'w1-reading',
      'stored',
      'w1-1',
      'w1-2',
      'w1-3',
    ]);
    // FR-262: started again, it is the same session, with the answers so far.
    expect(body.answers).toBeUndefined();
    const saved = await app.inject({
      method: 'PUT',
      url: `/api/v1/lesson-sessions/${body.id}/answers/0`,
      ...session,
      payload: { attempts: ['Water'] },
    });
    expect(saved.statusCode).toBe(204);
    expect((await start('w1', session)).json<DrillSession>()).toMatchObject({
      id: body.id,
      answers: { 0: { attempts: ['Water'] } },
    });
  });

  it('does not lock an item not learned yet: it says where and teaches it first', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', courseId);

    const body = (await start('w2', session)).json<DrillSession>();
    expect(body.beyond).toEqual({ levelCode: 'N4', unitTitle: 'Travel' });
    expect(body.sectionLevel).toBe('N4');
    expect(body.teachingCards.map((c) => c.item.key)).toEqual(['w2']);
    expect(body.exercises).toHaveLength(10);
  });

  it('awards 5 drill XP once per Idempotency-Key and changes no reviews or path progress', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    const drill = (await start('w2', session)).json<DrillSession>();

    const done = await complete(drill.id, session, 'key-1');
    expect(done.statusCode).toBe(200);
    expect(done.json<DrillCompletion>()).toMatchObject({
      itemKey: 'w2',
      accuracy: 100,
      xpEarned: 5,
      totalXp: 5,
      level: 1,
    });
    expect(await sql(`SELECT reason, ref_id, amount FROM xp_events`)).toEqual([
      { reason: 'drill', ref_id: item.w2, amount: 5 },
    ]);
    // A retry replays the first response; without the key the used-up session is gone.
    expect((await complete(drill.id, session, 'key-1')).json()).toEqual(done.json());
    expect((await complete(drill.id, session)).statusCode).toBe(404);
    for (const table of ['item_progress', 'review_log', 'lesson_progress', 'unit_completions']) {
      expect(await sql(`SELECT 1 FROM ${table} WHERE user_id = $1`, [userId])).toEqual([]);
    }
  });

  it('takes answer reports from its exercises (FR-054)', async () => {
    const { courseId, item } = await seed();
    const { session } = await learner('aiko', courseId);
    // A distractor's itemId comes first, as in a shuffled choice; the report is still w2's.
    const payload = {
      prompt: 'stored',
      answer: 'Water',
      options: [{ itemId: item.w1 }, { itemId: item.w2 }],
      accept: [{ text: 'Water', tiles: [] }],
    };
    await sql(
      `INSERT INTO exercises (item_id, type, payload, origin) VALUES ($1, 'test_echo', $2, 'authored')`,
      [item.w2, payload],
    );
    const drill = (await start('w2', session)).json<DrillSession>();
    const reported = await app.inject({
      method: 'POST',
      url: '/api/v1/answer-reports',
      ...session,
      payload: {
        session: { kind: 'lesson', id: drill.id },
        exercise: { type: 'test_echo', payload: drill.exercises[0]!.payload },
        answer: 'fire',
      },
    });
    expect(reported.statusCode).toBe(201);
    expect(await sql(`SELECT item_id, lesson_id FROM answer_reports`)).toEqual([
      { item_id: item.w2, lesson_id: null },
    ]);
  });

  it('refuses drills in a course set back to draft (#383)', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', courseId);
    await sql(`UPDATE courses SET status = 'draft' WHERE id = $1`, [courseId]);
    expect((await start('w1', session)).statusCode).toBe(404);
  });

  it("refuses unknown items, items no lesson teaches, other learners' drills and the unenrolled", async () => {
    const { courseId } = await seed();
    const aiko = await learner('aiko', courseId);
    const ben = await learner('ben', courseId, false);

    expect((await start('nope', aiko.session)).statusCode).toBe(404);
    expect((await start('w3', aiko.session)).statusCode).toBe(409);
    // The library says which items have a drill (a published lesson teaches them).
    const detail = (key: string) =>
      app.inject({ method: 'GET', url: `/api/v1/items/${key}`, ...aiko.session });
    expect((await detail('w1')).json()).toMatchObject({ taught: true });
    expect((await detail('w3')).json()).toMatchObject({ taught: false });
    const unenrolled = await start('w1', ben.session);
    expect(unenrolled.statusCode).toBe(404);
    expect(unenrolled.json()).toMatchObject({
      error: { code: 'not_found', message: 'Item not found' },
    });
    // An untaught item of an unenrolled course is also 404, not the 409 "no lesson teaches it".
    const untaught = await start('w3', ben.session);
    expect(untaught.statusCode).toBe(404);
    expect(untaught.json()).toEqual({
      error: { code: 'not_found', message: 'Item not found', details: null },
    });
    expect(await sql(`SELECT id FROM lesson_sessions WHERE user_id = $1`, [ben.userId])).toEqual(
      [],
    );
    const drill = (await start('w1', aiko.session)).json<DrillSession>();
    expect((await complete(drill.id, ben.session)).statusCode).toBe(404);
  });
});
