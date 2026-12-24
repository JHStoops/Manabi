import type { FastifyInstance } from 'fastify';
import type {
  CoursePath,
  ExerciseGenerator,
  LanguagePlugin,
  UnitChallengeCompletion,
  UnitChallengeSession,
} from '@manabi/core';
import type * as Core from '@manabi/core';
import type * as LangJa from '@manabi/lang-ja';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { sessionOf } from '../../test/session';
import { hashPassword } from '../auth/passwords';
import { clearContentCache } from '../courses/service';

// API tests for unit challenges (issue #114): FR-057, FR-058, DR-13, NFR-20.

// A test language whose sentence generators make one test exercise (answer 'Water') per sentence
// of the item, named after the sentence, and whose words have one facet reviewed by them.
jest.mock('../../plugins', () => {
  const core = jest.requireActual<typeof Core>('@manabi/core');
  const { japanese } = jest.requireActual<typeof LangJa>('@manabi/lang-ja');
  const { testPlugin } = jest.requireActual<{ testPlugin: LanguagePlugin }>(
    '@manabi/core/src/testExerciseType',
  );
  const bySentence =
    (kind: string): ExerciseGenerator =>
    (item, { sentences }) =>
      sentences
        .filter((s) => s.tokens.some((t) => t.itemId === item.id))
        .map((s) => ({
          type: 'test_echo',
          payload: { prompt: `${kind}${s.id}`, answer: 'Water' },
        }));
  const test: LanguagePlugin = {
    ...japanese,
    code: 'test',
    checkAnswer: testPlugin.checkAnswer,
    generators: { word_bank: bySentence('wb'), fill_blank: bySentence('fb') },
    // Reading is never asked in a challenge here, as with the real plugin's typed answers.
    reviewFacets: () => ({ meaning: ['test_echo'], reading: ['typed_answer'] }),
    testsFacet: undefined,
  };
  return { languagePlugins: core.createLanguagePluginRegistry([japanese, test]) };
});

const PASSWORD = 'correct horse battery';

