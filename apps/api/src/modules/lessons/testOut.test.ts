import type { FastifyInstance } from 'fastify';
import type {
  LanguagePlugin,
  SectionTestOutCompletion,
  SectionTestOutSession,
  TestOutCompletion,
  TestOutSession,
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

// API tests for the unit test-out (issue #96) and the section one (#450): FR-024, FR-259, FR-021,
// FR-052.

// A test language graded by the test exercise type (exact match right).
jest.mock('../../plugins', () => {
  const core = jest.requireActual<typeof Core>('@manabi/core');
  const { japanese } = jest.requireActual<typeof LangJa>('@manabi/lang-ja');
  const { testPlugin } = jest.requireActual<{ testPlugin: LanguagePlugin }>(
    '@manabi/core/src/testExerciseType',
  );
  const test: LanguagePlugin = { ...japanese, code: 'test', checkAnswer: testPlugin.checkAnswer };
  return { languagePlugins: core.createLanguagePluginRegistry([japanese, test]) };
});

const PASSWORD = 'correct horse battery';
const EXERCISES = 20;

describeWithDb('unit test-out API', () => {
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
   * Course 'test' with unit u1 (unit review lessons a, b) and unit u2 (lesson c). Each lesson has 10
   * stored test exercises whose answer is 'Water', so u1's test-out takes all 20 of a and b.
   */
  async function seed() {
    const [course] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('test-en', 'ja', 'en', 'test', 'Test', 'published') RETURNING id`,
    );
    const [section] = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 's', 0, 'N5', 'N5') RETURNING id`,
      [course!.id],
    );
    const units = await sql<{ id: number; key: string }>(
      `INSERT INTO units (section_id, key, position, title, status)
       VALUES ($1, 'u1', 0, 'u1', 'published'), ($1, 'u2', 1, 'u2', 'published')
       RETURNING id, key`,
      [section!.id],
    );
    const lessons = await sql<{ id: number; key: string }>(
      `INSERT INTO lessons (unit_id, key, position, type, title, status)
       VALUES ($1, 'a', 0, 'unit_review', 'a', 'published'),
              ($1, 'b', 1, 'unit_review', 'b', 'published'),
              ($2, 'c', 0, 'unit_review', 'c', 'published')
       RETURNING id, key`,
      [units[0]!.id, units[1]!.id],
    );
    await sql(
      `INSERT INTO exercises (lesson_id, type, payload, origin)
       SELECT l.id, 'test_echo', jsonb_build_object('prompt', l.key || n, 'answer', 'Water'),
              'authored'
         FROM lessons l, generate_series(1, 10) AS n`,
    );
    return {
      courseId: course!.id,
      unit: Object.fromEntries(units.map((u) => [u.key, u.id])),
      lesson: Object.fromEntries(lessons.map((l) => [l.key, l.id])),
    };
  }

  /** Signs a learner in and enrolls them; returns their id and the request options. */
  async function learner(username: string, courseId: number) {
    const user = await seedUser(pool(), { username, passwordHash: await hashPassword(PASSWORD) });
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: username, password: PASSWORD },
    });
    const session = {
      cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
      headers: { origin: 'http://localhost:3000' },
    };
    await app.inject({ method: 'POST', url: `/api/v1/courses/${courseId}/enroll`, ...session });
    return { userId: user.id, session };
  }

  function start(unitId: number, session: object) {
    return app.inject({ method: 'POST', url: `/api/v1/units/${unitId}/test-out`, ...session });
  }

  /** Responses with the first `right` exercises answered right and the rest wrong twice. */
  function responses(right = EXERCISES): object[] {
    return Array.from({ length: EXERCISES }, (_, i) => ({
      attempts: i < right ? ['Water'] : ['fire', 'ice'],
    }));
  }

  function complete(
    sessionId: number,
    learnerSession: { cookies: object; headers: object },
    payload: object,
    key?: string,
  ) {
    return app.inject({
      method: 'POST',
      url: `/api/v1/test-out-sessions/${sessionId}/complete`,
      cookies: learnerSession.cookies as Record<string, string>,
      headers: { ...learnerSession.headers, ...(key ? { 'idempotency-key': key } : {}) },
      payload,
    });
  }

  const counts = () =>
    sql<{ xp: number; units: number; progress: number; keys: number; sessions: number }>(
      `SELECT (SELECT count(*)::int FROM xp_events) AS xp,
              (SELECT count(*)::int FROM unit_completions) AS units,
              (SELECT count(*)::int FROM lesson_progress) AS progress,
              (SELECT count(*)::int FROM idempotency_keys) AS keys,
              (SELECT count(*)::int FROM lesson_sessions) AS sessions`,
    ).then((rows) => rows[0]);

  it('builds 20 exercises from every lesson of the unit, and resumes them (FR-024, FR-050)', async () => {
    const { courseId, unit } = await seed();
    const { session } = await learner('aiko', courseId);

    const started = await start(unit.u1!, session);
    expect(started.statusCode).toBe(200);
    const body = started.json<TestOutSession>();
    expect(body).toMatchObject({ unitId: unit.u1, unitTitle: 'u1', plugin: 'test' });
    // The lessons' stored exercises in turn: a1, b1, a2, b2, ...
    expect(body.exercises.map((e) => e.payload.prompt)).toEqual(
      Array.from({ length: 10 }, (_, i) => [`a${i + 1}`, `b${i + 1}`]).flat(),
    );
    expect((await start(unit.u1!, session)).json<TestOutSession>().id).toBe(body.id);
  });

  it('leaves drawing exercises out for a learner who turned drawing off (FR-074)', async () => {
    const { courseId, unit, lesson } = await seed();
    // A taught character with stroke data: drawing exercises need one (FR-072).
    const [kanji] = await sql(
      `INSERT INTO items (course_id, key, type, level_code) VALUES ($1, 'one', 'kanji', 'N5')
       RETURNING id`,
      [courseId],
    );
    await sql(`INSERT INTO lesson_items (lesson_id, item_id, position) VALUES ($1, $2, 0)`, [
      lesson.a,
      kanji!.id,
    ]);
    await sql(`INSERT INTO stroke_data (item_id, strokes) VALUES ($1, '{}')`, [kanji!.id]);
    await sql(
      `INSERT INTO exercises (lesson_id, position, type, payload, origin)
       VALUES ($1, 0, 'stroke_trace', $2, 'pinned')`,
      [lesson.a, { itemKey: 'one', character: '一' }],
    );
    const { userId, session } = await learner('aiko', courseId);
    await sql(
      `UPDATE users SET settings = settings || '{"drawingExercises": false}' WHERE id = $1`,
      [userId],
    );

    const body = (await start(unit.u1!, session)).json<TestOutSession>();
    expect(body.exercises).toHaveLength(EXERCISES);
    expect(body.exercises.map((e) => e.type)).not.toContain('stroke_trace');
    // Drawing is on by default.
    const other = await learner('bento', courseId);
    const drawn = (await start(unit.u1!, other.session)).json<TestOutSession>();
    expect(drawn.exercises[0]!.type).toBe('stroke_trace');
  });

  it('passes at 85%: finishes the unit, opens its lessons and the next unit, awards 30 XP (FR-024, FR-021)', async () => {
    const { courseId, unit } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    const { id } = (await start(unit.u1!, session)).json<TestOutSession>();

    const response = await complete(id, session, { responses: responses(17) });
    expect(response.statusCode).toBe(200);
    const result = response.json<TestOutCompletion>();
    expect(result).toMatchObject({
      unitId: unit.u1,
      accuracy: 85,
      passed: true,
      xpEarned: 30,
      totalXp: 30,
    });
    const [u1, u2] = result.path.sections[0]!.units;
    expect(u1!.lessons.map((l) => l.state)).toEqual(['available', 'available']);
    expect(u1!.testOutAvailable).toBe(false);
    expect(u2!.lessons[0]!.state).toBe('available');
    expect(u2!.testOutAvailable).toBe(true);
    expect(await sql(`SELECT reason, ref_id AS id, amount FROM xp_events`)).toEqual([
      { reason: 'test_out', id: unit.u1, amount: 30 },
    ]);
    expect(
      await sql(`SELECT unit_id AS id, tested_out FROM unit_completions WHERE user_id = $1`, [
        userId,
      ]),
    ).toEqual([{ id: unit.u1, tested_out: true }]);
    // FR-169: a pass completes the unit (3x); the 30 XP also reached the daily goal (+5 minutes).
    expect(
      await sql(`SELECT reason, multiplier::float, ends_at - started_at AS lasts FROM boosters`),
    ).toEqual([{ reason: 'unit_complete', multiplier: 3, lasts: { minutes: 20 } }]);
    // The session is used up, and a finished unit offers no test-out.
    expect(await counts()).toMatchObject({ progress: 0, sessions: 0 });
    expect((await complete(id, session, { responses: responses() })).statusCode).toBe(404);
    expect((await start(unit.u1!, session)).statusCode).toBe(409);
  });

  it('fails below 85% and changes nothing but the used-up session (FR-024)', async () => {
    const { courseId, unit } = await seed();
    const { session } = await learner('aiko', courseId);
    const { id } = (await start(unit.u1!, session)).json<TestOutSession>();

    // 16 of 20 is 80%, the closest score below 85% that 20 exercises allow.
    const response = await complete(id, session, { responses: responses(16) });
    expect(response.json<TestOutCompletion>()).toMatchObject({
      accuracy: 80,
      passed: false,
      xpEarned: 0,
      totalXp: 0,
      level: 1,
    });
    const [u1, u2] = response.json<TestOutCompletion>().path.sections[0]!.units;
    expect(u1!.lessons.map((l) => l.state)).toEqual(['available', 'locked']);
    expect(u1!.testOutAvailable).toBe(true);
    expect(u2!.lessons[0]!.state).toBe('locked');
    expect(await counts()).toEqual({ xp: 0, units: 0, progress: 0, keys: 0, sessions: 0 });
    expect(await sql(`SELECT 1 FROM boosters`)).toEqual([]);
  });

  it('fails at 84.6% even though it rounds to 85% (#382)', async () => {
    const { courseId, unit } = await seed();
    const { session } = await learner('aiko', courseId);
    const { id } = (await start(unit.u1!, session)).json<TestOutSession>();
    // The last 7 exercises become listening ones the learner skips: 11 of 13 answered right.
    const [row] = await sql<{ state: { exercises: { type: string }[] } }>(
      `SELECT state FROM lesson_sessions WHERE id = $1`,
      [id],
    );
    row!.state.exercises.slice(13).forEach((e) => (e.type = 'dictation'));
    await sql(`UPDATE lesson_sessions SET state = $2 WHERE id = $1`, [id, row!.state]);

    const payload = responses(11).map((r, i) => (i < 13 ? r : { skipped: true }));
    const response = await complete(id, session, { responses: payload });
    expect(response.json<TestOutCompletion>()).toMatchObject({
      accuracy: 85,
      passed: false,
      xpEarned: 0,
    });
  });

  it('applies a repeated Idempotency-Key once and replays the first response (FR-052)', async () => {
    const { courseId, unit } = await seed();
    const { session } = await learner('aiko', courseId);
    const { id } = (await start(unit.u1!, session)).json<TestOutSession>();

    const first = await complete(id, session, { responses: responses() }, 'key-1');
    const again = await complete(id, session, { responses: responses() }, 'key-1');
    expect(first.statusCode).toBe(200);
    expect(again.statusCode).toBe(200);
    expect(again.json()).toEqual(first.json());
    expect(await counts()).toEqual({ xp: 1, units: 1, progress: 0, keys: 1, sessions: 0 });

    const other = await complete(id, session, { responses: responses(3) }, 'key-1');
    expect(other.statusCode).toBe(409);
    expect(other.json()).toMatchObject({ error: { code: 'idempotency_conflict' } });
  });

  it('refuses locked and unknown units, and sessions of the other kind or another learner (NFR-14)', async () => {
    const { courseId, unit, lesson } = await seed();
    const aiko = await learner('aiko', courseId);
    const ben = await learner('ben', courseId);

    expect((await start(unit.u2!, aiko.session)).statusCode).toBe(403);
    expect((await start(999999, aiko.session)).statusCode).toBe(404);

    const { id } = (await start(unit.u1!, aiko.session)).json<TestOutSession>();
    expect((await complete(id, ben.session, { responses: responses() })).statusCode).toBe(404);
    expect((await complete(id, aiko.session, { responses: responses().slice(1) })).statusCode).toBe(
      400,
    );
    // A test-out session does not complete as a lesson, nor a lesson session as a test-out.
    const asLesson = await app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${id}/complete`,
      ...aiko.session,
      payload: { responses: responses().slice(0, 10) },
    });
    expect(asLesson.statusCode).toBe(404);
    const lessonSession = await app.inject({
      method: 'POST',
      url: `/api/v1/lessons/${lesson.a}/sessions`,
      ...aiko.session,
    });
    const asTestOut = await complete(lessonSession.json<{ id: number }>().id, aiko.session, {
      responses: responses(),
    });
    expect(asTestOut.statusCode).toBe(404);
    expect(await counts()).toEqual({ xp: 0, units: 0, progress: 0, keys: 0, sessions: 2 });
  });

  // FR-260 (#456)
  describe('resuming', () => {
    const save = (
      sessionId: number,
      index: number,
      learnerSession: { cookies: object; headers: object },
      payload: object,
    ) =>
      app.inject({
        method: 'PUT',
        url: `/api/v1/test-out-sessions/${sessionId}/answers/${index}`,
        cookies: learnerSession.cookies as Record<string, string>,
        headers: learnerSession.headers as Record<string, string>,
        payload,
      });
    const right = { attempts: ['Water'] };
    const wrong = { attempts: ['fire', 'ice'] };
    const minutesLeft = async () =>
      (
        await sql<{ left: number }>(
          `SELECT round(extract(epoch FROM expires_at - now()) / 60)::int AS left
             FROM lesson_sessions ORDER BY id DESC LIMIT 1`,
        )
      )[0]!.left;

    it('returns the answers so far within the hour, which each answer restarts', async () => {
      const { courseId, unit } = await seed();
      const { session } = await learner('aiko', courseId);
      const { id, answers } = (await start(unit.u1!, session)).json<TestOutSession>();
      expect(answers).toBeUndefined();
      expect(await minutesLeft()).toBe(60);
      await sql(`UPDATE lesson_sessions SET expires_at = now() + interval '5 minutes'`);
      expect((await save(id, 0, session, right)).statusCode).toBe(204);
      expect((await save(id, 1, session, wrong)).statusCode).toBe(204);
      expect(await minutesLeft()).toBe(60);

      const resumed = (await start(unit.u1!, session)).json<TestOutSession>();
      expect(resumed).toMatchObject({ id, answers: { 0: right, 1: wrong } });
    });

    it('starts fresh after the hour', async () => {
      const { courseId, unit } = await seed();
      const { session } = await learner('aiko', courseId);
      const { id } = (await start(unit.u1!, session)).json<TestOutSession>();
      await save(id, 0, session, right);
      await sql(
        `UPDATE lesson_sessions
            SET created_at = now() - interval '2 hours', expires_at = now() - interval '1 second'`,
      );
      const fresh = (await start(unit.u1!, session)).json<TestOutSession>();
      expect(fresh.id).not.toBe(id);
      expect(fresh.answers).toBeUndefined();
    });

    it('keeps the first answer, and grades it whatever completion sends', async () => {
      const { courseId, unit } = await seed();
      const { session } = await learner('aiko', courseId);
      const { id } = (await start(unit.u1!, session)).json<TestOutSession>();
      for (let i = 0; i < 4; i++) await save(id, i, session, wrong);
      expect((await save(id, 0, session, right)).statusCode).toBe(204);
      const result = await complete(id, session, { responses: responses() });
      expect(result.json<TestOutCompletion>()).toMatchObject({ accuracy: 80, passed: false });
      expect(await counts()).toMatchObject({ xp: 0, units: 0, sessions: 0 });
    });

    it('refuses answers it could not grade, and sessions that are not the learner’s (NFR-14)', async () => {
      const { courseId, unit, lesson } = await seed();
      const aiko = await learner('aiko', courseId);
      const ben = await learner('ben', courseId);
      const { id } = (await start(unit.u1!, aiko.session)).json<TestOutSession>();
      expect((await save(id, 0, ben.session, right)).statusCode).toBe(404);
      expect((await save(id, 20, aiko.session, right)).statusCode).toBe(404);
      expect((await save(id, 40, aiko.session, right)).statusCode).toBe(400);
      expect((await save(id, 0, aiko.session, { skipped: true })).statusCode).toBe(400);
      expect((await save(id, 0, aiko.session, { attempts: [7] })).statusCode).toBe(400);
      const lessonSession = await app.inject({
        method: 'POST',
        url: `/api/v1/lessons/${lesson.a}/sessions`,
        ...aiko.session,
      });
      const lessonId = lessonSession.json<{ id: number }>().id;
      expect((await save(lessonId, 0, aiko.session, right)).statusCode).toBe(404);
      expect((await start(unit.u1!, aiko.session)).json<TestOutSession>().answers).toBeUndefined();
    });
  });

  // FR-259
  describe('section test-out', () => {
    const startSection = (sectionId: number, session: object) =>
      app.inject({ method: 'POST', url: `/api/v1/sections/${sectionId}/test-out`, ...session });
    const answers = (right: number) =>
      Array.from({ length: 40 }, (_, i) => ({
        attempts: i < right ? ['Water'] : ['fire', 'ice'],
      }));

    /** The unit test-out's course, with 30 exercises a lesson and a second section (unit u3). */
    async function seedSections() {
      const seeded = await seed();
      await sql(
        `INSERT INTO exercises (lesson_id, type, payload, origin)
         SELECT l.id, 'test_echo', jsonb_build_object('prompt', l.key || n, 'answer', 'Water'),
                'authored'
           FROM lessons l, generate_series(11, 30) AS n`,
      );
      const [first] = await sql(`SELECT id FROM sections`);
      const [second] = await sql(
        `INSERT INTO sections (course_id, key, position, title, level_code)
         VALUES ($1, 's2', 1, 'N5 part 2', 'N5') RETURNING id`,
        [seeded.courseId],
      );
      const [u3] = await sql(
        `INSERT INTO units (section_id, key, position, title, status)
         VALUES ($1, 'u3', 0, 'u3', 'published') RETURNING id`,
        [second!.id],
      );
      await sql(
        `INSERT INTO lessons (unit_id, key, position, type, title, status)
         VALUES ($1, 'd', 0, 'unit_review', 'd', 'published')`,
        [u3!.id],
      );
      // An item each in u1 and u2, for the review entries.
      await sql(
        `WITH i AS (
           INSERT INTO items (course_id, key, type, level_code, data)
           SELECT $1, 'ja:kana:' || c, 'kana', 'N5',
                  jsonb_build_object('character', c, 'romaji', r, 'script', 'hiragana')
             FROM (VALUES ('あ', 'a'), ('い', 'i')) v(c, r)
           RETURNING id, key)
         INSERT INTO lesson_items (lesson_id, item_id, position)
         SELECT l.id, i.id, 0 FROM i
           JOIN lessons l ON l.key = CASE i.key WHEN 'ja:kana:あ' THEN 'a' ELSE 'c' END`,
        [seeded.courseId],
      );
      return { ...seeded, section: first!.id, section2: second!.id, u3: u3!.id };
    }

    it('draws 40 exercises from every unit in turn, and resumes them (FR-050)', async () => {
      const { courseId, unit, section } = await seedSections();
      const { session } = await learner('aiko', courseId);
      const response = await startSection(section, session);
      expect(response.statusCode).toBe(200);
      const started = response.json<SectionTestOutSession>();
      expect(started).toMatchObject({
        sectionId: section,
        sectionTitle: 'N5',
        unitIds: [unit.u1, unit.u2],
      });
      expect(started.exercises).toHaveLength(40);
      const fromU2 = started.exercises.filter((e) => String(e.payload.prompt).startsWith('c'));
      expect(fromU2).toHaveLength(20);
      const right = { attempts: ['Water'] };
      await app.inject({
        method: 'PUT',
        url: `/api/v1/test-out-sessions/${started.id}/answers/39`,
        ...session,
        payload: right,
      });
      expect((await startSection(section, session)).json<SectionTestOutSession>()).toMatchObject({
        id: started.id,
        answers: { 39: right }, // FR-260
      });
    });

    it('passes at 85%: finishes its units, opens the next section, awards 60 XP once (FR-021)', async () => {
      const { courseId, unit, section, section2 } = await seedSections();
      const { userId, session } = await learner('aiko', courseId);
      const { id } = (await startSection(section, session)).json<SectionTestOutSession>();

      const response = await complete(id, session, { responses: answers(34) }, 'k1');
      expect(response.statusCode).toBe(200);
      const result = response.json<SectionTestOutCompletion>();
      expect(result).toMatchObject({
        sectionId: section,
        accuracy: 85,
        passed: true,
        xpEarned: 60,
        totalXp: 60,
      });
      const [s1, s2] = result.path.sections;
      expect(s1!.testOutAvailable).toBe(false);
      expect(s2!.units[0]!.lessons[0]!.state).toBe('available');
      // One unit left there: it has its own test-out.
      expect(s2!.testOutAvailable).toBe(false);
      expect((await startSection(section2, session)).statusCode).toBe(409);
      expect(await sql(`SELECT reason, ref_id AS id, amount FROM xp_events`)).toEqual([
        { reason: 'section_test_out', id: section, amount: 60 },
      ]);
      expect(
        await sql(
          `SELECT unit_id AS id, tested_out FROM unit_completions WHERE user_id = $1 ORDER BY 1`,
          [userId],
        ),
      ).toEqual([
        { id: unit.u1, tested_out: true },
        { id: unit.u2, tested_out: true },
      ]);
      // FR-110: the items of both units enter reviews.
      expect(
        await sql(
          `SELECT count(DISTINCT item_id)::int AS n FROM item_progress WHERE user_id = $1`,
          [userId],
        ),
      ).toEqual([{ n: 2 }]);

      // FR-052: the same key replays the response; the session is used up.
      const again = await complete(id, session, { responses: answers(34) }, 'k1');
      expect(again.json()).toEqual(response.json());
      expect(await counts()).toMatchObject({ xp: 1, units: 2, sessions: 0 });
      expect((await complete(id, session, { responses: answers(40) })).statusCode).toBe(404);
      expect((await startSection(section, session)).statusCode).toBe(409);
    });

    it('fails below 85% and changes nothing but the used-up session', async () => {
      const { courseId, section } = await seedSections();
      const { session } = await learner('aiko', courseId);
      const { id } = (await startSection(section, session)).json<SectionTestOutSession>();
      const response = await complete(id, session, { responses: answers(33) });
      expect(response.json()).toMatchObject({ sectionId: section, passed: false, xpEarned: 0 });
      expect(await counts()).toEqual({ xp: 0, units: 0, progress: 0, keys: 0, sessions: 0 });
      expect(await sql(`SELECT 1 FROM item_progress`)).toEqual([]);
    });

    it('covers only the units left, and completes only the units it tested', async () => {
      const { courseId, unit, section } = await seedSections();
      const { userId, session } = await learner('aiko', courseId);
      const [u4] = await sql(
        `INSERT INTO units (section_id, key, position, title, status)
         VALUES ($1, 'u4', 2, 'u4', 'published') RETURNING id`,
        [section],
      );
      await sql(
        `WITH l AS (INSERT INTO lessons (unit_id, key, position, type, title, status)
                    VALUES ($1, 'e', 0, 'unit_review', 'e', 'published') RETURNING id)
         INSERT INTO exercises (lesson_id, type, payload, origin)
         SELECT l.id, 'test_echo', jsonb_build_object('prompt', 'e' || n, 'answer', 'Water'),
                'authored'
           FROM l, generate_series(1, 30) AS n`,
        [u4!.id],
      );
      await sql(`INSERT INTO unit_completions (user_id, unit_id) VALUES ($1, $2)`, [
        userId,
        unit.u1,
      ]);
      const started = (await startSection(section, session)).json<SectionTestOutSession>();
      expect(started.unitIds).toEqual([unit.u2, u4!.id]);

      // Published after the test began, so it was not tested.
      const [late] = await sql(
        `INSERT INTO units (section_id, key, position, title, status)
         VALUES ($1, 'u5', 3, 'u5', 'published') RETURNING id`,
        [section],
      );
      await complete(started.id, session, { responses: answers(40) });
      const done = await sql(`SELECT unit_id AS id, tested_out FROM unit_completions ORDER BY 1`);
      expect(done).toHaveLength(3);
      expect(done).toContainEqual({ id: unit.u1, tested_out: false });
      expect(done).not.toContainEqual(expect.objectContaining({ id: late!.id }));
    });

    it("refuses a locked or unknown section and another learner's session (NFR-14)", async () => {
      const { courseId, section, section2 } = await seedSections();
      const aiko = await learner('aiko', courseId);
      const ben = await learner('ben', courseId);
      expect((await startSection(section2, aiko.session)).statusCode).toBe(403);
      expect((await startSection(999999, aiko.session)).statusCode).toBe(404);
      const { id } = (await startSection(section, aiko.session)).json<SectionTestOutSession>();
      expect((await complete(id, ben.session, { responses: answers(40) })).statusCode).toBe(404);
      // One response per exercise of this session, not of a unit's.
      expect((await complete(id, aiko.session, { responses: responses() })).statusCode).toBe(400);
      expect(await counts()).toMatchObject({ xp: 0, units: 0, sessions: 1 });
    });
  });
});
