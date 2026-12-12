import type { FastifyInstance } from 'fastify';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';

// Issue #409: FR-169, FR-094, FR-245, FR-134: a drill-XP session with every exercise skipped
// earns no XP and no streak day; one answered exercise earns the normal 5 XP. Only listening
// exercises can be skipped, so the sessions hold listen_choose exercises (written straight into
// lesson_sessions, as the start endpoints of these kinds do not build them).

const PASSWORD = 'correct horse battery';
const EXERCISES = 10;
const START_XP = 40;

const listenChoose = (n: number) => ({
  type: 'listen_choose',
  payload: {
    prompt: `p${n}`,
    options: [{ text: 'a' }, { text: 'b' }, { text: 'c' }, { text: 'd' }],
    correct: 0,
    audio: { text: 'みず', reading: 'みず' },
  },
});

describeWithDb('all-skipped drill-XP completions', () => {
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

  async function seed() {
    const [course] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('ja-en', 'ja', 'en', 'ja', 'Japanese', 'published') RETURNING id`,
    );
    const courseId = course!.id;
    const [item] = await sql(
      `INSERT INTO items (course_id, key, type, level_code, data)
       VALUES ($1, 'w1', 'word', 'N5', '{"written": "水", "reading": "みず", "meanings": ["water"]}')
       RETURNING id`,
      [courseId],
    );
    const [topic] = await sql(
      `INSERT INTO topics (course_id, key, position, title, icon)
       VALUES ($1, 't', 0, 'Topic', 'x') RETURNING id`,
      [courseId],
    );
    const user = await seedUser(pool(), {
      username: 'aiko',
      passwordHash: await hashPassword(PASSWORD),
    });
    await sql(`INSERT INTO enrollments (user_id, course_id, total_xp) VALUES ($1, $2, $3)`, [
      user.id,
      courseId,
      START_XP,
    ]);
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: 'aiko', password: PASSWORD },
    });
    const session = {
      cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
      headers: { origin: 'http://localhost:3000' },
    };
    return { courseId, itemId: item!.id, topicId: topic!.id, userId: user.id, session };
  }
  type Seed = Awaited<ReturnType<typeof seed>>;

  const exercises = () => Array.from({ length: EXERCISES }, (_, n) => listenChoose(n));
  const itemSet = (s: Seed) => ({
    teachingCards: [],
    exercises: exercises(),
    itemIds: Array.from({ length: EXERCISES }, () => s.itemId),
    beyond: null,
    sectionLevel: 'N5',
  });

  /** Each kind whose completion awards drill XP: the lesson_sessions columns of its stored session. */
  const kinds: [string, (s: Seed) => { column: string; value: unknown; state: object }][] = [
    [
      'drill',
      (s) => ({
        column: 'item_id',
        value: s.itemId,
        state: { teachingCards: [], exercises: exercises(), drill: true, beyond: null },
      }),
    ],
    [
      'topic',
      (s) => ({ column: 'topic_id', value: s.topicId, state: { ...itemSet(s), topic: true } }),
    ],
    [
      'component',
      (s) => ({
        column: 'practice_mode',
        value: 'component:亻',
        state: { ...itemSet(s), component: '亻' },
      }),
    ],
    [
      'character',
      (s) => ({
        column: 'practice_mode',
        value: 'characters:hiragana',
        state: { ...itemSet(s), script: 'hiragana' },
      }),
    ],
    [
      'listening',
      (s) => ({
        column: 'practice_mode',
        value: 'listening:N5',
        state: { ...itemSet(s), listening: true, levels: ['N5'] },
      }),
    ],
  ];

  async function run(kind: number, answered: number) {
    const s = await seed();
    const { column, value, state } = kinds[kind]![1](s);
    // Practice-mode sessions (component, character, listening) carry the course.
    const course = column === 'practice_mode' ? s.courseId : null;
    const [row] = await sql(
      `INSERT INTO lesson_sessions (user_id, ${column}, course_id, state, expires_at)
       VALUES ($1, $2, $3, $4, now() + interval '24 hours') RETURNING id`,
      [s.userId, value, course, state],
    );
    const done = await app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${row!.id}/complete`,
      ...s.session,
      payload: {
        responses: Array.from({ length: EXERCISES }, (_, i) =>
          i < answered ? { attempts: [0] } : { skipped: true },
        ),
      },
    });
    return { done, userId: s.userId };
  }

  describe.each(kinds.map(([name], i) => [name, i] as const))('%s session', (_name, kind) => {
    it('gives 0 XP, no xp_events row and no streak day when every exercise is skipped', async () => {
      const { done, userId } = await run(kind, 0);
      expect(done.statusCode).toBe(200);
      expect(done.json()).toMatchObject({ xpEarned: 0, totalXp: START_XP, level: 1 });
      expect(await sql(`SELECT 1 FROM xp_events`)).toEqual([]);
      expect(
        await sql(`SELECT 1 FROM user_stats WHERE user_id = $1 AND current_streak > 0`, [userId]),
      ).toEqual([]);
    });

    it('gives the normal 5 drill XP with one answered exercise', async () => {
      const { done } = await run(kind, 1);
      expect(done.statusCode).toBe(200);
      expect(done.json()).toMatchObject({ xpEarned: 5, totalXp: START_XP + 5 });
      expect(await sql(`SELECT reason, amount FROM xp_events`)).toEqual([
        { reason: 'drill', amount: 5 },
      ]);
    });
  });
});
