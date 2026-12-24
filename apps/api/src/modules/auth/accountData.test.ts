import type { FastifyInstance } from 'fastify';
import { accountExportSchema } from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import {
  insertItemProgress,
  seedCourse,
  seedItems,
  seedLesson,
  seedUser,
} from '../../test/fixtures';
import { insertXpEvent } from '../courses/queries';
import { insertReviewLog } from '../reviews/queries';
import { SESSION_COOKIE } from './guard';
import { hashPassword } from './passwords';

// API tests for GET /me/export and DELETE /me (issue #74): FR-008, DR-07, DR-10, NFR-14.

const PASSWORD = 'correct horse battery';

describeWithDb('account data API', () => {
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

  const sql = <R extends object>(text: string, params: unknown[] = []) =>
    query<R>(pool(), text, params);

  async function signIn(username: string, role: 'learner' | 'admin' = 'learner') {
    const user = await seedUser(pool(), {
      username,
      role,
      passwordHash: await hashPassword(PASSWORD),
    });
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

  /** One row in every exported section (and in the other per-user tables) for `userId`. */
  async function seedActivity(
    userId: number,
    courseId: number,
    itemId: number,
    lessonId: number,
    storyId: number,
  ) {
    await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [userId, courseId]);
    await sql(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed_at, best_accuracy)
       VALUES ($1, $2, now(), 90)`,
      [userId, lessonId],
    );
    await sql(`INSERT INTO lesson_rounds (user_id, lesson_id, rounds_done) VALUES ($1, $2, 2)`, [
      userId,
      lessonId,
    ]);
    await insertItemProgress(pool(), {
      userId,
      itemId,
      facet: 'meaning',
      stage: 2,
      dueAt: new Date(),
    });
    await insertReviewLog(pool(), {
      userId,
      itemId,
      facet: 'meaning',
      exerciseType: 'meaning_choice',
      correct: true,
      stageBefore: 1,
      stageAfter: 2,
    });
    await insertXpEvent(pool(), {
      userId,
      courseId,
      baseAmount: 10,
      multiplier: 1.5,
      amount: 15,
      reason: 'lesson_new',
      refId: lessonId,
      earnedAt: new Date('2026-12-01T03:00:00Z'),
      localDate: '2026-12-01',
    });
    await sql(`INSERT INTO user_notes (user_id, item_id, body) VALUES ($1, $2, 'a mnemonic')`, [
      userId,
      itemId,
    ]);
    // FR-250: a study list with one item.
    const [list] = await sql<{ id: number }>(
      `INSERT INTO study_lists (user_id, course_id, name) VALUES ($1, $2, 'My list') RETURNING id`,
      [userId, courseId],
    );
    await sql(`INSERT INTO study_list_items (list_id, item_id) VALUES ($1, $2)`, [
      list!.id,
      itemId,
    ]);
    // FR-253: how far the learner has read a story.
    await sql(`INSERT INTO story_progress (user_id, story_id, position) VALUES ($1, $2, 2)`, [
      userId,
      storyId,
    ]);
  }

  async function seedContent() {
    const courseId = await seedCourse(pool());
    const [itemId] = await seedItems(pool(), courseId, 1);
    const { lessonId } = await seedLesson(pool(), courseId);
    const [story] = await sql<{ id: number }>(
      `INSERT INTO stories (course_id, key, title, recommended_unit_id, source, licence)
       SELECT $1, 'ja-en:story:water', 'Water', unit_id, 'Manabi', 'CC0' FROM lessons WHERE id = $2
       RETURNING id`,
      [courseId, lessonId],
    );
    return { courseId, itemId: itemId!, lessonId, storyId: story!.id };
  }

  const deleteMe = (session: object, password: string) =>
    app.inject({ method: 'DELETE', url: '/api/v1/me', payload: { password }, ...session });

  it('exports every DR-10 section in the documented format, and only the caller’s data', async () => {
    const { courseId, itemId, lessonId, storyId } = await seedContent();
    const ann = await signIn('ann');
    const bob = await signIn('bob');
    await seedActivity(ann.userId, courseId, itemId, lessonId, storyId);

    const response = await app.inject({ method: 'GET', url: '/api/v1/me/export', ...ann.session });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-disposition']).toBe(
      'attachment; filename="manabi-export.json"',
    );
    const data = accountExportSchema.parse(response.json());
    expect(data.profile).toMatchObject({ username: 'ann', email: 'ann@example.com' });
    expect(data.settings.dailyGoal).toEqual(expect.any(Number));
    expect(data.courses).toEqual([expect.objectContaining({ course: 'ja-en', totalXp: 0 })]);
    expect(data.lessonProgress).toEqual([
      expect.objectContaining({ lesson: 'ja-en:n5:u1:l1', bestAccuracy: 90, timesCompleted: 1 }),
    ]);
    expect(data.itemStages).toEqual([
      expect.objectContaining({ item: 'ja:word:1', facet: 'meaning', stage: 2 }),
    ]);
    expect(data.xpHistory).toEqual([
      expect.objectContaining({
        course: 'ja-en',
        amount: 15,
        multiplier: 1.5,
        localDate: '2026-12-01',
      }),
    ]);
    expect(data.notes).toEqual([
      expect.objectContaining({ item: 'ja:word:1', body: 'a mnemonic' }),
    ]);
    expect(data.version).toBe(4);
    // FR-257: the rounds done of a lesson.
    expect(data.lessonRounds).toEqual([
      { lesson: data.lessonProgress[0]!.lesson, roundsDone: 2, updatedAt: expect.any(String) },
    ]);
    expect(data.studyLists).toEqual([
      { course: 'ja-en', name: 'My list', createdAt: expect.any(String), items: ['ja:word:1'] },
    ]);
    expect(data.storyProgress).toEqual([
      { story: 'ja-en:story:water', position: 2, updatedAt: expect.any(String) },
    ]);

    // NFR-14: Bob's export holds none of Ann's rows.
    const other = accountExportSchema.parse(
      (await app.inject({ method: 'GET', url: '/api/v1/me/export', ...bob.session })).json(),
    );
    expect(other.profile.username).toBe('bob');
    for (const section of [
      'courses',
      'lessonProgress',
      'lessonRounds',
      'itemStages',
      'xpHistory',
      'notes',
      'studyLists',
      'storyProgress',
    ] as const) {
      expect(other[section]).toEqual([]);
    }
  });

  it('deletes the account so that only its anonymized answer reports remain (DR-07)', async () => {
    const { courseId, itemId, lessonId, storyId } = await seedContent();
    const ann = await signIn('ann');
    const bob = await signIn('bob');
    await seedActivity(ann.userId, courseId, itemId, lessonId, storyId);
    await seedActivity(bob.userId, courseId, itemId, lessonId, storyId);
    await sql(`INSERT INTO follows (follower_id, followee_id) VALUES ($1, $2), ($2, $1)`, [
      ann.userId,
      bob.userId,
    ]);
    await sql(
      `INSERT INTO nudges (from_user_id, to_user_id, kind, local_date)
       VALUES ($1, $2, 'nice_work', current_date), ($2, $1, 'keep_going', current_date)`,
      [ann.userId, bob.userId],
    );
    const [exercise] = await sql<{ id: number }>(
      `INSERT INTO exercises (item_id, type, payload, origin)
       VALUES ($1, 'meaning_choice', '{}', 'generated') RETURNING id`,
      [itemId],
    );
    await sql(
      `INSERT INTO invites (token_hash, email, expires_at, used_by, used_at)
       VALUES (repeat('a', 64), 'ann@example.com', now() + interval '7 days', $1, now())`,
      [ann.userId],
    );
    const [report] = await sql<{ id: number }>(
      `INSERT INTO answer_reports (user_id, exercise_id, exercise_type, exercise_payload, given_answer)
       VALUES ($1, $2, 'meaning_choice', '{}', 'aqua') RETURNING id`,
      [ann.userId, exercise!.id],
    );

    const wrong = await deleteMe(ann.session, 'not my password');
    expect(wrong.statusCode).toBe(400);
    expect(await sql(`SELECT 1 FROM users WHERE id = $1`, [ann.userId])).toHaveLength(1);

    const deleted = await deleteMe(ann.session, PASSWORD);
    expect(deleted.statusCode).toBe(204);
    expect(String(deleted.headers['set-cookie'])).toMatch(new RegExp(`${SESSION_COOKIE}=;`));
    expect(
      (await app.inject({ method: 'GET', url: '/api/v1/me', ...ann.session })).statusCode,
    ).toBe(401);

    // Every column that references users, found from the catalog rather than listed by hand.
    const columns = await sql<{ table_name: string; column_name: string }>(
      `SELECT kcu.table_name, kcu.column_name
         FROM information_schema.referential_constraints rc
         JOIN information_schema.key_column_usage kcu ON kcu.constraint_name = rc.constraint_name
         JOIN information_schema.constraint_column_usage ccu
           ON ccu.constraint_name = rc.unique_constraint_name
        WHERE ccu.table_name = 'users'`,
    );
    expect(columns.length).toBeGreaterThan(10);
    for (const { table_name, column_name } of columns) {
      // Names come from the catalog, not from input.
      const rows = await sql(`SELECT 1 FROM ${table_name} WHERE ${column_name} = $1`, [ann.userId]);
      expect({ table_name, column_name, n: rows.length }).toEqual({
        table_name,
        column_name,
        n: 0,
      });
    }
    expect(await sql(`SELECT user_id FROM answer_reports WHERE id = $1`, [report!.id])).toEqual([
      { user_id: null },
    ]);
    // FR-008: no personal data stays behind, including the address the invite went to.
    expect(await sql(`SELECT email FROM invites`)).toEqual([{ email: null }]);
    // Bob keeps his own data.
    expect(await sql(`SELECT 1 FROM xp_events WHERE user_id = $1`, [bob.userId])).toHaveLength(1);
    expect(await sql(`SELECT 1 FROM user_notes WHERE user_id = $1`, [bob.userId])).toHaveLength(1);
    // FR-250: Ann's lists and their items are gone; Bob's stay.
    expect(await sql(`SELECT user_id FROM study_lists`)).toEqual([{ user_id: bob.userId }]);
    expect(await sql(`SELECT 1 FROM study_list_items`)).toHaveLength(1);
    // FR-253: Ann's reading positions are gone, Bob's stay, and the story itself is content.
    expect(await sql(`SELECT user_id FROM story_progress`)).toEqual([{ user_id: bob.userId }]);
    expect(await sql(`SELECT 1 FROM stories`)).toHaveLength(1);
  });

  it('refuses to delete the only enabled admin, and allows it once another exists', async () => {
    const root = await signIn('root', 'admin');
    const old = await seedUser(pool(), { username: 'old', role: 'admin' });
    await sql(`UPDATE users SET disabled_at = now() WHERE id = $1`, [old.id]);
    // A disabled admin cannot sign in, so it does not count (FR-200's rule).
    const refused = await deleteMe(root.session, PASSWORD);
    expect(refused.statusCode).toBe(409);
    expect(await sql(`SELECT 1 FROM users WHERE id = $1`, [root.userId])).toHaveLength(1);
    expect(
      (await app.inject({ method: 'GET', url: '/api/v1/me', ...root.session })).statusCode,
    ).toBe(200);
    await seedUser(pool(), { username: 'second', role: 'admin' });
    expect((await deleteMe(root.session, PASSWORD)).statusCode).toBe(204);
  });

  it('needs a signed-in caller and a password', async () => {
    const ann = await signIn('ann');
    expect((await deleteMe({ headers: ann.session.headers }, PASSWORD)).statusCode).toBe(401);
    const missing = await app.inject({
      method: 'DELETE',
      url: '/api/v1/me',
      payload: {},
      ...ann.session,
    });
    expect(missing.statusCode).toBe(400);
    expect((await app.inject({ method: 'GET', url: '/api/v1/me/export' })).statusCode).toBe(401);
  });
});
