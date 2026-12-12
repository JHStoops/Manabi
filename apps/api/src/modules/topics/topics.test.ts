import type { FastifyInstance } from 'fastify';
import type {
  ExerciseGenerator,
  LanguagePlugin,
  TopicCompletion,
  TopicDetail,
  TopicList,
  TopicSession,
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

// API tests for study by topic (#288): FR-245, FR-041, FR-058, FR-094, FR-221.

// A test language: one generator makes `test_echo` exercises (answer 'Water'), three per word,
// and both review facets of a word are reviewed by `test_echo`, so answers on due facets count.
jest.mock('../../plugins', () => {
  const core = jest.requireActual<typeof Core>('@manabi/core');
  const { japanese } = jest.requireActual<typeof LangJa>('@manabi/lang-ja');
  const { testPlugin } = jest.requireActual<{ testPlugin: LanguagePlugin }>(
    '@manabi/core/src/testExerciseType',
  );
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
    reviewFacets: () => ({ meaning: ['test_echo'], reading: ['test_echo'] }),
  };
  return { languagePlugins: core.createLanguagePluginRegistry([japanese, test]) };
});

const PASSWORD = 'correct horse battery';

describeWithDb('topics API', () => {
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
   * Course 'test-en': section N5 / unit Greetings / lesson a teaching w1, w2, w3, w5..w9 (all in
   * one lesson); section N4 / unit Travel / lesson b teaching w4. w10 is in no lesson and w11 is
   * archived. Topics: food (w1 w2 w4 w10 w11), big (w1 w2 w3 w5..w9), empty (none), old
   * (archived, w1), and, in another course, away (w12).
   */
  async function seed() {
    const [course, away] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('test-en', 'ja', 'en', 'test', 'Test', 'published'),
              ('away-en', 'ja', 'en', 'test', 'Away', 'published') RETURNING id`,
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
              ($2, 'b', 0, 'vocabulary', 'b', 'published') RETURNING id`,
      [units[0]!.id, units[1]!.id],
    );
    const items = await sql<{ id: number; key: string }>(
      `INSERT INTO items (course_id, key, type, level_code, data, archived_at)
       SELECT CASE WHEN n = 12 THEN $2::bigint ELSE $1::bigint END, 'w' || n, 'word', 'N5',
              '{"written": "水", "reading": "みず", "meanings": ["water"]}',
              CASE WHEN n = 11 THEN now() END
         FROM generate_series(1, 12) AS n RETURNING id, key`,
      [courseId, away!.id],
    );
    const item = Object.fromEntries(items.map((i) => [i.key, i.id])) as Record<string, number>;
    const taught = (lesson: number, keys: string[]) =>
      sql(
        `INSERT INTO lesson_items (lesson_id, item_id, position)
         SELECT $1, id, (row_number() OVER (ORDER BY id))::int - 1 FROM items WHERE key = ANY ($2::text[]) AND course_id = $3`,
        [lesson, keys, courseId],
      );
    await taught(lessons[0]!.id, ['w1', 'w2', 'w3', 'w5', 'w6', 'w7', 'w8', 'w9']);
    await taught(lessons[1]!.id, ['w4']);
    const topics = await sql<{ id: number; key: string }>(
      `INSERT INTO topics (course_id, key, position, title, icon, archived_at)
       VALUES ($1, 'food', 0, 'Food', 'F', NULL),
              ($1, 'big', 1, 'Big', 'B', NULL),
              ($1, 'empty', 2, 'Empty', 'E', NULL),
              ($1, 'old', 3, 'Old', 'O', now()),
              ($2, 'away', 0, 'Away', 'A', NULL) RETURNING id, key`,
      [courseId, away!.id],
    );
    const topic = Object.fromEntries(topics.map((t) => [t.key, t.id])) as Record<string, number>;
    const tag = (key: string, words: string[]) =>
      sql(
        `INSERT INTO item_topics (item_id, topic_id)
         SELECT id, $1 FROM items WHERE key = ANY ($2::text[])`,
        [topic[key], words],
      );
    await tag('food', ['w1', 'w2', 'w4', 'w10', 'w11']);
    await tag('big', ['w1', 'w2', 'w3', 'w5', 'w6', 'w7', 'w8', 'w9']);
    await tag('old', ['w1']);
    await tag('away', ['w12']);
    return { courseId, awayId: away!.id, item, topic };
  }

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
  const start = (key: string, session: Session) =>
    app.inject({ method: 'POST', url: `/api/v1/topics/${key}/session`, ...session });
  const complete = (id: number, session: Session, key?: string) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${id}/complete`,
      cookies: session.cookies,
      headers: { ...session.headers, ...(key ? { 'idempotency-key': key } : {}) },
      payload: { responses: Array.from({ length: 10 }, () => ({ attempts: ['Water'] })) },
    });

  it('lists the enrolled courses active topics in grid order with learned and total words', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    // w1 has two facets, still one learned word; w4 untouched; w10 untaught but tagged, counted.
    await learn(userId, item.w1!);
    await sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'reading', 2, now())`,
      [userId, item.w1],
    );
    // Another learner's progress does not count.
    const ben = await learner('ben', courseId);
    await learn(ben.userId, item.w2!);

    const list = (await get('/topics', session)).json<TopicList>();
    expect(list.topics).toEqual([
      { key: 'food', courseId, title: 'Food', icon: 'F', learned: 1, total: 4 },
      { key: 'big', courseId, title: 'Big', icon: 'B', learned: 1, total: 8 },
      { key: 'empty', courseId, title: 'Empty', icon: 'E', learned: 0, total: 0 },
    ]);
  });

  it('lists nothing for a learner not enrolled, and requires sign-in', async () => {
    const { courseId } = await seed();
    const { session } = await learner('ben', courseId, false);
    expect((await get('/topics', session)).json()).toEqual({ topics: [] });
    expect((await app.inject({ method: 'GET', url: '/api/v1/topics' })).statusCode).toBe(401);
    expect(
      (await app.inject({ method: 'POST', url: '/api/v1/topics/food/session' })).statusCode,
    ).toBe(401);
  });

  it('shows a topic with its active words, their lowest facet stage and whether they are taught', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await learn(userId, item.w1!, 3);
    await sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'reading', 2, now())`,
      [userId, item.w1],
    );

    const res = await get('/topics/food', session);
    expect(res.statusCode).toBe(200);
    const body = res.json<TopicDetail>();
    expect(body).toMatchObject({ key: 'food', title: 'Food', learned: 1, total: 4 });
    // Item order; w11 (archived) is out; w10 is in no lesson.
    expect(body.words.map((w) => [w.item.key, w.stage, w.taught])).toEqual([
      ['w1', 2, true],
      ['w2', null, true],
      ['w4', null, true],
      ['w10', null, false],
    ]);
  });

  it('answers 404 for an unknown, archived or other-course topic', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', courseId);
    for (const key of ['nope', 'old', 'away']) {
      expect((await get(`/topics/${key}`, session)).statusCode).toBe(404);
    }
    // Starting: unknown and archived are not found; another course's topic is hidden too.
    for (const key of ['nope', 'old']) expect((await start(key, session)).statusCode).toBe(404);
    const away = await start('away', session);
    expect(away.statusCode).toBe(404);
    expect(away.json()).toMatchObject({ error: { code: 'not_found', message: 'Topic not found' } });
    // Bad key shape is a validation error, not a lookup.
    expect((await get('/topics/Not%20A%20Key', session)).statusCode).toBe(400);
  });

  it('hides the topics of a course set back to draft (#383)', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', courseId);
    await sql(`UPDATE courses SET status = 'draft' WHERE id = $1`, [courseId]);
    expect((await get('/topics', session)).json()).toEqual({ topics: [] });
    expect((await get('/topics/food', session)).statusCode).toBe(404);
    expect((await start('food', session)).statusCode).toBe(404);
  });

  it('practises learned and not-yet-learned taught words: teaching cards and beyond info (FR-245, FR-041)', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await learn(userId, item.w1!);

    const res = await start('food', session);
    expect(res.statusCode).toBe(200);
    const body = res.json<TopicSession>();
    expect(body).toMatchObject({
      topic: true,
      topicKey: 'food',
      topicTitle: 'Food',
      plugin: 'test',
      // The first word's lesson level.
      sectionLevel: 'N5',
    });
    expect(body).not.toHaveProperty('itemIds');
    expect(body.exercises).toHaveLength(10);
    // w1, w2, w4 are taught; w10 (no lesson) is never practised.
    const prompts = body.exercises.map((e) => String(e.payload.prompt));
    expect(new Set(prompts.map((p) => p.split('-')[0]))).toEqual(new Set(['w1', 'w2', 'w4']));
    // w1 is learned (no card); w2 and w4 are new. The first new word on the path is w2, N5.
    expect(body.teachingCards.map((c) => c.item.key).sort()).toEqual(['w2', 'w4']);
    expect(body.beyond).toEqual({ levelCode: 'N5', unitTitle: 'Greetings' });
  });

  it('has no cards and no beyond note when every word is learned', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    for (const w of ['w1', 'w2', 'w4']) await learn(userId, item[w]!, 1, false);

    const body = (await start('food', session)).json<TopicSession>();
    expect(body.teachingCards).toEqual([]);
    expect(body.beyond).toBeNull();
  });

  it('names the earliest taught place of the new words when only a later one is new', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await learn(userId, item.w1!);
    await learn(userId, item.w2!);

    const body = (await start('food', session)).json<TopicSession>();
    expect(body.teachingCards.map((c) => c.item.key)).toEqual(['w4']);
    expect(body.beyond).toEqual({ levelCode: 'N4', unitTitle: 'Travel' });
  });

  it('practises at most 5 words, due ones first (FR-245)', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    // Of 8 words: w8 and w9 are due, w1 is learned and not due, the rest new.
    await learn(userId, item.w8!);
    await learn(userId, item.w9!);
    await learn(userId, item.w1!, 2, false);

    const keys = new Set<string>();
    for (let run = 0; run < 6; run++) {
      const body = (await start('big', session)).json<TopicSession>();
      const words = new Set(body.exercises.map((e) => String(e.payload.prompt).split('-')[0]));
      expect(words.size).toBeLessThanOrEqual(5);
      expect(words.has('w8') && words.has('w9')).toBe(true);
      words.forEach((w) => keys.add(w!));
      // A fresh session each time: drop the open one.
      await sql(`DELETE FROM lesson_sessions WHERE id = $1`, [body.id]);
    }
    // Over several runs the random remainder is not always the same words.
    expect(keys.size).toBeGreaterThan(5);
  });

  it('resumes the unexpired session, and starts a new one after it expired (FR-050)', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', courseId);
    const first = (await start('food', session)).json<TopicSession>();
    const again = (await start('food', session)).json<TopicSession>();
    expect(again.id).toBe(first.id);
    expect(again.exercises).toEqual(first.exercises);
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toHaveLength(1);

    // A different topic gets its own session.
    expect((await start('big', session)).json<TopicSession>().id).not.toBe(first.id);

    await sql(
      `UPDATE lesson_sessions SET created_at = now() - interval '2 days',
       expires_at = now() - interval '1 minute' WHERE id = $1`,
      [first.id],
    );
    expect((await start('food', session)).json<TopicSession>().id).not.toBe(first.id);
  });

  it('answers 404 when the learner is not enrolled and 409 when no word is taught yet', async () => {
    const { courseId, topic } = await seed();
    const aiko = await learner('aiko', courseId);
    const ben = await learner('ben', courseId, false);
    expect((await start('food', ben.session)).statusCode).toBe(404);
    // An empty topic, and one whose only word no lesson teaches.
    expect((await start('empty', aiko.session)).statusCode).toBe(409);
    await sql(`DELETE FROM item_topics WHERE topic_id = $1`, [topic.food]);
    await sql(
      `INSERT INTO item_topics (item_id, topic_id) SELECT id, $1 FROM items WHERE key = 'w10'`,
      [topic.food],
    );
    expect((await start('food', aiko.session)).statusCode).toBe(409);
  });

  it('completes with 5 drill XP, moves stages only of due items, and writes no path progress', async () => {
    const { courseId, item, topic } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    // w1 due at stage 1; w2 learned but not due until tomorrow; w4 never learned.
    await learn(userId, item.w1!);
    await learn(userId, item.w2!, 2, false);
    const topicSession = (await start('food', session)).json<TopicSession>();
    expect(
      new Set(topicSession.exercises.map((e) => String(e.payload.prompt).split('-')[0])),
    ).toEqual(new Set(['w1', 'w2', 'w4']));
    const w2Before = await sql(`SELECT * FROM item_progress WHERE item_id = $1`, [item.w2]);

    const done = await complete(topicSession.id, session, 'key-1');
    expect(done.statusCode).toBe(200);
    expect(done.json<TopicCompletion>()).toMatchObject({
      topicKey: 'food',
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
    // The due word moved up with a log row; the not-due word is exactly as it was; the new word
    // got no review entry.
    const stage = (id: number) =>
      sql<{ stage: number }>(`SELECT stage FROM item_progress WHERE item_id = $1`, [id]);
    expect((await stage(item.w1!))[0]!.stage).toBeGreaterThan(1);
    expect(await sql(`SELECT * FROM item_progress WHERE item_id = $1`, [item.w2])).toEqual(
      w2Before,
    );
    expect(await stage(item.w4!)).toEqual([]);
    expect(await sql(`SELECT DISTINCT item_id FROM review_log`)).toEqual([{ item_id: item.w1 }]);
    for (const table of ['lesson_progress', 'unit_completions']) {
      expect(await sql(`SELECT 1 FROM ${table} WHERE user_id = $1`, [userId])).toEqual([]);
    }
    expect(await sql(`SELECT 1 FROM item_progress WHERE user_id = $1`, [userId])).toHaveLength(2);

    // A retry with the same key replays; without it the used-up session is gone.
    expect((await complete(topicSession.id, session, 'key-1')).json()).toEqual(done.json());
    expect(await sql(`SELECT 1 FROM xp_events`)).toHaveLength(1);
    expect((await complete(topicSession.id, session)).statusCode).toBe(404);
    expect(await sql(`SELECT 1 FROM lesson_sessions WHERE topic_id = $1`, [topic.food])).toEqual(
      [],
    );
  });

  it('keeps a due word where it is when its answers are wrong, and counts accuracy', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await learn(userId, item.w1!, 3);
    const topicSession = (await start('food', session)).json<TopicSession>();

    const wrong = await app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${topicSession.id}/complete`,
      ...session,
      payload: { responses: Array.from({ length: 10 }, () => ({ attempts: ['Fire'] })) },
    });
    expect(wrong.statusCode).toBe(200);
    expect(wrong.json<TopicCompletion>().accuracy).toBe(0);
    const [row] = await sql<{ stage: number }>(
      `SELECT stage FROM item_progress WHERE item_id = $1`,
      [item.w1],
    );
    expect(row!.stage).toBeLessThan(3);
  });

  it('can be completed after its topic was dropped from the pack, and not by another learner', async () => {
    const { courseId, topic } = await seed();
    const aiko = await learner('aiko', courseId);
    const ben = await learner('ben', courseId);
    const topicSession = (await start('food', aiko.session)).json<TopicSession>();

    expect((await complete(topicSession.id, ben.session)).statusCode).toBe(404);
    await sql(`UPDATE topics SET archived_at = now() WHERE id = $1`, [topic.food]);
    expect((await complete(topicSession.id, aiko.session)).statusCode).toBe(200);
  });
});
