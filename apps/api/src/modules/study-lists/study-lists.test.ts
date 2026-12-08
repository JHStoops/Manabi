import type { FastifyInstance } from 'fastify';
import { STUDY_LIST_ITEMS_MAX, STUDY_LISTS_MAX } from '@manabi/core';
import type {
  ExerciseGenerator,
  LanguagePlugin,
  StudyListCompletion,
  StudyListDetail,
  StudyListList,
  StudyListSession,
  StudyListSummary,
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

// API tests for study lists (#293): FR-250, FR-050, FR-058, NFR-14.

// A test language as in topics.test.ts: `test_echo` exercises (answer 'Water'), three per word.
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

describeWithDb('study lists API', () => {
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
   * Course 'test-en': unit Greetings / lesson a teaches w1, w2, w3; unit Travel (N4) / lesson b
   * teaches w4. w5 is in no lesson, w6 is archived. 'away-en' holds w7.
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
       VALUES ($1, 'a', 0, 'vocabulary', 'Lesson A', 'published'),
              ($2, 'b', 0, 'vocabulary', 'Lesson B', 'published') RETURNING id`,
      [units[0]!.id, units[1]!.id],
    );
    const items = await sql<{ id: number; key: string }>(
      `INSERT INTO items (course_id, key, type, level_code, data, archived_at)
       SELECT CASE WHEN n = 7 THEN $2::bigint ELSE $1::bigint END, 'w' || n, 'word', 'N5',
              '{"written": "水", "reading": "みず", "meanings": ["water"]}',
              CASE WHEN n = 6 THEN now() END
         FROM generate_series(1, 7) AS n RETURNING id, key`,
      [courseId, away!.id],
    );
    const item = Object.fromEntries(items.map((i) => [i.key, i.id])) as Record<string, number>;
    const taught = (lesson: number, keys: string[]) =>
      sql(
        `INSERT INTO lesson_items (lesson_id, item_id, position)
         SELECT $1, id, (row_number() OVER (ORDER BY id))::int - 1 FROM items
          WHERE key = ANY ($2::text[]) AND course_id = $3`,
        [lesson, keys, courseId],
      );
    await taught(lessons[0]!.id, ['w1', 'w2', 'w3']);
    await taught(lessons[1]!.id, ['w4']);
    return { courseId, awayId: away!.id, item };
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

  const learn = (userId: number, itemId: number, stage = 1, due = true) =>
    sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'meaning', $3, now() + CASE WHEN $4 THEN interval '0' ELSE interval '1 day' END)`,
      [userId, itemId, stage, due],
    );

  const call = (
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    url: string,
    s: Session,
    payload?: object,
  ) => app.inject({ method, url: `/api/v1${url}`, ...s, ...(payload ? { payload } : {}) });
  const create = (s: Session, courseId: number, name: string) =>
    call('POST', '/study-lists', s, { courseId, name });
  const add = (s: Session, id: number, key: string) =>
    call('PUT', `/study-lists/${id}/items/${encodeURIComponent(key)}`, s);
  const practice = (s: Session, id: number) => call('POST', `/study-lists/${id}/practice`, s);
  const complete = (s: Session, id: number, key?: string) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${id}/complete`,
      cookies: s.cookies,
      headers: { ...s.headers, ...(key ? { 'idempotency-key': key } : {}) },
      payload: { responses: Array.from({ length: 10 }, () => ({ attempts: ['Water'] })) },
    });

  /** A list of the learner's with the given item keys, made through the API. */
  async function makeList(s: Session, courseId: number, name: string, keys: string[]) {
    const res = await create(s, courseId, name);
    const id = res.json<StudyListSummary>().id;
    for (const k of keys) expect((await add(s, id, k)).statusCode).toBe(204);
    return id;
  }

  it('creates, lists by name, renames and deletes lists, with counts of items and learned items', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    const zed = await create(session, courseId, '  Zed  ');
    expect(zed.statusCode).toBe(201);
    expect(zed.json()).toMatchObject({ name: 'Zed', itemCount: 0, learnedCount: 0 });
    const idA = await makeList(session, courseId, 'Alpha', ['w1', 'w2', 'w5']);
    await learn(userId, item.w1!);
    // Archived items are not counted.
    await sql(`UPDATE items SET archived_at = now() WHERE id = $1`, [item.w2]);
    // Another learner's lists and another course's do not show.
    const ben = await learner('ben', courseId);
    await create(ben.session, courseId, 'Ben list');

    const list = (
      await call('GET', `/study-lists?courseId=${courseId}`, session)
    ).json<StudyListList>();
    expect(list.lists.map((l) => [l.name, l.itemCount, l.learnedCount])).toEqual([
      ['Alpha', 2, 1],
      ['Zed', 0, 0],
    ]);

    const renamed = await call('PATCH', `/study-lists/${idA}`, session, { name: 'Beta' });
    expect(renamed.statusCode).toBe(200);
    expect(renamed.json()).toMatchObject({ id: idA, name: 'Beta' });

    expect((await call('DELETE', `/study-lists/${idA}`, session)).statusCode).toBe(204);
    expect((await call('GET', `/study-lists/${idA}`, session)).statusCode).toBe(404);
    expect(await sql(`SELECT 1 FROM study_list_items`)).toEqual([]);
  });

  it('validates names and requires sign-in', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', courseId);
    for (const name of ['', '   ', 'x'.repeat(61)]) {
      expect((await create(session, courseId, name)).statusCode).toBe(400);
    }
    expect((await create(session, courseId, 'x'.repeat(60))).statusCode).toBe(201);
    expect(
      (await app.inject({ method: 'GET', url: `/api/v1/study-lists?courseId=${courseId}` }))
        .statusCode,
    ).toBe(401);
  });

  it('answers 409 for a duplicate name on create and rename, and for a course not enrolled', async () => {
    const { courseId, awayId } = await seed();
    const { session } = await learner('aiko', courseId);
    const a = await makeList(session, courseId, 'Alpha', []);
    await makeList(session, courseId, 'Beta', []);
    expect((await create(session, courseId, 'Alpha')).statusCode).toBe(409);
    expect((await call('PATCH', `/study-lists/${a}`, session, { name: 'Beta' })).statusCode).toBe(
      409,
    );
    // Renaming to its own name is not a duplicate of another list.
    expect((await call('PATCH', `/study-lists/${a}`, session, { name: 'Alpha' })).statusCode).toBe(
      200,
    );
    expect((await create(session, awayId, 'Alpha')).statusCode).toBe(409);
    // Names differ only by case: still a duplicate.
    expect((await create(session, courseId, 'alpha')).statusCode).toBe(409);
    expect((await call('PATCH', `/study-lists/${a}`, session, { name: 'BETA' })).statusCode).toBe(
      409,
    );
    // Another learner may use the same name.
    const ben = await learner('ben', courseId);
    expect((await create(ben.session, courseId, 'Alpha')).statusCode).toBe(201);
  });

  it('keeps at most 50 lists per learner and course, and 2,000 items per list', async () => {
    const { courseId, awayId } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [userId, awayId]);
    await sql(
      `INSERT INTO study_lists (user_id, course_id, name)
       SELECT $1, $2, 'L' || n FROM generate_series(1, $3::int) n`,
      [userId, courseId, STUDY_LISTS_MAX],
    );
    expect((await create(session, courseId, 'One too many')).statusCode).toBe(409);
    // The cap is per course.
    expect((await create(session, awayId, 'Fine')).statusCode).toBe(201);
    // A deletion makes room.
    await sql(`DELETE FROM study_lists WHERE name = 'L1'`);
    expect((await create(session, courseId, 'One too many')).statusCode).toBe(201);

    const { id } = (await sql(`SELECT id FROM study_lists WHERE name = 'L2'`))[0]!;
    await sql(
      `INSERT INTO items (course_id, key, type, level_code, data)
       SELECT $1, 'bulk' || n, 'word', 'N5', '{"written": "水", "reading": "みず", "meanings": ["water"]}'
         FROM generate_series(1, $2::int) n`,
      [courseId, STUDY_LIST_ITEMS_MAX],
    );
    await sql(
      `INSERT INTO study_list_items (list_id, item_id)
       SELECT $1, id FROM items WHERE key LIKE 'bulk%'`,
      [id],
    );
    expect((await add(session, id, 'w1')).statusCode).toBe(409);
    // Adding one already in the list is still fine at the cap.
    expect((await add(session, id, 'bulk1')).statusCode).toBe(204);
    await call('DELETE', `/study-lists/${id}/items/bulk1`, session);
    expect((await add(session, id, 'w1')).statusCode).toBe(204);
  });

  it('does not count archived items against the 2,000-item cap', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', courseId);
    const id = await makeList(session, courseId, 'Full', []);
    await sql(
      `INSERT INTO items (course_id, key, type, level_code, data, archived_at)
       SELECT $1, 'bulk' || n, 'word', 'N5', '{"written": "水", "reading": "みず", "meanings": ["water"]}',
              CASE WHEN n = 1 THEN now() END
         FROM generate_series(1, $2::int) n`,
      [courseId, STUDY_LIST_ITEMS_MAX],
    );
    await sql(
      `INSERT INTO study_list_items (list_id, item_id) SELECT $1, id FROM items WHERE key LIKE 'bulk%'`,
      [id],
    );
    // 1,999 active items plus one archived: there is room for one more.
    expect((await add(session, id, 'w1')).statusCode).toBe(204);
    expect((await add(session, id, 'w2')).statusCode).toBe(409);
  });

  it('counts a learned item only when a published, unarchived lesson teaches it', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    const id = await makeList(session, courseId, 'Alpha', ['w1', 'w2', 'w3', 'w4']);
    for (const w of ['w1', 'w2', 'w3', 'w4']) await learn(userId, item[w]!);
    const learned = async () =>
      (await call('GET', `/study-lists/${id}`, session)).json<{ learnedCount: number }>()
        .learnedCount;
    expect(await learned()).toBe(4);
    // w4 only in lesson b: archive it. w1-w3 only in lesson a: unpublish it.
    await sql(`UPDATE lessons SET archived_at = now() WHERE key = 'b'`);
    expect(await learned()).toBe(3);
    await sql(`UPDATE lessons SET status = 'draft' WHERE key = 'a'`);
    expect(await learned()).toBe(0);
  });

  it('adds items idempotently, rejects other-course, archived and unknown items, and removes quietly', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', courseId);
    const id = await create(session, courseId, 'Alpha').then((r) => r.json<StudyListSummary>().id);
    expect((await add(session, id, 'w1')).statusCode).toBe(204);
    expect((await add(session, id, 'w1')).statusCode).toBe(204);
    expect(await sql(`SELECT 1 FROM study_list_items WHERE list_id = $1`, [id])).toHaveLength(1);
    for (const key of ['w7', 'w6', 'nope']) {
      expect((await add(session, id, key)).statusCode).toBe(404);
    }
    expect(await sql(`SELECT 1 FROM study_list_items WHERE list_id = $1`, [id])).toHaveLength(1);

    expect((await call('DELETE', `/study-lists/${id}/items/w1`, session)).statusCode).toBe(204);
    expect((await call('DELETE', `/study-lists/${id}/items/w1`, session)).statusCode).toBe(204);
    expect(await sql(`SELECT 1 FROM study_list_items`)).toEqual([]);
  });

  it("answers 404 for another learner's list on every route and changes nothing", async () => {
    const { courseId, item } = await seed();
    const aiko = await learner('aiko', courseId);
    const ben = await learner('ben', courseId);
    await learn(aiko.userId, item.w1!);
    const id = await makeList(aiko.session, courseId, 'Mine', ['w1', 'w2']);
    const urls: [Parameters<typeof call>[0], string, object?][] = [
      ['GET', `/study-lists/${id}`],
      ['PATCH', `/study-lists/${id}`, { name: 'Stolen' }],
      ['DELETE', `/study-lists/${id}`],
      ['PUT', `/study-lists/${id}/items/w3`],
      ['DELETE', `/study-lists/${id}/items/w1`],
      ['POST', `/study-lists/${id}/practice`],
      ['GET', '/study-lists/999999'],
    ];
    for (const [method, url, body] of urls) {
      expect([method, url, (await call(method, url, ben.session, body)).statusCode]).toEqual([
        method,
        url,
        404,
      ]);
    }
    const rows = await sql(`SELECT name FROM study_lists`);
    expect(rows).toEqual([{ name: 'Mine' }]);
    expect(await sql(`SELECT 1 FROM study_list_items`)).toHaveLength(2);
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toEqual([]);
  });

  it('shows items with the lowest facet stage, and where the path teaches the unlearned ones', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    const id = await makeList(session, courseId, 'Alpha', ['w1', 'w4', 'w5']);
    await sql(`INSERT INTO study_list_items (list_id, item_id) VALUES ($1, $2)`, [id, item.w6]);
    await learn(userId, item.w1!, 3);
    await sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at) VALUES ($1, $2, 'reading', 2, now())`,
      [userId, item.w1],
    );
    await sql(`UPDATE items SET archived_at = now() WHERE id = $1`, [item.w6]);
    // Learned but taught nowhere published: no taughtIn either.
    await sql(`UPDATE lessons SET status = 'draft' WHERE key = 'b'`);

    const res = await call('GET', `/study-lists/${id}`, session);
    expect(res.statusCode).toBe(200);
    const body = res.json<StudyListDetail>();
    expect(body).toMatchObject({ id, courseId, name: 'Alpha', itemCount: 3, learnedCount: 1 });
    expect(body.items.map((i) => [i.item.key, i.stage, i.learned, i.taughtIn])).toEqual([
      ['w1', 2, true, null],
      ['w4', null, false, null],
      ['w5', null, false, null],
    ]);

    await sql(`UPDATE lessons SET status = 'published' WHERE key = 'b'`);
    const again = (await call('GET', `/study-lists/${id}`, session)).json<StudyListDetail>();
    expect(again.items.find((i) => i.item.key === 'w4')!.taughtIn).toEqual({
      levelCode: 'N4',
      unitTitle: 'Travel',
      lessonTitle: 'Lesson B',
    });
  });

  it('practises only learned, taught items, with no teaching cards (FR-250)', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    // w1, w2 learned and taught; w3 unlearned; w5 learned but taught nowhere.
    await learn(userId, item.w1!);
    await learn(userId, item.w2!, 2, false);
    await learn(userId, item.w5!);
    const id = await makeList(session, courseId, 'Alpha', ['w1', 'w2', 'w3', 'w5']);

    const res = await practice(session, id);
    expect(res.statusCode).toBe(200);
    const body = res.json<StudyListSession>();
    expect(body).toMatchObject({
      studyList: true,
      studyListId: id,
      studyListName: 'Alpha',
      plugin: 'test',
      sectionLevel: 'N5',
      teachingCards: [],
    });
    expect(body).not.toHaveProperty('itemIds');
    expect(body.exercises).toHaveLength(10);
    const words = new Set(body.exercises.map((e) => String(e.payload.prompt).split('-')[0]));
    expect(words).toEqual(new Set(['w1', 'w2']));
  });

  it('uses at most 5 items, due ones first', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await sql(
      `INSERT INTO items (course_id, key, type, level_code, data)
       SELECT $1, 'x' || n, 'word', 'N5', '{"written": "水", "reading": "みず", "meanings": ["water"]}'
         FROM generate_series(1, 6) n`,
      [courseId],
    );
    await sql(
      `INSERT INTO lesson_items (lesson_id, item_id, position)
       SELECT (SELECT id FROM lessons WHERE key = 'a'), id, 10 + (row_number() OVER ())::int
         FROM items WHERE key LIKE 'x%'`,
    );
    const keys = ['w1', 'w2', 'w3', 'x1', 'x2', 'x3', 'x4'];
    for (const k of keys) {
      const [row] = await sql(`SELECT id FROM items WHERE key = $1`, [k]);
      // Only w1 and w2 are due.
      await learn(userId, row!.id, 2, k === 'w1' || k === 'w2');
    }
    void item;
    const id = await makeList(session, courseId, 'Big', keys);
    for (let run = 0; run < 4; run++) {
      const body = (await practice(session, id)).json<StudyListSession>();
      const words = new Set(body.exercises.map((e) => String(e.payload.prompt).split('-')[0]));
      expect(words.size).toBeLessThanOrEqual(5);
      expect(words.has('w1') && words.has('w2')).toBe(true);
      await sql(`DELETE FROM lesson_sessions WHERE id = $1`, [body.id]);
    }
  });

  it('answers 409 when the list has no learned item to practise', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    const empty = await makeList(session, courseId, 'Empty', []);
    const fresh = await makeList(session, courseId, 'Fresh', ['w1', 'w2']);
    expect((await practice(session, empty)).statusCode).toBe(409);
    expect((await practice(session, fresh)).statusCode).toBe(409);
    // Learned, but taught in no lesson.
    await learn(userId, item.w5!);
    await add(session, fresh, 'w5');
    expect((await practice(session, fresh)).statusCode).toBe(409);
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toEqual([]);
  });

  it('resumes the unexpired session, and starts a new one after it expired (FR-050)', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await learn(userId, item.w1!);
    const id = await makeList(session, courseId, 'Alpha', ['w1']);
    const other = await makeList(session, courseId, 'Other', ['w1']);
    const first = (await practice(session, id)).json<StudyListSession>();
    const again = (await practice(session, id)).json<StudyListSession>();
    expect(again.id).toBe(first.id);
    expect(again.exercises).toEqual(first.exercises);
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toHaveLength(1);
    expect((await practice(session, other)).json<StudyListSession>().id).not.toBe(first.id);

    await sql(
      `UPDATE lesson_sessions SET created_at = now() - interval '2 days',
       expires_at = now() - interval '1 minute' WHERE id = $1`,
      [first.id],
    );
    expect((await practice(session, id)).json<StudyListSession>().id).not.toBe(first.id);
  });

  it('completes with 5 drill XP, moves stages only of due items, and writes no path progress', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await learn(userId, item.w1!);
    await learn(userId, item.w2!, 2, false);
    const id = await makeList(session, courseId, 'Alpha', ['w1', 'w2', 'w3']);
    const s = (await practice(session, id)).json<StudyListSession>();
    const w2Before = await sql(`SELECT * FROM item_progress WHERE item_id = $1`, [item.w2]);

    const done = await complete(session, s.id, 'key-1');
    expect(done.statusCode).toBe(200);
    expect(done.json<StudyListCompletion>()).toMatchObject({
      studyListId: id,
      accuracy: 100,
      xpEarned: 5,
      totalXp: 5,
    });
    expect(done.json()).not.toHaveProperty('lessonId');
    expect(done.json()).not.toHaveProperty('path');
    expect(await sql(`SELECT reason, ref_id, amount, course_id FROM xp_events`)).toEqual([
      { reason: 'drill', ref_id: null, amount: 5, course_id: courseId },
    ]);
    const stage = (i: number) =>
      sql<{ stage: number }>(`SELECT stage FROM item_progress WHERE item_id = $1`, [i]);
    expect((await stage(item.w1!))[0]!.stage).toBeGreaterThan(1);
    expect(await sql(`SELECT * FROM item_progress WHERE item_id = $1`, [item.w2])).toEqual(
      w2Before,
    );
    expect(await stage(item.w3!)).toEqual([]);
    expect(await sql(`SELECT DISTINCT item_id FROM review_log`)).toEqual([{ item_id: item.w1 }]);
    for (const table of ['lesson_progress', 'unit_completions']) {
      expect(await sql(`SELECT 1 FROM ${table} WHERE user_id = $1`, [userId])).toEqual([]);
    }

    expect((await complete(session, s.id, 'key-1')).json()).toEqual(done.json());
    expect(await sql(`SELECT 1 FROM xp_events`)).toHaveLength(1);
    expect((await complete(session, s.id)).statusCode).toBe(404);
  });

  it('cannot be completed by another learner, and deleting the list drops its open session', async () => {
    const { courseId, item } = await seed();
    const aiko = await learner('aiko', courseId);
    const ben = await learner('ben', courseId);
    await learn(aiko.userId, item.w1!);
    const id = await makeList(aiko.session, courseId, 'Alpha', ['w1']);
    const s = (await practice(aiko.session, id)).json<StudyListSession>();
    expect((await complete(ben.session, s.id)).statusCode).toBe(404);

    expect((await call('DELETE', `/study-lists/${id}`, aiko.session)).statusCode).toBe(204);
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toEqual([]);
    expect((await complete(aiko.session, s.id)).statusCode).toBe(404);
  });
});
