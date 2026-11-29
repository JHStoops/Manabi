import type { FastifyInstance } from 'fastify';
import type { LessonSession, ReviewSession, SessionExercise } from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';

// API tests for listening lessons and skipped listening exercises (issue #68): FR-040, FR-045,
// FR-110, FR-134, FR-135; owner decisions on #68.

const PASSWORD = 'correct horse battery';
const word = (written: string, reading: string, meaning: string) => ({
  written,
  reading,
  senses: [{ partsOfSpeech: ['n'], meanings: [meaning] }],
});

/** The answer each exercise type grades as correct. */
function rightAnswer(e: SessionExercise): unknown {
  const p = e.payload as Record<string, unknown>;
  if (['choice', 'listen_choose', 'reading_in_context'].includes(e.type)) return p.correct;
  if (e.type === 'match_pairs') return [0, 1, 2, 3, 4];
  if (e.type === 'word_bank' || e.type === 'reorder') return (p.acceptedOrders as number[][])[0];
  return (p.accept as { text: string }[])[0]!.text;
}
const wrongAnswer = (e: SessionExercise): unknown =>
  e.type === 'listen_choose' ? ((e.payload.correct as number) + 1) % 4 : 'ばつ';
const audioItem = (e: SessionExercise) => (e.payload.audio as { itemId: number }).itemId;

