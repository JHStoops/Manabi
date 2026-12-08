import type { FastifyInstance } from 'fastify';
import type {
  ConjugatePayload,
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

// API tests for conjugation practice (#289): FR-249, FR-043, FR-090, FR-094, FR-246. Real ja plugin.

const PASSWORD = 'correct horse battery';
const TE_KEY = 'ja:grammar:te-form';
const FORMS = ['masu', 'masen', 'mashita', 'te', 'ta', 'nai', 'nakatta'];
// Real conjugable verbs, so the plugin keeps them: written, reading, JMdict code.
const VERBS: [string, string, string][] = [
  ['食べる', 'たべる', 'v1'],
  ['買う', 'かう', 'v5u'],
  ['待つ', 'まつ', 'v5t'],
  ['飲む', 'のむ', 'v5m'],
  ['書く', 'かく', 'v5k'],
  ['話す', 'はなす', 'v5s'],
  ['泳ぐ', 'およぐ', 'v5g'],
  ['遊ぶ', 'あそぶ', 'v5b'],
];

describeWithDb('conjugation practice API', () => {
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

  /**
   * Course 'ja-en': N5 unit Basics (reached) and N4 unit Verb forms, whose lesson teaches the
   * te-form grammar point. A noun, and the verbs as word items; none learned yet.
   */
  async function seed() {
    const [course] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('ja-en', 'ja', 'en', 'ja', 'Japanese', 'published') RETURNING id`,
    );
    const courseId = course!.id;
    const sections = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 's:n5', 0, 'N5', 'N5'), ($1, 's:n4', 1, 'N4', 'N4') RETURNING id`,
      [courseId],
    );
    const units = await sql(
      `INSERT INTO units (section_id, key, position, title, status)
       VALUES ($1, 'u1', 0, 'Basics', 'published'), ($2, 'u2', 0, 'Verb forms', 'published')
       RETURNING id`,
      [sections[0]!.id, sections[1]!.id],
    );
    const lessons = await sql(
      `INSERT INTO lessons (unit_id, key, position, type, title, status)
       VALUES ($1, 'a', 0, 'vocabulary', 'a', 'published'),
              ($2, 'g', 0, 'grammar', 'te', 'published') RETURNING id`,
      [units[0]!.id, units[1]!.id],
    );
    const [te] = await sql(
      `INSERT INTO items (course_id, key, type, level_code, data)
       VALUES ($1, $2, 'grammar', 'N4', $3) RETURNING id`,
      [courseId, TE_KEY, { pattern: 'Verb-te', meaning: 'te-form', formation: [] }],
    );
    await sql(`INSERT INTO lesson_items (lesson_id, item_id, position) VALUES ($1, $2, 0)`, [
      lessons[1]!.id,
      te!.id,
    ]);
    const word = (written: string, reading: string, pos: string) => ({
      written,
      reading,
      senses: [{ partsOfSpeech: [pos], meanings: [`meaning of ${written}`, 'second'] }],
    });
    const verbs: Record<string, number> = {};
    for (const [written, reading, pos] of VERBS) {
      const [row] = await sql(
        `INSERT INTO items (course_id, key, type, level_code, data)
         VALUES ($1, $2, 'word', 'N5', $3) RETURNING id`,
        [courseId, `ja:word:${written}`, word(written, reading, pos)],
      );
      verbs[written] = row!.id;
    }
    await sql(
      `INSERT INTO items (course_id, key, type, level_code, data)
       VALUES ($1, 'ja:word:水', 'word', 'N5', $2)`,
      [courseId, word('水', 'みず', 'n')],
    );
    return { courseId, teId: te!.id, verbs };
  }

  async function learner(courseId: number, username = 'aiko') {
    const user = await seedUser(pool(), { username, passwordHash: await hashPassword(PASSWORD) });
    await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [user.id, courseId]);
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: username, password: PASSWORD },
    });
    return {
      userId: user.id,
      session: {
        cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
        headers: { origin: 'http://localhost:3000' },
      },
    };
  }

  type Session = Awaited<ReturnType<typeof learner>>['session'];

  const learn = (userId: number, itemId: number) =>
    sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'meaning', 1, now())`,
      [userId, itemId],
    );
  const list = (courseId: number, session: Session) =>
    app.inject({ method: 'GET', url: `/api/v1/courses/${courseId}/practice-modes`, ...session });
  const start = (courseId: number, session: Session, payload?: object, mode = 'conjugation') =>
    app.inject({
      method: 'POST',
      url: `/api/v1/courses/${courseId}/practice-modes/${mode}/session`,
      payload,
      ...session,
    });
  const begin = async (courseId: number, session: Session, options: string[]) =>
    (await start(courseId, session, { options })).json<PracticeModeSession>();
  const payloadsOf = (s: PracticeModeSession) =>
    s.exercises.map((e) => e.payload as unknown as ConjugatePayload);

  it('lists the forms as options, ticked only for the forms whose grammar point is learned', async () => {
    const { courseId, teId } = await seed();
    const { userId, session } = await learner(courseId);
    const find = async () =>
      (await list(courseId, session))
        .json<PracticeModeList>()
        .modes.find((m) => m.id === 'conjugation')!;
    const before = await find();
    expect(before.options.map((o) => o.id)).toEqual(FORMS);
    expect(before.options.every((o) => !o.learned && o.label.length > 0)).toBe(true);
    // Counter practice has no picker.
    expect(
      (await list(courseId, session))
        .json<PracticeModeList>()
        .modes.find((m) => m.id === 'counters')!.options,
    ).toEqual([]);
    await learn(userId, teId);
    expect((await find()).options.filter((o) => o.learned).map((o) => o.id)).toEqual(['te']);
  });

  it('rejects a missing, empty, unknown or malformed pick with 400 and starts nothing', async () => {
    const { courseId } = await seed();
    const { session } = await learner(courseId);
    for (const payload of [undefined, {}, { options: [] }, { options: ['bad id'] }, { extra: 1 }]) {
      const res = await start(courseId, session, payload);
      expect(res.statusCode).toBe(400);
    }
    const unknown = await start(courseId, session, { options: ['te', 'future', 'nope'] });
    expect(unknown.statusCode).toBe(400);
    expect(unknown.json().error.details).toMatchObject({ unknown: ['future', 'nope'] });
    // A mode without options takes none.
    expect((await start(courseId, session, { options: ['te'] }, 'counters')).statusCode).toBe(400);
    expect((await start(courseId, session, undefined, 'counters')).statusCode).toBe(200);
    expect(await sql(`SELECT 1 FROM lesson_sessions WHERE practice_mode = 'conjugation'`)).toEqual(
      [],
    );
  });

  it('uses only the learned verbs when the learner has enough, with no meaning shown', async () => {
    const { courseId, verbs } = await seed();
    const { userId, session } = await learner(courseId);
    // 8 learned verbs, so the pool is theirs alone; the learner has not learned 遊ぶ.
    for (const [written, id] of Object.entries(verbs))
      if (written !== '遊ぶ') await learn(userId, id);
    await learn(userId, (await sql(`SELECT id FROM items WHERE key = 'ja:word:水'`))[0]!.id);
    // Seven learned verbs is too few: the unlearned 遊ぶ joins, with its meaning.
    const few = payloadsOf(await begin(courseId, session, FORMS));
    const names = VERBS.map((v) => v[0]);
    expect(few.every((p) => names.includes(p.word))).toBe(true);
    for (const p of few) {
      if (p.word === '遊ぶ') expect(p.meaning).toBe('meaning of 遊ぶ, second');
      else expect(p.meaning).toBeUndefined();
    }
    // The eighth learned: only learned verbs, never the noun, and each tile names its item.
    await learn(userId, verbs['遊ぶ']!);
    await sql(`DELETE FROM lesson_sessions`);
    const sessionOf = await begin(courseId, session, FORMS);
    const ids = new Set(Object.values(verbs));
    for (const e of sessionOf.exercises) {
      const p = e.payload as unknown as ConjugatePayload;
      expect(VERBS.map((v) => v[0])).toContain(p.word);
      expect(p.meaning).toBeUndefined();
      expect(ids.has(p.accept[0]!.tiles[0]!.itemId!)).toBe(true);
    }
  });

  it('teaches picked unlearned forms with a formation card and the path place; learned forms need none', async () => {
    const { courseId, teId } = await seed();
    const { userId, session } = await learner(courseId);
    const unlearned = await begin(courseId, session, ['te', 'ta']);
    expect(unlearned.teachingCards.map((c) => c.term)).toEqual(['Te-form', 'Plain past (た form)']);
    expect(unlearned.teachingCards[0]!.formation!.length).toBeGreaterThan(5);
    // Nothing is locked, but the learner is told where the path teaches te-form.
    expect(unlearned.beyond).toEqual({ levelCode: 'N4', unitTitle: 'Verb forms' });
    expect(unlearned.exercises).toHaveLength(10);
    // Unlearned: the example words fill in, shown with a meaning.
    expect(payloadsOf(unlearned).every((p) => p.meaning !== undefined)).toBe(true);

    await learn(userId, teId);
    const learned = await begin(courseId, session, ['te']);
    expect(learned.teachingCards).toEqual([]);
    expect(learned.beyond).toBeNull();
    // Mixed pick: only the unlearned form has a card.
    const mixed = await begin(courseId, session, ['te', 'nai']);
    expect(mixed.teachingCards.map((c) => c.term)).toEqual(['Plain negative (ない form)']);
  });

  it('asks every exercise for a picked form, with the rule shown after a wrong answer (FR-090)', async () => {
    const { courseId } = await seed();
    const { session } = await learner(courseId);
    const picked = payloadsOf(await begin(courseId, session, ['te', 'nakatta']));
    const prompts = new Set(picked.map((p) => p.prompt));
    expect(prompts).toEqual(new Set(['Te-form', 'Plain negative past (なかった form)']));
    expect(picked.every((p) => /: /.test(p.rule!))).toBe(true);
  });

  it('resumes the session of the same pick in any order, and starts a new one for another pick', async () => {
    const { courseId } = await seed();
    const { session } = await learner(courseId);
    const first = await begin(courseId, session, ['te', 'ta']);
    expect((await begin(courseId, session, ['ta', 'te'])).id).toBe(first.id);
    expect((await begin(courseId, session, ['te', 'te', 'ta'])).id).toBe(first.id);
    const other = await begin(courseId, session, ['te']);
    expect(other.id).not.toBe(first.id);
    expect((await begin(courseId, session, ['te'])).id).toBe(other.id);
    // Both are kept; another mode does not take them over.
    expect(
      await sql(`SELECT 1 FROM lesson_sessions WHERE practice_mode = 'conjugation'`),
    ).toHaveLength(2);
    const counters = (
      await start(courseId, session, undefined, 'counters')
    ).json<PracticeModeSession>();
    expect(counters.id).not.toBe(first.id);
  });

  it('completes with 5 drill XP and writes no review entry, review log or path progress', async () => {
    const { courseId, verbs } = await seed();
    const { userId, session } = await learner(courseId);
    await learn(userId, verbs['食べる']!);
    const progress = await sql(`SELECT 1 FROM item_progress`);
    const started = await begin(courseId, session, ['te', 'masu']);
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${started.id}/complete`,
      cookies: session.cookies,
      headers: session.headers,
      payload: {
        responses: payloadsOf(started).map((p) => ({ attempts: [p.accept[0]!.text] })),
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json<PracticeModeCompletion>()).toMatchObject({
      modeId: 'conjugation',
      accuracy: 100,
      xpEarned: 5,
    });
    expect(await sql(`SELECT reason, amount FROM xp_events`)).toEqual([
      { reason: 'drill', amount: 5 },
    ]);
    expect(await sql(`SELECT 1 FROM item_progress`)).toHaveLength(progress.length);
    for (const table of ['review_log', 'lesson_progress', 'unit_completions']) {
      expect(await sql(`SELECT 1 FROM ${table} WHERE user_id = $1`, [userId])).toEqual([]);
    }
  });

  it('grades a wrong answer wrong on the server, and still gives drill XP', async () => {
    const { courseId } = await seed();
    const { session } = await learner(courseId);
    const started = await begin(courseId, session, ['te']);
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${started.id}/complete`,
      cookies: session.cookies,
      headers: session.headers,
      payload: { responses: started.exercises.map(() => ({ attempts: ['ちがう', 'ちがう'] })) },
    });
    expect(res.json<PracticeModeCompletion>()).toMatchObject({ accuracy: 0, xpEarned: 5 });
  });

  it('answers 404 to a learner who is not enrolled', async () => {
    const { courseId } = await seed();
    const { session } = await learner(courseId);
    await sql(`DELETE FROM enrollments`);
    expect((await start(courseId, session, { options: ['te'] })).statusCode).toBe(404);
  });
});
