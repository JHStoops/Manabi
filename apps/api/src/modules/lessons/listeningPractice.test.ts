import type { FastifyInstance } from 'fastify';
import type { ListeningCompletion, ListeningSession, SessionExercise } from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';
import { listListeningItems } from './queries';

// API tests for listening-only practice (#295): FR-254, FR-050, FR-041, FR-045, FR-135.

const PASSWORD = 'correct horse battery';
const word = (written: string, reading: string, meaning: string) => ({
  written,
  reading,
  senses: [{ partsOfSpeech: ['n'], meanings: [meaning] }],
});
const rightAnswer = (e: SessionExercise): unknown =>
  e.type === 'listen_choose'
    ? e.payload.correct
    : (e.payload.accept as { text: string }[])[0]!.text;
const audioItem = (e: SessionExercise) => (e.payload.audio as { itemId: number }).itemId;

describeWithDb('listening practice API', () => {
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

  /**
   * Section N5 / unit Greetings teaches 犬 猫 水 山; section N4 / unit Travel teaches 川 本 火 雨;
   * section N3 has a unit with no words. 空 is a word in no lesson; 鳥 is archived.
   */
  async function seed() {
    const [course] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('ja-en', 'ja', 'en', 'ja', 'Japanese', 'published') RETURNING id`,
    );
    const courseId = course!.id;
    const sections = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 's:n5', 0, 'N5', 'N5'), ($1, 's:n4', 1, 'N4', 'N4'), ($1, 's:n3', 2, 'N3', 'N3')
       RETURNING id`,
      [courseId],
    );
    const units = await sql(
      `INSERT INTO units (section_id, key, position, title, status)
       VALUES ($1, 'u1', 0, 'Greetings', 'published'), ($2, 'u2', 0, 'Travel', 'published'),
              ($3, 'u3', 0, 'Empty', 'published') RETURNING id`,
      sections.map((s) => s.id),
    );
    const lessons = await sql(
      `INSERT INTO lessons (unit_id, key, position, type, title, status)
       VALUES ($1, 'a', 0, 'vocabulary', 'a', 'published'),
              ($2, 'b', 0, 'vocabulary', 'b', 'published') RETURNING id`,
      [units[0]!.id, units[1]!.id],
    );
    const items: Record<string, number> = {};
    const words: [string, string, string, number | null, boolean][] = [
      ['犬', 'いぬ', 'dog', 0, false],
      ['猫', 'ねこ', 'cat', 0, false],
      ['水', 'みず', 'water', 0, false],
      ['山', 'やま', 'mountain', 0, false],
      ['川', 'かわ', 'river', 1, false],
      ['本', 'ほん', 'book', 1, false],
      ['火', 'ひ', 'fire', 1, false],
      ['雨', 'あめ', 'rain', 1, false],
      ['空', 'そら', 'sky', null, false],
      ['鳥', 'とり', 'bird', 0, true],
    ];
    for (const [i, [written, reading, meaning, lesson, archived]] of words.entries()) {
      const [row] = await sql(
        `INSERT INTO items (course_id, key, type, level_code, data, archived_at)
         VALUES ($1, $2, 'word', 'N5', $3, CASE WHEN $4 THEN now() END) RETURNING id`,
        [courseId, `w:${written}`, word(written, reading, meaning), archived],
      );
      items[written] = row!.id;
      if (lesson !== null) {
        await sql(`INSERT INTO lesson_items (lesson_id, item_id, position) VALUES ($1, $2, $3)`, [
          lessons[lesson]!.id,
          row!.id,
          i,
        ]);
      }
    }
    return { courseId, items };
  }

  async function learner(username: string, courseIds: number[]) {
    const user = await seedUser(pool(), { username, passwordHash: await hashPassword(PASSWORD) });
    for (const id of courseIds) {
      await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [user.id, id]);
    }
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

  const learn = (userId: number, itemId: number, due = true) =>
    sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'listening', 1, now() + CASE WHEN $3 THEN interval '0' ELSE interval '1 day' END)`,
      [userId, itemId, due],
    );
  const start = (courseId: number, levels: unknown, session: Session) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/courses/${courseId}/listening-session`,
      ...session,
      payload: { levels },
    });
  const complete = (id: number, body: ListeningSession, session: Session, key?: string) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${id}/complete`,
      cookies: session.cookies,
      headers: { ...session.headers, ...(key ? { 'idempotency-key': key } : {}) },
      payload: { responses: body.exercises.map((e) => ({ attempts: [rightAnswer(e)] })) },
    });
  const wordsOf = (body: ListeningSession) => [...new Set(body.exercises.map(audioItem))];

  it('starts 10 listening-only exercises on words first taught in the picked level, text hidden (FR-254, FR-045)', async () => {
    const { courseId, items } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const res = await start(courseId, ['N5'], session);
    expect(res.statusCode).toBe(200);
    const body = res.json<ListeningSession>();
    expect(body).toMatchObject({ listening: true, levels: ['N5'], courseId, plugin: 'ja' });
    expect(body).not.toHaveProperty('itemIds');
    expect(body.exercises).toHaveLength(10);
    // Only listening types; which of the two is drawn varies.
    for (const e of body.exercises) expect(['listen_choose', 'dictation']).toContain(e.type);
    const n5 = ['犬', '猫', '水', '山'].map((w) => items[w]);
    expect(wordsOf(body).length).toBeLessThanOrEqual(5);
    for (const id of wordsOf(body)) expect(n5).toContain(id);
  });

  it('offers learned words first; the rest get a teaching card and a beyond note, nothing locked (FR-041, owner decisions)', async () => {
    const { courseId, items } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    await learn(userId, items['川']!);
    await learn(userId, items['本']!, false);
    // Learner picks N4 although nothing of N5 is done: allowed.
    const body = (await start(courseId, ['N4'], session)).json<ListeningSession>();
    expect(body.exercises).toHaveLength(10);
    const cards = body.teachingCards.map((c) => c.item.key);
    expect(cards).not.toContain('w:川');
    expect(cards).not.toContain('w:本');
    expect(wordsOf(body)).toEqual(expect.arrayContaining([items['川'], items['本']]));
    // 火 and 雨 are new, taught in N4 / Travel.
    expect(cards.sort()).toEqual(['w:火', 'w:雨']);
    expect(body.beyond).toEqual({ levelCode: 'N4', unitTitle: 'Travel' });
  });

  it('has no cards and no beyond note when every word is learned', async () => {
    const { courseId, items } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    for (const w of ['犬', '猫', '水', '山']) await learn(userId, items[w]!, false);
    const body = (await start(courseId, ['N5'], session)).json<ListeningSession>();
    expect(body.teachingCards).toEqual([]);
    expect(body.beyond).toBeNull();
  });

  it('draws from several levels and leaves out archived words and words in no lesson', async () => {
    const { courseId, items } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const seen = new Set<number>();
    for (let n = 0; n < 6; n++) {
      await sql(`DELETE FROM lesson_sessions`);
      for (const id of wordsOf((await start(courseId, ['N5', 'N4'], session)).json())) seen.add(id);
    }
    expect(seen.has(items['空']!)).toBe(false);
    expect(seen.has(items['鳥']!)).toBe(false);
    expect([...seen].some((id) => id === items['川'] || id === items['火'])).toBe(true);
  });

  it('answers 400 for unknown levels, 409 for a level with no words, 404 when not enrolled, 401 signed out', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const ben = await learner('ben', []);
    const bad = await start(courseId, ['N5', 'N1'], session);
    expect(bad.statusCode).toBe(400);
    expect(bad.json()).toMatchObject({
      error: { code: 'bad_request', details: { unknown: ['N1'] } },
    });
    expect((await start(courseId, ['N3'], session)).statusCode).toBe(409);
    for (const levels of [[], 'N5', Array.from({ length: 33 }, () => 'N5')]) {
      expect((await start(courseId, levels, session)).statusCode).toBe(400);
    }
    expect((await start(courseId, ['N5'], ben.session)).statusCode).toBe(404);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/v1/courses/${courseId}/listening-session`,
          payload: { levels: ['N5'] },
        })
      ).statusCode,
    ).toBe(401);
  });

  it('resumes the unexpired session for the same pick in any order, and not for another pick or after expiry (FR-050)', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const first = (await start(courseId, ['N5', 'N4'], session)).json<ListeningSession>();
    const again = (await start(courseId, ['N4', 'N5', 'N5'], session)).json<ListeningSession>();
    expect(again.id).toBe(first.id);
    expect(again.exercises).toEqual(first.exercises);
    expect(again.levels).toEqual(['N4', 'N5']);
    expect(
      (await sql<{ practice_mode: string }>(`SELECT practice_mode FROM lesson_sessions`))[0]!
        .practice_mode,
    ).toBe('listening:N4,N5');
    expect((await start(courseId, ['N5'], session)).json<ListeningSession>().id).not.toBe(first.id);
    await sql(
      `UPDATE lesson_sessions SET created_at = now() - interval '2 days',
       expires_at = now() - interval '1 minute' WHERE id = $1`,
      [first.id],
    );
    expect((await start(courseId, ['N5', 'N4'], session)).json<ListeningSession>().id).not.toBe(
      first.id,
    );
  });

  it('completes with 5 drill XP, moves stages only of due words, adds no review entries or path progress (FR-254)', async () => {
    const { courseId, items } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    await learn(userId, items['犬']!);
    await learn(userId, items['猫']!, false);
    const body = (await start(courseId, ['N5'], session)).json<ListeningSession>();
    const catBefore = await sql(`SELECT * FROM item_progress WHERE item_id = $1`, [items['猫']]);

    const done = await complete(body.id, body, session, 'key-1');
    expect(done.statusCode).toBe(200);
    expect(done.json<ListeningCompletion>()).toMatchObject({
      listening: true,
      accuracy: 100,
      xpEarned: 5,
      totalXp: 5,
    });
    expect(done.json()).not.toHaveProperty('lessonId');
    expect(done.json()).not.toHaveProperty('path');
    expect(await sql(`SELECT reason, amount, course_id FROM xp_events`)).toEqual([
      { reason: 'drill', amount: 5, course_id: courseId },
    ]);
    const stageOf = (w: string) =>
      sql<{ stage: number }>(`SELECT stage FROM item_progress WHERE item_id = $1`, [items[w]]);
    // 犬 is learned and due, and always among the picked words: 4 words, all fit in 5.
    expect((await stageOf('犬'))[0]!.stage).toBeGreaterThan(1);
    expect(await sql(`SELECT * FROM item_progress WHERE item_id = $1`, [items['猫']])).toEqual(
      catBefore,
    );
    // Unlearned words get no entries.
    expect(await stageOf('水')).toEqual([]);
    expect(await stageOf('山')).toEqual([]);
    expect(
      await sql(`SELECT 1 FROM item_progress WHERE user_id = $1`, [userId]).then((r) => r.length),
    ).toBeLessThanOrEqual(2);
    for (const table of ['lesson_progress', 'unit_completions']) {
      expect(await sql(`SELECT 1 FROM ${table} WHERE user_id = $1`, [userId])).toEqual([]);
    }
    // Same key replays once; without it the used-up session is gone.
    expect((await complete(body.id, body, session, 'key-1')).json()).toEqual(done.json());
    expect(await sql(`SELECT 1 FROM xp_events`)).toHaveLength(1);
    expect((await complete(body.id, body, session)).statusCode).toBe(404);
  });

  it('mixes dictation and listen_choose in one session (FR-254, EX-07, EX-08)', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const body = (await start(courseId, ['N5'], session)).json<ListeningSession>();
    expect(new Set(body.exercises.map((e) => e.type))).toEqual(
      new Set(['listen_choose', 'dictation']),
    );
  });

  it('leaves out a pinned exercise that is not a listening type (FR-254)', async () => {
    const { courseId, items } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    await learn(userId, items['犬']!);
    await sql(
      `INSERT INTO exercises (lesson_id, item_id, key, position, type, payload, origin)
       SELECT lesson_id, item_id, 'pin', 0, 'typed_answer', $2, 'pinned'
         FROM lesson_items WHERE item_id = $1`,
      [
        items['犬'],
        { prompt: 'Type it.', answerLanguage: 'base', accept: [{ text: 'dog', tiles: [] }] },
      ],
    );
    const body = (await start(courseId, ['N5'], session)).json<ListeningSession>();
    expect(body.exercises.length).toBeGreaterThan(0);
    for (const e of body.exercises) expect(['listen_choose', 'dictation']).toContain(e.type);
  });

  it('keeps due words when learned candidates exceed the limit, in path order, beyond naming the earliest unlearned unit', async () => {
    const { courseId, items } = await seed();
    const { userId } = await learner('aiko', [courseId]);
    for (const w of ['犬', '猫', '水', '山', '川']) await learn(userId, items[w]!, false);
    await learn(userId, items['雨']!); // due, in the later level
    const rows = await listListeningItems(pool(), userId, courseId, ['N5', 'N4'], 3);
    const ids = rows.map((r) => r.id);
    expect(ids).toHaveLength(3);
    expect(ids).toContain(items['雨']);
    expect(ids[2]).toBe(items['雨']); // N4 sorts after the N5 words
    // Unlearned words come only after all learned ones.
    const few = await listListeningItems(pool(), userId, courseId, ['N5', 'N4'], 7);
    expect(few.map((r) => r.id)).not.toContain(items['空']);
    expect(few.filter((r) => !r.learned)).toHaveLength(1);

    const { session } = await learner('ben', [courseId]);
    const body = (await start(courseId, ['N5', 'N4'], session)).json<ListeningSession>();
    expect(body.beyond).toEqual({ levelCode: 'N5', unitTitle: 'Greetings' });
  });

  it('cannot be completed by another learner', async () => {
    const { courseId } = await seed();
    const aiko = await learner('aiko', [courseId]);
    const ben = await learner('ben', [courseId]);
    const body = (await start(courseId, ['N5'], aiko.session)).json<ListeningSession>();
    expect((await complete(body.id, body, ben.session)).statusCode).toBe(404);
    expect((await complete(body.id, body, aiko.session)).statusCode).toBe(200);
  });
});
