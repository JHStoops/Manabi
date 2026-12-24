import type { FastifyInstance } from 'fastify';
import type {
  ChoicePayload,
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

// API tests for the sayings practice mode (#604): FR-267, FR-246. Real plugins.

const PASSWORD = 'correct horse battery';

describeWithDb('sayings practice API', () => {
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

  /** An enrolled learner of a course with one unit per level, of which the first is open. */
  async function seed(plugin: string, levels: string[]) {
    const [course] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ($1 || '-en', $1, 'en', $1, 'Course', 'published') RETURNING id`,
      [plugin],
    );
    const courseId = course!.id;
    for (const [i, level] of levels.entries()) {
      const [section] = await sql(
        `INSERT INTO sections (course_id, key, position, title, level_code)
         VALUES ($1, $2::text, $3, $2::text, $2::text) RETURNING id`,
        [courseId, level, i],
      );
      const [unit] = await sql(
        `INSERT INTO units (section_id, key, position, title, status)
         VALUES ($1, $2::text, 0, $2::text, 'published') RETURNING id`,
        [section!.id, `u-${level}`],
      );
      await sql(
        `INSERT INTO lessons (unit_id, key, position, type, title, status)
         VALUES ($1, $2::text, 0, 'vocabulary', $2::text, 'published')`,
        [unit!.id, `l-${level}`],
      );
    }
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
      list: async () =>
        (await app.inject({ method: 'GET', url, ...auth })).json<PracticeModeList>().modes,
      start: (payload?: object) =>
        app.inject({ method: 'POST', url: `${url}/sayings/session`, payload, ...auth }),
      complete: (id: number, responses: object[]) =>
        app.inject({
          method: 'POST',
          url: `/api/v1/lesson-sessions/${id}/complete`,
          payload: { responses },
          ...auth,
        }),
    };
  }

  it('teaches the sayings also to a learner who is far enough, and grades on the server', async () => {
    const { list, start, complete } = await seed('ja', ['N4', 'N3']);
    expect((await list()).find((m) => m.id === 'sayings')).toMatchObject({
      beyond: null,
      options: [],
    });
    const session = (await start()).json<PracticeModeSession>();
    expect(session).toMatchObject({ beyond: null, modeId: 'sayings' });
    expect(session.teachingCards).toHaveLength(5);
    expect(session.teachingCards[0]!.termTiles!.length).toBeGreaterThan(1);
    expect(session.teachingCards[0]!.details!.map((d) => d.label)).toContain('Word for word');
    expect(session.exercises).toHaveLength(10);
    expect((await start()).json<PracticeModeSession>().id).toBe(session.id);
    const right = session.exercises.map(({ type, payload }) =>
      type === 'choice'
        ? (payload as unknown as ChoicePayload).correct
        : (payload as { acceptedOrders: number[][] }).acceptedOrders[0]!,
    );
    const res = await complete(
      session.id,
      right.map((answer) => ({ attempts: [answer] })),
    );
    expect(res.json<PracticeModeCompletion>()).toMatchObject({
      modeId: 'sayings',
      accuracy: 100,
      xpEarned: 5,
    });
    expect(await sql(`SELECT 1 FROM item_progress`)).toEqual([]);
    expect(await sql(`SELECT 1 FROM review_log`)).toEqual([]);
  });

  it('starts with the levels the learner has reached', async () => {
    const { start } = await seed('ja', ['N4', 'N3', 'N1']);
    const session = (await start()).json<PracticeModeSession>();
    // The list has more than 5 sayings at N4, the only open level.
    const { SAYINGS } = await import('@manabi/lang-ja/src/sayingList');
    const levels = session.teachingCards.map((c) => SAYINGS.find((s) => s.text === c.term)!.level);
    expect(new Set(levels)).toEqual(new Set(['N4']));
  });

  // FR-268: the countries of the Spanish list.
  it('offers the countries unmarked, and teaches only the picked one', async () => {
    const { list, start } = await seed('es', ['A1', 'A2']);
    const { options } = (await list()).find((m) => m.id === 'sayings')!;
    expect(options.every((o) => o.learned)).toBe(true);
    expect(options.filter((o) => o.ticked).map((o) => o.id)).toEqual(['wide']);
    expect((await start()).statusCode).toBe(400);
    expect((await start({ options: ['XX'] })).statusCode).toBe(400);
    const session = (await start({ options: ['CU'] })).json<PracticeModeSession>();
    expect(session.options).toEqual(['CU']);
    const { SAYINGS } = await import('@manabi/lang-es/src/sayings');
    for (const { term, details } of session.teachingCards) {
      expect(SAYINGS.find((s) => s.text === term)!.groups).toContain('CU');
      expect(details).toContainEqual({
        label: 'Where',
        text: expect.stringMatching(/Cuba|Latin America/),
      });
    }
    // Another country is another session.
    const other = (await start({ options: ['ES'] })).json<PracticeModeSession>();
    expect(other.id).not.toBe(session.id);
  });
});
