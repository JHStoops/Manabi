import type { FastifyInstance } from 'fastify';
import { RECOGNITION_EXERCISE_TYPES, payloadItemIds } from '@manabi/core';
import type { LessonCompletion, LessonSession, SessionExercise } from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';

// API tests for lessons played in rounds (issue #457): FR-257, FR-021, FR-051, FR-055, FR-110.

const PASSWORD = 'correct horse battery';

const word = (written: string, reading: string, meaning: string) => ({
  written,
  reading,
  senses: [{ partsOfSpeech: ['n'], meanings: [meaning] }],
});
const EARLIER = [
  word('犬', 'いぬ', 'dog'),
  word('猫', 'ねこ', 'cat'),
  word('水', 'みず', 'water'),
  word('山', 'やま', 'mountain'),
  word('川', 'かわ', 'river'),
  word('火', 'ひ', 'fire'),
];
const NEW = [
  word('本', 'ほん', 'book'),
  word('車', 'くるま', 'car'),
  word('木', 'き', 'tree'),
  word('花', 'はな', 'flower'),
  word('雨', 'あめ', 'rain'),
];

/** The answer each exercise type grades as correct. */
function rightAnswer(e: SessionExercise): unknown {
  const p = e.payload as Record<string, unknown>;
  if (e.type === 'choice') return p.correct;
  if (e.type === 'match_pairs') return (p.pairs as unknown[]).map((_, i) => i);
  return (p.accept as { text: string }[])[0]!.text;
}

const recognition = (e: SessionExercise) => RECOGNITION_EXERCISE_TYPES.includes(e.type);

