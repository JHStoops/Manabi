import type { FastifyInstance } from 'fastify';
import type {
  PickPartPayload,
  PracticeModeCompletion,
  PracticeModeList,
  PracticeModeSession,
} from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';

// API tests for word emphasis practice (#590): FR-266, FR-246. Real ru plugin.

const PASSWORD = 'correct horse battery';

describeWithDb('word emphasis practice API', () => {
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

  /** An enrolled learner of a course with `count` words of three vowels, none learned yet. */
  async function seed(count: number, plugin = 'ru') {
    const [course] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ($1 || '-en', $1, 'en', $1, 'Course', 'published') RETURNING id`,
      [plugin],
    );
    const courseId = course!.id;
    const words = await sql(
      `INSERT INTO items (course_id, key, type, level_code, data)
       SELECT $1, 'ru:word:молоко' || n, 'word', 'A1',
              $2::jsonb || jsonb_build_object('senses', jsonb_build_array(
                jsonb_build_object('meanings', jsonb_build_array('milk ' || n))))
         FROM generate_series(1, $3) n RETURNING id`,
      [courseId, { written: 'молоко', stressed: 'молоко́' }, count],
    );
    const user = await seedUser(pool(), {
      username: 'aiko',
      passwordHash: await hashPassword(PASSWORD),
    });
    await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [user.id, courseId]);
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: 'aiko', password: PASSWORD },
    });
    const auth = {
      cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
      headers: { origin: 'http://localhost:3000' },
    };
    const url = `/api/v1/courses/${courseId}/practice-modes`;
    return {
      learn: (some: number) =>
        sql(
          `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
           SELECT $1, unnest($2::int[]), 'meaning', 1, now()`,
          [user.id, words.slice(0, some).map((w) => w.id)],
        ),
      list: async () =>
        (await app.inject({ method: 'GET', url, ...auth })).json<PracticeModeList>().modes,
      start: () => app.inject({ method: 'POST', url: `${url}/emphasis/session`, ...auth }),
      complete: (id: number, responses: object[]) =>
        app.inject({
          method: 'POST',
          url: `/api/v1/lesson-sessions/${id}/complete`,
          payload: { responses },
          ...auth,
        }),
    };
  }

  const payloads = (s: PracticeModeSession) =>
    s.exercises.map((e) => e.payload as unknown as PickPartPayload);

  it('is a mode of the Russian course, without a picker, and of no other', async () => {
    const { list } = await seed(0);
    expect((await list()).find((m) => m.id === 'emphasis')).toMatchObject({
      title: 'Word emphasis',
      options: [],
    });
  });

  it('is not offered for another language', async () => {
    const { list, start } = await seed(0, 'es');
    expect((await list()).map((m) => m.id)).not.toContain('emphasis');
    expect((await start()).statusCode).toBe(404);
  });

  it('says to do a lesson first when no learned word suits, and keeps no session', async () => {
    const { learn, start } = await seed(3);
    expect((await start()).statusCode).toBe(409);
    // Learned, but one has a single vowel, one has ё, and one is archived.
    await learn(3);
    const [a, b, c] = await sql(`SELECT id FROM items ORDER BY id`);
    await sql(
      `UPDATE items SET data = data || '{"written": "дом", "stressed": "дом"}' WHERE id = $1`,
      [a!.id],
    );
    await sql(
      `UPDATE items SET data = data || '{"written": "ёлка", "stressed": "ёлка"}' WHERE id = $1`,
      [b!.id],
    );
    await sql(`UPDATE items SET archived_at = now() WHERE id = $1`, [c!.id]);
    const res = await start();
    expect(res.statusCode).toBe(409);
    expect(res.json().error.message).toContain('Do a lesson first');
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toEqual([]);
  });

  it('asks 15 different learned words, and resumes the same ones', async () => {
    const { learn, start } = await seed(30);
    await learn(20);
    const session = (await start()).json<PracticeModeSession>();
    const meanings = payloads(session).map((p) => p.meaning!);
    expect(new Set(meanings).size).toBe(15);
    // Only the first 20 are learned.
    expect(meanings.every((m) => Number(m.split(' ')[1]) <= 20)).toBe(true);
    expect(session.teachingCards).toEqual([]);
    expect((await start()).json<PracticeModeSession>()).toMatchObject({
      id: session.id,
      exercises: session.exercises,
    });
  });

  it('is shorter with fewer words, graded by the server, with XP and no progress', async () => {
    const { learn, start, complete } = await seed(5);
    await learn(4);
    const session = (await start()).json<PracticeModeSession>();
    expect(session.exercises).toHaveLength(4);
    const progress = await sql(`SELECT * FROM item_progress ORDER BY item_id`);
    const res = await complete(
      session.id,
      payloads(session).map((p, i) => ({ attempts: i === 0 ? [1, 3] : p.correct })),
    );
    expect(res.statusCode).toBe(200);
    expect(res.json<PracticeModeCompletion>()).toMatchObject({
      modeId: 'emphasis',
      accuracy: 75,
      xpEarned: 5,
    });
    expect(await sql(`SELECT * FROM item_progress ORDER BY item_id`)).toEqual(progress);
    expect(await sql(`SELECT 1 FROM review_log`)).toEqual([]);
  });
});