describeWithDb('unit challenge API', () => {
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
   * Course 'test' with sections N5 and N4. N5 has unit u1 (vocabulary lesson a teaching w1 to w6)
   * and unit u2 (lesson b teaching w7). `challenging` sentences of u1, one per word from w1 on,
   * have N5 vocabulary and N4 grammar.
   */
  async function seed(challenging = 5) {
    const [course] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('test-en', 'ja', 'en', 'test', 'Test', 'published') RETURNING id`,
    );
    const courseId = course!.id;
    const [n5] = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 's:n5', 0, 'N5', 'N5'), ($1, 's:n4', 1, 'N4', 'N4') RETURNING id`,
      [courseId],
    );
    const units = await sql<{ id: number; key: string }>(
      `INSERT INTO units (section_id, key, position, title, status)
       VALUES ($1, 'u1', 0, 'u1', 'published'), ($1, 'u2', 1, 'u2', 'published')
       RETURNING id, key`,
      [n5!.id],
    );
    const unit = Object.fromEntries(units.map((u) => [u.key, u.id]));
    const lessons = await sql<{ id: number; key: string }>(
      `INSERT INTO lessons (unit_id, key, position, type, title, status)
       VALUES ($1, 'a', 0, 'vocabulary', 'a', 'published'),
              ($2, 'b', 0, 'vocabulary', 'b', 'published')
       RETURNING id, key`,
      [unit.u1, unit.u2],
    );
    const lesson = Object.fromEntries(lessons.map((l) => [l.key, l.id]));
    const items = await sql<{ id: number; key: string }>(
      `INSERT INTO items (course_id, key, type, level_code)
       SELECT $1, 'w' || n, 'word', 'N5' FROM generate_series(1, 7) AS n RETURNING id, key`,
      [courseId],
    );
    const item = Object.fromEntries(items.map((i) => [i.key, i.id]));
    await sql(
      `INSERT INTO lesson_items (lesson_id, item_id, position)
       SELECT CASE WHEN i.key = 'w7' THEN $2::bigint ELSE $1::bigint END, i.id, i.id FROM items i`,
      [lesson.a, lesson.b],
    );
    const sentences: number[] = [];
    for (let n = 1; n <= challenging; n++) {
      sentences.push(await sentence(courseId, [item[`w${n}`]!], 'N5', 'N4'));
    }
    return { courseId, unit, lesson, item, sentences };
  }

  /** A sentence linking `itemIds` (one tile each) with these levels. */
  async function sentence(courseId: number, itemIds: number[], vocab: string, grammar: string) {
    const tokens = itemIds.map((itemId) => ({ surface: 'x', base: 'x', reading: 'x', itemId }));
    const [row] = await sql(
      `INSERT INTO sentences (course_id, text, tokens, translation, vocab_level_code,
                              grammar_level_code)
       VALUES ($1, 'x', $2, 'x', $3, $4) RETURNING id`,
      [courseId, JSON.stringify(tokens), vocab, grammar],
    );
    await sql(`INSERT INTO sentence_items (sentence_id, item_id) SELECT $1, unnest($2::bigint[])`, [
      row!.id,
      itemIds,
    ]);
    return row!.id;
  }

  /** Signs a learner in and enrolls them; returns their id and the request options. */
  async function learner(username: string, courseId: number) {
    const user = await seedUser(pool(), { username, passwordHash: await hashPassword(PASSWORD) });
    await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [user.id, courseId]);
    const session = await sessionOf(app, username, PASSWORD);
    return { userId: user.id, session };
  }

  /** Completes the unit's lesson `lessonId` as its lessons would (FR-021). */
  async function finishUnit(userId: number, unitId: number, lessonId: number) {
    await sql(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed_at, best_accuracy)
       VALUES ($1, $2, now(), 100)`,
      [userId, lessonId],
    );
    await sql(`INSERT INTO unit_completions (user_id, unit_id) VALUES ($1, $2)`, [userId, unitId]);
  }

  const start = (unitId: number, session: object) =>
    app.inject({ method: 'POST', url: `/api/v1/units/${unitId}/challenge`, ...session });

  function complete(
    sessionId: number,
    learnerSession: { cookies: object; headers: object },
    responses: object[],
    key?: string,
  ) {
    return app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${sessionId}/complete`,
      cookies: learnerSession.cookies as Record<string, string>,
      headers: { ...learnerSession.headers, ...(key ? { 'idempotency-key': key } : {}) },
      payload: { responses },
    });
  }

  /** One response per exercise: right, except the exercises `wrong` picks (wrong twice). */
  const answers = (body: UnitChallengeSession, wrong = (_prompt: string) => false) =>
    body.exercises.map((e) => ({
      attempts: wrong(String(e.payload.prompt)) ? ['fire', 'ice'] : ['Water'],
    }));

  async function pathUnits(courseId: number, session: object) {
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/courses/${courseId}/path`,
      ...session,
    });
    return response.json<CoursePath>().sections[0]!.units;
  }

  it('keeps course content for 10 minutes, but never progress, and starts from the database (NFR-01)', async () => {
    const { courseId, unit, lesson, item } = await seed(4);
    const aiko = await learner('aiko', courseId);
    await finishUnit(aiko.userId, unit.u1!, lesson.a!);
    const offered = async (who: typeof aiko) =>
      (await pathUnits(courseId, who.session))[0]!.challengeAvailable;
    expect(await offered(aiko)).toBe(false);

    // A fifth sentence: the path shows it later, but the challenge itself starts at once.
    await sentence(courseId, [item.w5!], 'N5', 'N4');
    expect(await offered(aiko)).toBe(false);
    expect((await start(unit.u1!, aiko.session)).statusCode).toBe(200);
    const later = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 10 * 60_000);
    try {
      expect(await offered(aiko)).toBe(true);
      // Another learner's path has their own progress, read each time.
      const ben = await learner('ben', courseId);
      expect(await offered(ben)).toBe(false);
      await finishUnit(ben.userId, unit.u1!, lesson.a!);
      expect(await offered(ben)).toBe(true);
    } finally {
      later.mockRestore();
    }
  });

  it('is not offered before the unit is completed, nor with fewer than 5 sentences (FR-057)', async () => {
    const few = await seed(4);
    const aiko = await learner('aiko', few.courseId);
    expect((await pathUnits(few.courseId, aiko.session))[0]).toMatchObject({
      challengeAvailable: false,
      challengeCompleted: false,
    });
    expect((await start(few.unit.u1!, aiko.session)).statusCode).toBe(409);

    await finishUnit(aiko.userId, few.unit.u1!, few.lesson.a!);
    // Completed, but only 4 challenging sentences.
    expect((await pathUnits(few.courseId, aiko.session))[0]!.challengeAvailable).toBe(false);
    expect((await start(few.unit.u1!, aiko.session)).statusCode).toBe(409);

    // A fifth: grammar one level up, vocabulary at the section level.
    await sentence(few.courseId, [few.item.w5!], 'N5', 'N4');
    // Not challenging: vocabulary above the section level, or grammar at it.
    await sentence(few.courseId, [few.item.w6!], 'N4', 'N4');
    clearContentCache();
    const units = await pathUnits(few.courseId, aiko.session);
    expect(units.map((u) => u.challengeAvailable)).toEqual([true, false]);
    const started = await start(few.unit.u1!, aiko.session);
    expect(started.statusCode).toBe(200);
    const body = started.json<UnitChallengeSession>();
    expect(body).toMatchObject({ challenge: true, unitId: few.unit.u1, plugin: 'test' });
    // 5 sentences × 2 generators.
    expect(body.exercises).toHaveLength(10);
    expect((await start(few.unit.u1!, aiko.session)).json<UnitChallengeSession>().id).toBe(body.id);
  });

  it('awards 15 + 8 XP the first time and 8 after, once per Idempotency-Key (FR-058, NFR-20)', async () => {
    const { courseId, unit, lesson } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await finishUnit(userId, unit.u1!, lesson.a!);

    const first = (await start(unit.u1!, session)).json<UnitChallengeSession>();
    const done = await complete(first.id, session, answers(first), 'key-1');
    expect(done.statusCode).toBe(200);
    const result = done.json<UnitChallengeCompletion>();
    expect(result).toMatchObject({ unitId: unit.u1, accuracy: 100, xpEarned: 23, totalXp: 23 });
    expect((await pathUnits(courseId, session))[0]!.challengeCompleted).toBe(true);
    // A retry replays the first response and changes nothing.
    const again = await complete(first.id, session, answers(first), 'key-1');
    expect(again.json()).toEqual(done.json());

    const second = (await start(unit.u1!, session)).json<UnitChallengeSession>();
    expect(second.id).not.toBe(first.id);
    // FR-169, FR-170: the first completion's 23 XP reached the daily goal (20), so the replay
    // runs under the 2x booster: its row keeps the 1.5x base amount, the multiplier and both.
    const replay = await complete(second.id, session, answers(second));
    expect(replay.json<UnitChallengeCompletion>()).toMatchObject({ xpEarned: 16, totalXp: 39 });
    expect(
      await sql(
        `SELECT reason, ref_id, base_amount, multiplier::float, amount FROM xp_events ORDER BY id`,
      ),
    ).toEqual(
      [
        [15, 1],
        [8, 1],
        [8, 2],
      ].map(([base, multiplier]) => ({
        reason: 'unit_challenge',
        ref_id: unit.u1,
        base_amount: base,
        multiplier,
        amount: base! * multiplier!,
      })),
    );
  });

  it('drops a due item that was answered wrong and logs it; an item not due is unchanged (FR-058)', async () => {
    const { courseId, unit, lesson, item, sentences } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await finishUnit(userId, unit.u1!, lesson.a!);
    await sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'meaning', 4, now() - interval '1 hour'),
              ($1, $3, 'meaning', 4, now() + interval '1 day')`,
      [userId, item.w1, item.w2],
    );
    const notDue = await sql(`SELECT * FROM item_progress WHERE item_id = $1`, [item.w2]);

    const body = (await start(unit.u1!, session)).json<UnitChallengeSession>();
    // Every exercise on w1's sentence wrong, and on w2's too.
    const wrong = (prompt: string) =>
      [sentences[0], sentences[1]].some((id) => prompt.endsWith(`b${id}`));
    expect((await complete(body.id, session, answers(body, wrong))).statusCode).toBe(200);

    expect(await sql(`SELECT stage FROM item_progress WHERE item_id = $1`, [item.w1])).toEqual([
      { stage: 3 },
    ]);
    expect(
      await sql(
        `SELECT item_id, facet, exercise_type, correct, stage_before, stage_after
           FROM review_log ORDER BY id`,
      ),
    ).toEqual([
      {
        item_id: item.w1,
        facet: 'meaning',
        exercise_type: 'test_echo',
        correct: false,
        stage_before: 4,
        stage_after: 4,
      },
      {
        item_id: item.w1,
        facet: 'meaning',
        exercise_type: 'test_echo',
        correct: false,
        stage_before: 4,
        stage_after: 3,
      },
    ]);
    expect(await sql(`SELECT * FROM item_progress WHERE item_id = $1`, [item.w2])).toEqual(notDue);
  });

  it('moves a due item up only when every due facet was asked (FR-058, FR-112)', async () => {
    const { courseId, unit, lesson, item } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await finishUnit(userId, unit.u1!, lesson.a!);
    // w1: only meaning due; w2: meaning and reading due, reading never asked.
    await sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'meaning', 4, now() - interval '1 hour'),
              ($1, $3, 'meaning', 4, now() - interval '1 hour'),
              ($1, $3, 'reading', 4, now() - interval '1 hour')`,
      [userId, item.w1, item.w2],
    );
    const body = (await start(unit.u1!, session)).json<UnitChallengeSession>();
    await complete(body.id, session, answers(body));

    expect(
      await sql(`SELECT item_id, facet, stage FROM item_progress ORDER BY item_id, facet`),
    ).toEqual([
      { item_id: item.w1, facet: 'meaning', stage: 5 },
      { item_id: item.w2, facet: 'meaning', stage: 4 },
      { item_id: item.w2, facet: 'reading', stage: 4 },
    ]);
    // Every counted answer is logged; w2's show no move.
    expect(
      await sql(
        `SELECT DISTINCT item_id, stage_before, stage_after FROM review_log
          WHERE item_id = $1`,
        [item.w2],
      ),
    ).toEqual([{ item_id: item.w2, stage_before: 4, stage_after: 4 }]);
  });

  it('keeps an open test-out and the challenge of one unit apart (FR-050)', async () => {
    const { courseId, unit, lesson } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await sql(
      `INSERT INTO lesson_sessions (user_id, unit_id, state, expires_at)
       VALUES ($1, $2, '{"exercises": []}', now() + interval '1 hour')`,
      [userId, unit.u1],
    );
    await finishUnit(userId, unit.u1!, lesson.a!);
    const body = (await start(unit.u1!, session)).json<UnitChallengeSession>();
    expect(body.challenge).toBe(true);
    expect(await sql(`SELECT count(*)::int AS n FROM lesson_sessions`)).toEqual([{ n: 2 }]);
  });

  it('never changes unlocking, completed or skipped (FR-057)', async () => {
    const { courseId, unit, lesson } = await seed();
    const { userId, session } = await learner('aiko', courseId);
    await finishUnit(userId, unit.u1!, lesson.a!);
    // Skipped: the next unit is open anyway.
    const before = await pathUnits(courseId, session);
    expect(before[1]!.lessons[0]!.state).toBe('available');

    const body = (await start(unit.u1!, session)).json<UnitChallengeSession>();
    expect((await complete(body.id, session, answers(body))).statusCode).toBe(200);
    const after = await pathUnits(courseId, session);
    expect(after.map((u) => u.lessons.map((l) => l.state))).toEqual(
      before.map((u) => u.lessons.map((l) => l.state)),
    );
    expect(await sql(`SELECT count(*)::int AS n FROM lesson_progress`)).toEqual([{ n: 1 }]);
    expect(await sql(`SELECT count(*)::int AS n FROM unit_completions`)).toEqual([{ n: 1 }]);
  });

  it('does not complete as a test-out, nor for another learner (NFR-14)', async () => {
    const { courseId, unit, lesson } = await seed();
    const aiko = await learner('aiko', courseId);
    const ben = await learner('ben', courseId);
    await finishUnit(aiko.userId, unit.u1!, lesson.a!);
    const body = (await start(unit.u1!, aiko.session)).json<UnitChallengeSession>();

    expect((await complete(body.id, ben.session, answers(body))).statusCode).toBe(404);
    const asTestOut = await app.inject({
      method: 'POST',
      url: `/api/v1/test-out-sessions/${body.id}/complete`,
      ...aiko.session,
      payload: { responses: Array.from({ length: 20 }, () => ({ attempts: ['Water'] })) },
    });
    expect(asTestOut.statusCode).toBe(404);
    expect(await sql(`SELECT count(*)::int AS n FROM xp_events`)).toEqual([{ n: 0 }]);
  });
});