describeWithDb('lesson rounds API (FR-257)', () => {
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

  /** One unit: `v0` (one round) teaches the earlier words, `v` (`rounds`) the new ones, `g` last. */
  async function seed(rounds = 3) {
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
         SELECT id, 'u', 0, 'u', 'published' FROM s RETURNING id
       )
       INSERT INTO lessons (unit_id, key, position, type, title, status, rounds)
       SELECT u.id, l.key, l.position, l.type, l.key, 'published', l.rounds
         FROM u, (VALUES ('v0', 0, 'vocabulary', 1), ('v', 1, 'vocabulary', $2::int),
                         ('g', 2, 'grammar', $2::int)) AS l (key, position, type, rounds)
       RETURNING id, key`,
      [courseId, rounds],
    );
    const lesson = Object.fromEntries(lessons.map((l) => [l.key, l.id])) as Record<
      'v0' | 'v' | 'g',
      number
    >;
    const teach = async (lessonId: number, type: string, data: object, at: number, key: string) => {
      const [row] = await sql(
        `INSERT INTO items (course_id, key, type, level_code, data)
         VALUES ($1, $2, $3, 'N5', $4) RETURNING id`,
        [courseId, key, type, data],
      );
      await sql(`INSERT INTO lesson_items (lesson_id, item_id, position) VALUES ($1, $2, $3)`, [
        lessonId,
        row!.id,
        at,
      ]);
      return row!.id;
    };
    const earlier: number[] = [];
    const fresh: number[] = [];
    for (const [i, w] of EARLIER.entries())
      earlier.push(await teach(lesson.v0, 'word', w, i, `ja:word:${w.written}:${w.reading}`));
    for (const [i, w] of NEW.entries())
      fresh.push(await teach(lesson.v, 'word', w, i, `ja:word:${w.written}:${w.reading}`));
    const point = { pattern: 'です', meaning: 'to be', formation: [] };
    await teach(lesson.g, 'grammar', point, 0, 'ja:grammar:desu');
    return { courseId, lesson, earlier, fresh };
  }

  async function author(lessonId: number, rows: [type: string, payload: object][]) {
    for (const [position, [type, payload]] of rows.entries()) {
      await sql(
        `INSERT INTO exercises (lesson_id, key, position, type, payload, origin)
         VALUES ($1, $2, $3, $4, $5, 'authored')`,
        [lessonId, `e${position}`, position, type, payload],
      );
    }
  }
  const choice = (prompt: string) => ({
    prompt,
    options: ['a', 'b', 'c', 'd'].map((text) => ({ text })),
    correct: 0,
  });
  const fillBlank = (prompt: string) => ({
    prompt,
    before: '見',
    after: 'ください',
    accept: [{ text: 'て', tiles: [] }],
  });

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

  const startRaw = (lessonId: number, session: object) =>
    app.inject({ method: 'POST', url: `/api/v1/lessons/${lessonId}/sessions`, ...session });

  async function start(lessonId: number, session: object) {
    const response = await startRaw(lessonId, session);
    expect(response.statusCode).toBe(200);
    return response.json<LessonSession>();
  }

  async function complete(played: LessonSession, session: { headers: object; cookies: object }) {
    const response = await app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${played.id}/complete`,
      cookies: session.cookies as Record<string, string>,
      headers: { ...session.headers, 'idempotency-key': `s${played.id}` },
      payload: { responses: played.exercises.map((e) => ({ attempts: [rightAnswer(e)] })) },
    });
    expect(response.statusCode).toBe(200);
    return response.json<LessonCompletion>();
  }

  const placeOf = (body: LessonCompletion, id: number) =>
    body.path.sections[0]!.units[0]!.lessons.find((l) => l.id === id)!;

  it('completes the lesson, and opens the next one, only after its last round', async () => {
    const { courseId, lesson, fresh } = await seed();
    const { userId, session } = await learner(courseId);
    await complete(await start(lesson.v0, session), session);

    const xpReasons = () =>
      sql<{ reason: string; base_amount: number }>(
        `SELECT reason, base_amount FROM xp_events WHERE ref_id = $1 ORDER BY id`,
        [lesson.v],
      );
    for (const round of [1, 2]) {
      const played = await start(lesson.v, session);
      expect(played).toMatchObject({ round, rounds: 3 });
      const done = await complete(played, session);
      expect(done).toMatchObject({ roundsDone: round, rounds: 3 });
      expect(placeOf(done, lesson.v)).toMatchObject({ state: 'available', roundsDone: round });
      expect(placeOf(done, lesson.g).state).toBe('locked');
      expect((await startRaw(lesson.g, session)).statusCode).toBe(403);
      // A repeat with the same key counts no second round (FR-052).
      expect(await complete(played, session)).toEqual(done);
      expect(
        await sql(`SELECT rounds_done FROM lesson_rounds WHERE user_id = $1`, [userId]),
      ).toEqual([{ rounds_done: round }]);
      // Not completed yet, but its items are in reviews from the first round (FR-110).
      expect(await sql(`SELECT 1 FROM lesson_progress WHERE lesson_id = $1`, [lesson.v])).toEqual(
        [],
      );
      expect(
        await sql(`SELECT DISTINCT item_id AS id FROM item_progress WHERE item_id = ANY ($1)`, [
          fresh,
        ]),
      ).toHaveLength(fresh.length);
      expect(await xpReasons()).toEqual(
        Array.from({ length: round }, () => ({ reason: 'lesson_round', base_amount: 10 })),
      );
    }

    const last = await complete(await start(lesson.v, session), session);
    expect(last).toMatchObject({ roundsDone: 3, rounds: 3, accuracy: 100 });
    expect(placeOf(last, lesson.v)).toMatchObject({ state: 'completed', roundsDone: 3 });
    expect(placeOf(last, lesson.g)).toMatchObject({ state: 'available', rounds: 3, roundsDone: 0 });
    expect(await sql(`SELECT 1 FROM lesson_rounds`)).toEqual([]);
    expect((await xpReasons()).slice(2).map((x) => x.reason)).toEqual([
      'lesson_new',
      'lesson_accuracy_bonus',
    ]);

    // FR-055: a replay is one session, with the lesson's cards, for replay XP.
    const replay = await start(lesson.v, session);
    expect(replay).not.toHaveProperty('rounds');
    expect(replay.teachingCards.filter((c) => !c.refresher)).toHaveLength(NEW.length);
    expect(await complete(replay, session)).toMatchObject({ roundsDone: 3, rounds: 3 });
    expect((await xpReasons()).at(-1)!.reason).toBe('lesson_replay');
    expect(
      await sql(`SELECT times_completed FROM lesson_progress WHERE lesson_id = $1`, [lesson.v]),
    ).toEqual([{ times_completed: 2 }]);
  });

  it('introduces with recognition, then mixes in earlier items, then asks for production', async () => {
    const { courseId, lesson, earlier, fresh } = await seed(4);
    const { session } = await learner(courseId);
    await complete(await start(lesson.v0, session), session);
    const usesNew = (e: SessionExercise) =>
      payloadItemIds(e.payload).some((id) => fresh.includes(id));

    const rounds: LessonSession[] = [];
    for (let i = 0; i < 4; i++) {
      rounds.push(await start(lesson.v, session));
      await complete(rounds[i]!, session);
    }
    for (const r of rounds) {
      expect(r.exercises.length).toBeGreaterThanOrEqual(10);
      expect(r.exercises.length).toBeLessThanOrEqual(15);
      // FR-048: taught items only.
      for (const id of r.exercises.flatMap((e) => payloadItemIds(e.payload)))
        expect([...earlier, ...fresh]).toContain(id);
    }
    const newCards = rounds.map((r) => r.teachingCards.filter((c) => !c.refresher).length);
    expect(newCards).toEqual([NEW.length, 0, 0, 0]);
    expect(rounds[0]!.exercises.every(recognition)).toBe(true);
    expect(rounds[3]!.exercises.some(recognition)).toBe(false);
    expect(rounds[1]!.exercises.some(recognition)).toBe(true);
    expect(rounds[1]!.exercises.every(recognition)).toBe(false);
    // Typed answers name no distractors, so the last round's earlier items can be counted.
    expect(rounds[3]!.exercises.filter((e) => !usesNew(e)).length).toBeGreaterThanOrEqual(4);
  });

  it('deals the authored exercises over the rounds, so no two hold the same set', async () => {
    const { courseId, lesson } = await seed();
    const { userId, session } = await learner(courseId);
    await sql(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed_at, best_accuracy)
       VALUES ($1, $2, now(), 90), ($1, $3, now(), 90)`,
      [userId, lesson.v0, lesson.v],
    );
    await author(lesson.g, [
      ...Array.from({ length: 5 }, (_, i): [string, object] => ['choice', choice(`c${i}`)]),
      ...Array.from({ length: 5 }, (_, i): [string, object] => ['fill_blank', fillBlank(`f${i}`)]),
    ]);
    const sets: string[][] = [];
    for (let i = 0; i < 3; i++) {
      const round = await start(lesson.g, session);
      sets.push(
        round.exercises.map((e) => String(e.payload.prompt)).filter((p) => /^[cf]\d$/.test(p)),
      );
      expect(round.exercises.length).toBeGreaterThanOrEqual(10);
      await complete(round, session);
    }
    expect(new Set(sets[0])).toEqual(new Set(sets.flat()));
    // The last round has every production exercise and one of recognition.
    expect(sets[2]!.filter((p) => p.startsWith('f'))).toHaveLength(5);
    expect(sets[2]).toHaveLength(6);
    expect(new Set(sets.map((s) => [...s].sort().join())).size).toBe(3);
  });

  it('repeats none of its own exercises over the rounds when it has 23', async () => {
    const { courseId, lesson } = await seed();
    const { userId, session } = await learner(courseId);
    await sql(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed_at, best_accuracy)
       VALUES ($1, $2, now(), 90), ($1, $3, now(), 90)`,
      [userId, lesson.v0, lesson.v],
    );
    await author(lesson.g, [
      ...Array.from({ length: 10 }, (_, i): [string, object] => ['choice', choice(`c${i}`)]),
      ...Array.from({ length: 13 }, (_, i): [string, object] => ['fill_blank', fillBlank(`f${i}`)]),
    ]);
    const sets: string[][] = [];
    for (let i = 0; i < 3; i++) {
      const round = await start(lesson.g, session);
      sets.push(
        round.exercises.map((e) => String(e.payload.prompt)).filter((p) => /^[cf]\d+$/.test(p)),
      );
      await complete(round, session);
    }
    // 10 of its own first, then room for 3 and 4 earlier ones.
    expect(sets.map((s) => s.length)).toEqual([10, 7, 6]);
    expect(new Set(sets.flat()).size).toBe(23);
    expect(sets[0]!.every((p) => p.startsWith('c'))).toBe(true);
  });

  it('never ends the first round on teaching cards, also when no taught word uses the kanji', async () => {
    const { courseId, lesson } = await seed();
    const { userId, session } = await learner(courseId);
    const [k] = await sql(
      `INSERT INTO lessons (unit_id, key, position, type, title, status, rounds)
       SELECT unit_id, 'k', 3, 'kanji', 'k', 'published', 3 FROM lessons WHERE id = $1 RETURNING id`,
      [lesson.g],
    );
    const rows = [
      ['一', 'one', 'いち'],
      ['二', 'two', 'に'],
      ['三', 'three', 'さん'],
      ['十', 'ten', 'じゅう'],
      ['人', 'person', 'ひと'],
    ];
    for (const [i, [character, meaning, kun]] of rows.entries()) {
      await sql(
        `WITH i AS (
           INSERT INTO items (course_id, key, type, level_code, data)
           VALUES ($1, 'ja:kanji:' || $2, 'kanji', 'N5', $3) RETURNING id
         ) INSERT INTO lesson_items (lesson_id, item_id, position) SELECT $4, id, $5 FROM i`,
        [
          courseId,
          character,
          {
            character,
            meanings: [meaning],
            onReadings: [],
            kunReadings: [kun],
            strokeCount: 3,
            components: [],
          },
          k!.id,
          i,
        ],
      );
    }
    await sql(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed_at, best_accuracy)
       SELECT $1, id, now(), 90 FROM lessons WHERE id <> $2`,
      [userId, k!.id],
    );
    const first = await start(k!.id, session);
    const cards = first.teachingCards.filter((c) => c.facet === 'reading');
    expect(cards).toHaveLength(rows.length);
    expect(cards[0]!.before).toBeGreaterThan(0);
    for (const card of first.teachingCards)
      expect(card.before).toBeLessThan(first.exercises.length);
    expect(first.exercises.some((e) => e.type === 'draw_memory')).toBe(false);
  });

  it('counts rounds against the lesson as it is now, and keeps completed lessons completed', async () => {
    const { courseId, lesson } = await seed(5);
    const { session } = await learner(courseId);
    await complete(await start(lesson.v0, session), session);
    for (let i = 0; i < 4; i++) await complete(await start(lesson.v, session), session);

    // Fewer rounds than are done: one more play finishes the lesson.
    await sql(`UPDATE lessons SET rounds = 3 WHERE id = $1`, [lesson.v]);
    const played = await start(lesson.v, session);
    expect(played).toMatchObject({ round: 3, rounds: 3 });
    const done = await complete(played, session);
    expect(placeOf(done, lesson.v)).toMatchObject({ state: 'completed', roundsDone: 3 });

    // More rounds later re-lock nothing (FR-232).
    await sql(`UPDATE lessons SET rounds = 6 WHERE id = $1`, [lesson.v]);
    const path = await app.inject({ url: `/api/v1/courses/${courseId}/path`, ...session });
    expect(placeOf({ path: path.json() } as LessonCompletion, lesson.v)).toMatchObject({
      state: 'completed',
      rounds: 6,
      roundsDone: 6,
    });
    expect(placeOf({ path: path.json() } as LessonCompletion, lesson.g).state).toBe('available');
  });
});
