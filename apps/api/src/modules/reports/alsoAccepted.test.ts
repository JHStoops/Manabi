import type { FastifyInstance } from 'fastify';
import type { AnswerReportPage, LessonSession, SessionExercise } from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';

// API tests for accepting answers at item level (#303): FR-229, SDD section 6, with the real
// Japanese plugin. 生 is taught as "life"; a learner types "raw" for "What does 生 mean?".

const PASSWORD = 'correct horse battery';
const WORDS: [string, string, string][] = [
  ['生', 'せい', 'life'],
  ['犬', 'いぬ', 'dog'],
  ['猫', 'ねこ', 'cat'],
  ['水', 'みず', 'water'],
  ['山', 'やま', 'mountain'],
  ['川', 'かわ', 'river'],
];
const MEANING = 'What does 生 mean?';

describeWithDb('accepting answers for the item (#303)', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;
  let lessonId: number;
  let lifeId: number;

  type Who = { cookies: Record<string, string>; headers: Record<string, string> };

  async function signIn(username: string, role: 'admin' | 'learner' = 'learner'): Promise<Who> {
    const user = await seedUser(pool(), {
      username,
      role,
      passwordHash: await hashPassword(PASSWORD),
    });
    await sql(`INSERT INTO enrollments (user_id, course_id) SELECT $1, id FROM courses`, [user.id]);
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: username, password: PASSWORD },
    });
    const cookie = response.cookies.find((c) => c.name === SESSION_COOKIE)!.value;
    return { cookies: { [SESSION_COOKIE]: cookie }, headers: { origin: 'http://localhost:3000' } };
  }

  async function sql<R extends object = { id: number }>(text: string, params: unknown[] = []) {
    return query<R>(pool(), text, params);
  }

  function call(who: Who, method: 'GET' | 'POST', url: string, payload?: object) {
    return app.inject({ method, url: `/api/v1${url}`, payload, ...who });
  }

  /** Fresh lesson sessions until one asks `prompt` as a typed answer (direction is random). */
  async function sessionAsking(who: Who, prompt: string) {
    for (let tries = 0; tries < 40; tries++) {
      await sql(`DELETE FROM lesson_sessions`);
      const response = await call(who, 'POST', `/lessons/${lessonId}/sessions`, {});
      expect(response.statusCode).toBe(200);
      const session = response.json<LessonSession>();
      const exercise = session.exercises.find(
        (e) => e.type === 'typed_answer' && e.payload.prompt === prompt,
      );
      if (exercise) return { session, exercise };
    }
    throw new Error(`no session asked ${prompt}`);
  }

  const accepts = (e: SessionExercise) =>
    (e.payload.accept as { text: string; source?: string }[]).map((a) =>
      a.source ? `${a.text} (${a.source})` : a.text,
    );

  beforeEach(async () => {
    current = await testApp({ pool: pool() });
    app = current.app;
    const [course] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('ja-en', 'ja', 'en', 'ja', 'Japanese', 'published') RETURNING id`,
    );
    const [lesson] = await sql(
      `WITH s AS (
         INSERT INTO sections (course_id, key, position, title, level_code)
         VALUES ($1, 'ja-en:n5', 0, 'N5', 'N5') RETURNING id
       ), u AS (
         INSERT INTO units (section_id, key, position, title, status)
         SELECT id, 'ja-en:n5:u1', 0, 'Unit 1', 'published' FROM s RETURNING id
       )
       INSERT INTO lessons (unit_id, key, position, type, title, status)
       SELECT id, 'ja-en:n5:u1:l1', 0, 'vocabulary', 'Lesson 1', 'published' FROM u
       RETURNING id`,
      [course!.id],
    );
    lessonId = lesson!.id;
    const ids: number[] = [];
    for (const [written, reading, meaning] of WORDS) {
      const [row] = await sql(
        `INSERT INTO items (course_id, key, type, level_code, data)
         VALUES ($1, $2, 'word', 'N5', $3) RETURNING id`,
        [
          course!.id,
          `ja:word:${written}:${reading}`,
          { written, reading, senses: [{ partsOfSpeech: ['n'], meanings: [meaning] }] },
        ],
      );
      ids.push(row!.id);
    }
    lifeId = ids[0]!;
    await sql(
      `INSERT INTO lesson_items (lesson_id, item_id, position)
       SELECT $1, id, ord FROM unnest($2::bigint[]) WITH ORDINALITY AS t(id, ord)`,
      [lessonId, ids],
    );
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  it('adds an answer from an isolated question to the item, for every such question', async () => {
    const learner = await signIn('learner');
    const admin = await signIn('admin', 'admin');
    const { session, exercise } = await sessionAsking(learner, MEANING);
    const filed = await call(learner, 'POST', '/answer-reports', {
      session: { kind: 'lesson', id: session.id },
      exercise,
      answer: 'raw',
    });
    expect(filed.statusCode).toBe(201);
    // No accept tile names the item; the payload's itemId does (#286).
    expect(await sql(`SELECT item_id AS id FROM answer_reports`)).toEqual([{ id: lifeId }]);

    const [listed] = (await call(admin, 'GET', '/authoring/reports')).json<AnswerReportPage>()
      .items;
    expect(listed!.acceptScopes).toEqual(['item']);
    // An isolated question is not pinned.
    const pin = await call(admin, 'POST', `/authoring/reports/${listed!.id}/accept`, {
      scope: 'exercise',
    });
    expect(pin.statusCode).toBe(400);
    const accepted = await call(admin, 'POST', `/authoring/reports/${listed!.id}/accept`, {});
    expect(accepted.statusCode).toBe(200);
    expect(accepted.json()).toMatchObject({ status: 'accepted', exerciseId: null });

    // Stored in the item's overrides for the meaning facet only; no exercise was pinned.
    expect(await sql(`SELECT overrides FROM items WHERE id = $1`, [lifeId])).toEqual([
      { overrides: { alsoAccepted: { meaning: ['raw'] } } },
    ]);
    expect(await sql(`SELECT id FROM exercises`)).toEqual([]);

    // The next session's question about 生's meaning accepts it; the written-form direction and
    // every choice do not show it.
    const next = await sessionAsking(learner, MEANING);
    expect(accepts(next.exercise)).toEqual(['life', 'raw (also)']);
    for (const e of next.session.exercises) {
      if (e.type !== 'typed_answer' || e.payload.answerLanguage !== 'base') {
        expect(JSON.stringify(e.payload)).not.toContain('raw');
      }
    }
    const term = await sessionAsking(learner, 'Which word means “life”?');
    expect(accepts(term.exercise)).toEqual(['生']);
  });

  it('keeps a pin recorded before generated questions named their item in place (#286)', async () => {
    const learner = await signIn('learner');
    const original = { prompt: MEANING, answerLanguage: 'base' };
    await sql(
      `INSERT INTO exercises (lesson_id, type, origin, payload, original_payload)
       VALUES ($1, 'typed_answer', 'pinned', $2, $3)`,
      [
        lessonId,
        {
          ...original,
          accept: [
            { text: 'life', tiles: [] },
            { text: 'raw', tiles: [] },
          ],
        },
        original,
      ],
    );
    for (let run = 0; run < 10; run++) {
      const { session } = await sessionAsking(learner, MEANING);
      const asked = session.exercises.filter(
        (e) => e.type === 'typed_answer' && e.payload.prompt === MEANING,
      );
      expect(asked.map(accepts)).toEqual([['life', 'raw']]);
    }
  });

  it('keeps a report on a written-form question on the pin path', async () => {
    const learner = await signIn('learner');
    const admin = await signIn('admin', 'admin');
    const { session, exercise } = await sessionAsking(learner, 'Which word means “life”?');
    const filed = await call(learner, 'POST', '/answer-reports', {
      session: { kind: 'lesson', id: session.id },
      exercise,
      answer: 'いのち',
    });
    expect(filed.statusCode).toBe(201);
    const [listed] = (await call(admin, 'GET', '/authoring/reports')).json<AnswerReportPage>()
      .items;
    expect(listed!.acceptScopes).toEqual(['exercise']);
    const forItem = await call(admin, 'POST', `/authoring/reports/${listed!.id}/accept`, {
      scope: 'item',
    });
    expect(forItem.statusCode).toBe(400);
    expect(
      (await call(admin, 'POST', `/authoring/reports/${listed!.id}/accept`, {})).statusCode,
    ).toBe(200);
    expect(await sql(`SELECT overrides FROM items WHERE id = $1`, [lifeId])).toEqual([
      { overrides: {} },
    ]);
    expect(await sql(`SELECT origin FROM exercises`)).toEqual([{ origin: 'pinned' }]);
  });
});
