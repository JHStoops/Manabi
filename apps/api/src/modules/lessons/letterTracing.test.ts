import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type { LessonSession, SessionExercise } from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { sessionOf } from '../../test/session';
import { hashPassword } from '../auth/passwords';
import { readPack } from '../content/packFiles';

// API tests for tracing the Russian print letters in lessons (issue #645): FR-273, FR-091.

const PASSWORD = 'correct horse battery';
const ROOT = join(__dirname, '../../../../..');

/** The answer each exercise type grades as correct. */
function rightAnswer(e: SessionExercise): unknown {
  const p = e.payload as Record<string, unknown>;
  if (e.type === 'stroke_trace') return { mistakes: 0 };
  if (e.type === 'choice') return p.correct;
  return (p.accept as { text: string }[])[0]!.text;
}

describeWithDb('Russian letter tracing in lessons', () => {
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

  const sql = <R extends object = { id: number }>(text: string, params: unknown[] = []) =>
    query<R>(pool(), text, params);

  it.each(['ru-en:a1:new-shapes:letters-new', 'ru-en:a1:last-letters:signs'])(
    'plays every authored trace of %s across its rounds, after its choices',
    async (lessonKey) => {
      const { units } = await readPack(join(ROOT, 'content/ru-en'));
      const lesson = units.flatMap((u) => u.lessons).find((l) => l.key === lessonKey)!;
      const traces = lesson.exercises.filter((e) => e.type === 'stroke_trace');
      expect(traces.length).toBeGreaterThan(0);

      const [course] = await sql(
        `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('ru-en', 'ru', 'en', 'ru', 'Russian', 'published') RETURNING id`,
      );
      const [row] = await sql(
        `WITH s AS (
         INSERT INTO sections (course_id, key, position, title, level_code)
         VALUES ($1, 's', 0, 'A1', 'A1') RETURNING id
       ), u AS (
         INSERT INTO units (section_id, key, position, title, status)
         SELECT id, 'u', 0, 'u', 'published' FROM s RETURNING id
       )
       INSERT INTO lessons (unit_id, key, position, type, title, status, rounds)
       SELECT id, 'g', 0, 'grammar', 'Letters', 'published', $2 FROM u RETURNING id`,
        [course!.id, lesson.rounds],
      );
      const [point] = await sql(
        `INSERT INTO items (course_id, key, type, level_code, data)
       VALUES ($1, 'ru:grammar:letters-new', 'grammar', 'A1', $2) RETURNING id`,
        [course!.id, { pattern: 'letters', meaning: 'letters', formation: [] }],
      );
      await sql(`INSERT INTO lesson_items (lesson_id, item_id, position) VALUES ($1, $2, 0)`, [
        row!.id,
        point!.id,
      ]);
      // Only the types whose pack payload needs no import step (fill_blank and others gain fields then).
      const authored = lesson.exercises.filter((e) => ['choice', 'stroke_trace'].includes(e.type));
      for (const [position, e] of authored.entries()) {
        await sql(
          `INSERT INTO exercises (lesson_id, key, position, type, payload, origin)
         VALUES ($1, $2, $3, $4, $5, 'authored')`,
          [row!.id, e.key, position, e.type, e.payload],
        );
      }
      await seedUser(pool(), { username: 'aiko', passwordHash: await hashPassword(PASSWORD) });
      const session = await sessionOf(app, 'aiko', PASSWORD);
      await app.inject({ method: 'POST', url: `/api/v1/courses/${course!.id}/enroll`, ...session });

      const played: string[] = [];
      for (let round = 1; round <= lesson.rounds!; round++) {
        const response = await app.inject({
          method: 'POST',
          url: `/api/v1/lessons/${row!.id}/sessions`,
          ...session,
        });
        expect(response.statusCode).toBe(200);
        const started = response.json<LessonSession>();
        const types = started.exercises.map((e) => e.type);
        // FR-273: tracing comes after the recognition exercises.
        if (types.includes('stroke_trace'))
          expect(types.lastIndexOf('choice')).toBeLessThan(types.indexOf('stroke_trace'));
        played.push(
          ...started.exercises
            .filter((e) => e.type === 'stroke_trace')
            .map((e) => String(e.payload.itemKey)),
        );
        const done = await app.inject({
          method: 'POST',
          url: `/api/v1/lesson-sessions/${started.id}/complete`,
          cookies: session.cookies,
          headers: { ...session.headers, 'idempotency-key': `r${round}` },
          payload: { responses: started.exercises.map((e) => ({ attempts: [rightAnswer(e)] })) },
        });
        expect(done.statusCode).toBe(200);
      }
      expect(new Set(played)).toEqual(
        new Set(traces.map((e) => (e.payload as { itemKey: string }).itemKey)),
      );
    },
    30_000, // reads the whole ru-en pack, which takes over 5 s on CI runners
  );
});