describeWithDb('listening lessons API', () => {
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

  function sql<R extends object = { id: number }>(text: string, params: unknown[] = []) {
    return query<R>(pool(), text, params);
  }

  /**
   * Unit 0 teaches four words in a vocabulary lesson; unit 1 teaches four more, then has the
   * listening lesson under test, which has no items of its own.
   */
  async function seed() {
    const [course] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('ja-en', 'ja', 'en', 'ja', 'Japanese', 'published') RETURNING id`,
    );
    const courseId = course!.id;
    const lessons = await sql<{ id: number; key: string }>(
      `WITH s AS (
         INSERT INTO sections (course_id, key, position, title, level_code)
         VALUES ($1, 's', 0, 'N5', 'N5') RETURNING id
       ), u AS (
         INSERT INTO units (section_id, key, position, title, status)
         SELECT id, k, p, k, 'published' FROM s, (VALUES ('u0', 0), ('u1', 1)) AS v (k, p)
         RETURNING id, key
       )
       INSERT INTO lessons (unit_id, key, position, type, title, status)
       SELECT u.id, l.key, l.position, l.type, l.key, 'published'
         FROM u JOIN (VALUES ('u0', 'v0', 0, 'vocabulary'), ('u1', 'v1', 0, 'vocabulary'),
                             ('u1', 'l', 1, 'listening')) AS l (unit, key, position, type)
              ON l.unit = u.key
       RETURNING id, key`,
      [courseId],
    );
    const lesson = Object.fromEntries(lessons.map((l) => [l.key, l.id]));
    const items: Record<string, number> = {};
    const words: [string, string, string, string][] = [
      ['犬', 'いぬ', 'dog', 'v0'],
      ['猫', 'ねこ', 'cat', 'v0'],
      ['水', 'みず', 'water', 'v0'],
      ['山', 'やま', 'mountain', 'v0'],
      ['川', 'かわ', 'river', 'v1'],
      ['本', 'ほん', 'book', 'v1'],
      ['火', 'ひ', 'fire', 'v1'],
      ['雨', 'あめ', 'rain', 'v1'],
    ];
    for (const [i, [written, reading, meaning, lessonKey]] of words.entries()) {
      const [row] = await sql(
        `INSERT INTO items (course_id, key, type, level_code, data)
         VALUES ($1, $2, 'word', 'N5', $3) RETURNING id`,
        [courseId, `w:${written}`, word(written, reading, meaning)],
      );
      items[written] = row!.id;
      await sql(`INSERT INTO lesson_items (lesson_id, item_id, position) VALUES ($1, $2, $3)`, [
        lesson[lessonKey],
        row!.id,
        i,
      ]);
    }
    return { courseId, lesson, items };
  }

  async function learner(courseId: number) {
    const user = await seedUser(pool(), {
      username: 'aiko',
      passwordHash: await hashPassword(PASSWORD),
    });
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: 'aiko', password: PASSWORD },
    });
    const session = {
      cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
      headers: { origin: 'http://localhost:3000' },
    };
    await app.inject({ method: 'POST', url: `/api/v1/courses/${courseId}/enroll`, ...session });
    return { userId: user.id, session };
  }

  const start = (lessonId: number, session: object) =>
    app.inject({ method: 'POST', url: `/api/v1/lessons/${lessonId}/sessions`, ...session });
  const complete = (sessionId: number, responses: unknown[], session: object) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${sessionId}/complete`,
      ...session,
      payload: { responses },
    });

  async function completeEarlier(userId: number, lessonIds: number[]) {
    await sql(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed_at, best_accuracy)
       SELECT $1, unnest($2::bigint[]), now(), 100`,
      [userId, lessonIds],
    );
  }

  it('serves only EX-07 and EX-08 over taught words, its unit first, with no teaching cards (FR-040)', async () => {
    const { courseId, lesson, items } = await seed();
    const { userId, session } = await learner(courseId);
    await completeEarlier(userId, [lesson.v0!, lesson.v1!]);

    const response = await start(lesson.l!, session);
    expect(response.statusCode).toBe(200);
    const body = response.json<LessonSession>();
    expect(body.teachingCards).toEqual([]);
    expect(body.exercises.length).toBeGreaterThanOrEqual(10);
    expect(new Set(body.exercises.map((e) => e.type))).toEqual(
      new Set(['listen_choose', 'dictation']),
    );
    const unit1 = ['川', '本', '火', '雨'].map((w) => items[w]);
    expect(
      body.exercises
        .slice(0, 4)
        .map(audioItem)
        .every((id) => unit1.includes(id)),
    ).toBe(true);

    // FR-134: skipped exercises count neither way; nothing new goes into reviews.
    const [first, second, ...rest] = body.exercises;
    const done = await complete(
      body.id,
      [
        { attempts: [rightAnswer(first!)] },
        { attempts: [wrongAnswer(second!)] },
        ...rest.map(() => ({ skipped: true })),
      ],
      session,
    );
    expect(done.statusCode).toBe(200);
    expect(done.json<{ accuracy: number }>().accuracy).toBe(50);
    expect(await sql(`SELECT 1 FROM item_progress WHERE user_id = $1`, [userId])).toEqual([]);
  });

  it('accepts skip markers in a unit test-out, leaving them out of its accuracy (FR-134, FR-024)', async () => {
    const { courseId, lesson } = await seed();
    const { userId, session } = await learner(courseId);
    await completeEarlier(userId, [lesson.v0!]);
    const [unit] = await sql(`SELECT unit_id AS id FROM lessons WHERE id = $1`, [lesson.l]);
    const started = await app.inject({
      method: 'POST',
      url: `/api/v1/units/${unit!.id}/test-out`,
      ...session,
    });
    expect(started.statusCode).toBe(200);
    const body = started.json<{ id: number; exercises: SessionExercise[] }>();
    const listening = body.exercises.filter((e) => ['listen_choose', 'dictation'].includes(e.type));
    expect(listening.length).toBeGreaterThan(0);
    const done = await app.inject({
      method: 'POST',
      url: `/api/v1/test-out-sessions/${body.id}/complete`,
      ...session,
      payload: {
        responses: body.exercises.map((e) =>
          listening.includes(e) ? { skipped: true } : { attempts: [rightAnswer(e)] },
        ),
      },
    });
    expect(done.statusCode).toBe(200);
    expect(done.json()).toMatchObject({ accuracy: 100, passed: true });
  });

  it('rejects a skip marker for an exercise that is not a listening one (FR-134)', async () => {
    const { courseId, lesson } = await seed();
    const { session } = await learner(courseId);
    const body = (await start(lesson.v0!, session)).json<LessonSession>();
    const done = await complete(
      body.id,
      body.exercises.map(() => ({ skipped: true })),
      session,
    );
    expect(done.statusCode).toBe(400);
    expect(done.json()).toMatchObject({ error: { code: 'validation_failed' } });
  });

  it('gives words a listening entry on completion, and moves them on their other facets when a review skips it (FR-110, FR-134)', async () => {
    const { courseId, lesson, items } = await seed();
    const { userId, session } = await learner(courseId);
    const body = (await start(lesson.v0!, session)).json<LessonSession>();
    expect(
      (
        await complete(
          body.id,
          body.exercises.map((e) => ({ attempts: [rightAnswer(e)] })),
          session,
        )
      ).statusCode,
    ).toBe(200);
    expect(
      await sql(`SELECT facet FROM item_progress WHERE item_id = $1 ORDER BY facet`, [items['犬']]),
    ).toEqual([{ facet: 'listening' }, { facet: 'meaning' }, { facet: 'reading' }]);

    await sql(`UPDATE item_progress SET due_at = now() - interval '1 hour' WHERE item_id = $1`, [
      items['犬'],
    ]);
    const review = (
      await app.inject({ method: 'POST', url: '/api/v1/reviews/sessions', ...session })
    ).json<ReviewSession>();
    // Listening first, so the item's other answers settle it.
    expect(review.exercises.map((e) => e.facet)).toEqual(['listening', 'meaning', 'reading']);
    const answer = (payload: object) =>
      app.inject({
        method: 'POST',
        url: `/api/v1/review-sessions/${review.id}/answers`,
        ...session,
        payload,
      });
    expect((await answer({ index: 1, skipped: true })).statusCode).toBe(400);
    expect((await answer({ index: 0, skipped: true })).statusCode).toBe(200);
    expect((await answer({ index: 0, skipped: true })).statusCode).toBe(409);
    for (const index of [1, 2]) {
      const e = review.exercises[index]!;
      expect((await answer({ index, response: { attempts: [rightAnswer(e)] } })).statusCode).toBe(
        200,
      );
    }
    expect(
      await sql(`SELECT facet, stage FROM item_progress WHERE item_id = $1 ORDER BY facet`, [
        items['犬'],
      ]),
    ).toEqual([
      { facet: 'listening', stage: 2 },
      { facet: 'meaning', stage: 2 },
      { facet: 'reading', stage: 2 },
    ]);
    // No log row for the skip; the session is over.
    expect(
      await sql(`SELECT facet FROM review_log WHERE user_id = $1 ORDER BY id`, [userId]),
    ).toEqual([{ facet: 'meaning' }, { facet: 'reading' }]);
    expect(await sql(`SELECT 1 FROM review_sessions WHERE user_id = $1`, [userId])).toEqual([]);
  });
});
