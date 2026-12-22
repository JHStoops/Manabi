import type { FastifyInstance } from 'fastify';
import type { CompletionResponse } from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';

// FR-262 (#477): every kind of lesson session keeps its answers (test-outs: testOut.test.ts).
// The sessions are written straight into lesson_sessions; drill.test.ts resumes a started one.

const PASSWORD = 'correct horse battery';
const right: CompletionResponse = { attempts: [0] };
const wrong: CompletionResponse = { attempts: [1, 2] };

const exercises = Array.from({ length: 10 }, (_, n) => ({
  type: 'choice',
  payload: { prompt: `p${n}`, options: ['a', 'b', 'c', 'd'].map((text) => ({ text })), correct: 0 },
}));

describeWithDb('answers of a session in progress', () => {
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

  async function learner(username: string, courseId: number) {
    const user = await seedUser(pool(), { username, passwordHash: await hashPassword(PASSWORD) });
    await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [user.id, courseId]);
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

  async function seed() {
    const id = async (text: string, params: unknown[]) => (await sql(text, params))[0]!.id;
    const course = await id(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('ja-en', 'ja', 'en', 'ja', 'Japanese', 'published') RETURNING id`,
      [],
    );
    const section = await id(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 's', 0, 'N5', 'N5') RETURNING id`,
      [course],
    );
    const unit = await id(
      `INSERT INTO units (section_id, key, position, title, status)
       VALUES ($1, 'u', 0, 'Greetings', 'published') RETURNING id`,
      [section],
    );
    const lesson = await id(
      `INSERT INTO lessons (unit_id, key, position, type, title, status)
       VALUES ($1, 'l', 0, 'vocabulary', 'Lesson', 'published') RETURNING id`,
      [unit],
    );
    const item = await id(
      `INSERT INTO items (course_id, key, type, level_code, data)
       VALUES ($1, 'w1', 'word', 'N5', '{"written": "水", "reading": "みず", "meanings": ["water"]}')
       RETURNING id`,
      [course],
    );
    const topic = await id(
      `INSERT INTO topics (course_id, key, position, title, icon)
       VALUES ($1, 't', 0, 'Topic', 'x') RETURNING id`,
      [course],
    );
    const story = await id(
      `INSERT INTO stories (course_id, key, title, recommended_unit_id, source, licence)
       VALUES ($1, 'st', 'Story', $2, 'Manabi', 'CC0') RETURNING id`,
      [course, unit],
    );
    const aiko = await learner('aiko', course);
    const list = await id(
      `INSERT INTO study_lists (user_id, course_id, name) VALUES ($1, $2, 'List') RETURNING id`,
      [aiko.userId, course],
    );
    return { course, section, unit, lesson, item, topic, story, list, aiko };
  }
  type Seed = Awaited<ReturnType<typeof seed>>;

  /** An open session with these owner columns. */
  async function open(userId: number, owner: Record<string, unknown>, state: object = {}) {
    const columns = Object.keys(owner);
    const [row] = await sql(
      `INSERT INTO lesson_sessions (user_id, state, expires_at, ${columns.join(', ')})
       VALUES ($1, $2, now() + interval '1 hour', ${columns.map((_, i) => `$${i + 3}`).join(', ')})
       RETURNING id`,
      [userId, { exercises, ...state }, ...Object.values(owner)],
    );
    return row!.id;
  }

  const save = (id: number, index: number, payload: object, session: object) =>
    app.inject({
      method: 'PUT',
      url: `/api/v1/lesson-sessions/${id}/answers/${index}`,
      ...session,
      payload,
    });

  const mode = (practice_mode: string) => (s: Seed) => ({ course_id: s.course, practice_mode });
  const kinds: [string, (s: Seed) => Record<string, unknown>, object][] = [
    ['lesson', (s) => ({ lesson_id: s.lesson }), {}],
    ['unit challenge', (s) => ({ unit_id: s.unit }), { challenge: true }],
    ['drill', (s) => ({ item_id: s.item }), {}],
    ['topic', (s) => ({ topic_id: s.topic }), {}],
    ['story', (s) => ({ story_id: s.story }), {}],
    ['study list', (s) => ({ study_list_id: s.list }), {}],
    ['practice mode', mode('numbers'), {}],
    ['component', mode('component:亻'), {}],
    ['listening', mode('listening:N5'), {}],
    ['character', mode('characters:hiragana'), {}],
  ];

  it.each(kinds)('keeps the answers of a %s session for 24 hours', async (_name, owner, state) => {
    const s = await seed();
    const { session, userId } = s.aiko;
    const id = await open(userId, owner(s), state);

    expect((await save(id, 0, wrong, session)).statusCode).toBe(204);
    expect((await save(id, 1, right, session)).statusCode).toBe(204);
    // The first answer counts.
    expect((await save(id, 0, right, session)).statusCode).toBe(204);
    expect(
      await sql(
        `SELECT state->'answers' AS answers, expires_at > now() + interval '23 hours' AS kept
           FROM lesson_sessions WHERE id = $1`,
        [id],
      ),
    ).toEqual([{ answers: { 0: wrong, 1: right }, kept: true }]);
  });

  it('grades a kept answer rather than the one sent on completion (FR-053)', async () => {
    const s = await seed();
    const { session, userId } = s.aiko;
    const id = await open(
      userId,
      { item_id: s.item },
      { drill: true, teachingCards: [], beyond: null },
    );
    await save(id, 0, { attempts: [1] }, session);
    const done = await app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${id}/complete`,
      ...session,
      payload: { responses: exercises.map(() => right) },
    });
    expect(done.statusCode).toBe(200);
    expect(done.json()).toMatchObject({ accuracy: 90 });
  });

  it('refuses answers it could not grade, and sessions that are not the learner’s (NFR-14)', async () => {
    const s = await seed();
    const { session, userId } = s.aiko;
    const ben = await learner('ben', s.course);
    const id = await open(userId, { lesson_id: s.lesson });

    expect((await save(id, 0, { attempts: ['no index'] }, session)).statusCode).toBe(400);
    expect((await save(id, 0, { skipped: true }, session)).statusCode).toBe(400);
    expect((await save(id, 10, right, session)).statusCode).toBe(404);
    expect((await save(id, 0, right, ben.session)).statusCode).toBe(404);
    // A test-out has its own route, with its own hour (FR-260).
    const testOut = await open(userId, { unit_id: s.unit });
    expect((await save(testOut, 0, right, session)).statusCode).toBe(404);
    expect(await sql(`SELECT 1 FROM lesson_sessions WHERE state ? 'answers'`)).toEqual([]);

    // An expired session that is still being played goes on, as completing it does (FR-050).
    await sql(`UPDATE lesson_sessions
                  SET created_at = now() - interval '1 hour', expires_at = now() - interval '1 minute'`);
    expect((await save(id, 0, right, session)).statusCode).toBe(204);
  });
});
