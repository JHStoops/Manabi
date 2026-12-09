import type { FastifyInstance } from 'fastify';
import type {
  CharacterPracticeCompletion,
  CharacterPracticeList,
  CharacterPracticeSession,
  ExerciseGenerator,
  LanguagePlugin,
} from '@manabi/core';
import type * as Core from '@manabi/core';
import type * as LangJa from '@manabi/lang-ja';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';

// API tests for character practice (#316): FR-252, FR-050, FR-058.

// A test language as in the components tests: `test_echo` exercises (answer 'Water'), three per
// item, prompted `<key>-<n>`. It keeps Japanese's character practice scripts.
jest.mock('../../plugins', () => {
  const core = jest.requireActual<typeof Core>('@manabi/core');
  const { japanese } = jest.requireActual<typeof LangJa>('@manabi/lang-ja');
  const { testPlugin } = jest.requireActual<{ testPlugin: LanguagePlugin }>(
    '@manabi/core/src/testExerciseType',
  );
  const three: ExerciseGenerator = (item, { facet }) =>
    (facet ? [facet] : ['1', '2', '3']).map((n) => ({
      type: 'test_echo',
      payload: { prompt: `${item.key}-${n}`, answer: 'Water' },
    }));
  const test: LanguagePlugin = {
    ...japanese,
    code: 'test',
    checkAnswer: testPlugin.checkAnswer,
    generators: { choice: three },
    reviewFacets: () => ({ meaning: ['test_echo'], reading: ['test_echo'] }),
  };
  const bare: LanguagePlugin = { ...test, code: 'bare', characterPractice: undefined };
  return { languagePlugins: core.createLanguagePluginRegistry([japanese, test, bare]) };
});

const PASSWORD = 'correct horse battery';

describeWithDb('character practice API', () => {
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
   * Course 'test-en': one lesson teaching hiragana h1-h4, katakana a1-a3, kanji k1-k2 and an
   * archived hiragana h5. Course 'bare-en' (no character practice) teaches b1.
   */
  async function seed() {
    const [course, bare] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('test-en', 'ja', 'en', 'test', 'Test', 'published'),
              ('bare-en', 'ja', 'en', 'bare', 'Bare', 'published') RETURNING id`,
    );
    const sections = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 's1', 0, 'S', 'N5'), ($2, 's2', 0, 'S', 'N5') RETURNING id`,
      [course!.id, bare!.id],
    );
    const units = await sql(
      `INSERT INTO units (section_id, key, position, title, status)
       VALUES ($1, 'u1', 0, 'U', 'published'), ($2, 'u2', 0, 'U', 'published') RETURNING id`,
      [sections[0]!.id, sections[1]!.id],
    );
    const lessons = await sql(
      `INSERT INTO lessons (unit_id, key, position, type, title, status)
       VALUES ($1, 'l1', 0, 'vocabulary', 'l', 'published'),
              ($2, 'l2', 0, 'vocabulary', 'l', 'published') RETURNING id`,
      [units[0]!.id, units[1]!.id],
    );
    const hira = ['あ', 'い', 'う', 'え', 'お'];
    const kata = ['ア', 'イ', 'ウ'];
    const rows: [number, string, string, object, boolean][] = [
      ...hira.map((c, i): [number, string, string, object, boolean] => [
        course!.id,
        `h${i + 1}`,
        'kana',
        { character: c, script: 'hiragana', romaji: 'a' },
        i === 4,
      ]),
      ...kata.map((c, i): [number, string, string, object, boolean] => [
        course!.id,
        `a${i + 1}`,
        'kana',
        { character: c, script: 'katakana', romaji: 'a' },
        false,
      ]),
      ...['k1', 'k2'].map((k): [number, string, string, object, boolean] => [
        course!.id,
        k,
        'kanji',
        { character: k, meanings: ['water'], onReadings: [], kunReadings: [], strokeCount: 4 },
        false,
      ]),
      [bare!.id, 'b1', 'kana', { character: 'あ', script: 'hiragana', romaji: 'a' }, false],
    ];
    const item: Record<string, number> = {};
    for (const [courseId, key, type, data, archived] of rows) {
      const [row] = await sql(
        `INSERT INTO items (course_id, key, type, level_code, data, archived_at)
         VALUES ($1, $2, $3, 'N5', $4, CASE WHEN $5 THEN now() END) RETURNING id`,
        [courseId, key, type, JSON.stringify(data), archived],
      );
      item[key] = row!.id;
      await sql(`INSERT INTO lesson_items (lesson_id, item_id, position) VALUES ($1, $2, $3)`, [
        courseId === course!.id ? lessons[0]!.id : lessons[1]!.id,
        row!.id,
        row!.id,
      ]);
    }
    return { courseId: course!.id, bareId: bare!.id, item };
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

  /** Review entries for the item: a meaning facet at `stage`, due in a day. */
  const learn = (userId: number, itemId: number, stage = 2) =>
    sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'meaning', $3, now() + interval '1 day')`,
      [userId, itemId, stage],
    );
  const learnAll = (userId: number, item: Record<string, number>, keys: string[]) =>
    Promise.all(keys.map((k) => learn(userId, item[k]!)));

  const list = (courseId: number, session: Session) =>
    app.inject({
      method: 'GET',
      url: `/api/v1/courses/${courseId}/character-practice`,
      ...session,
    });
  const start = (courseId: number, script: string, session: Session) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/courses/${courseId}/character-practice/${script}/session`,
      ...session,
    });
  const complete = (id: number, session: Session) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${id}/complete`,
      ...session,
      payload: { responses: Array.from({ length: 10 }, () => ({ attempts: ['Water'] })) },
    });
  const keysOf = (body: CharacterPracticeSession) => [
    ...new Set(body.exercises.map((e) => String(e.payload.prompt).split('-')[0])),
  ];

  it('lists the plugin scripts with learned counts of active characters of each script', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    // h5 is archived and a1 is katakana; h1 has two facets but is one learned character.
    await learnAll(userId, item, ['h1', 'h2', 'h5', 'a1', 'k1']);
    await sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'reading', 1, now())`,
      [userId, item.h1],
    );
    const other = await learner('ben', [courseId]);
    await learn(other.userId, item.h3!);

    const res = await list(courseId, session);
    expect(res.statusCode).toBe(200);
    expect(res.json<CharacterPracticeList>().scripts).toEqual([
      { id: 'hiragana', title: 'Hiragana', learned: 2 },
      { id: 'katakana', title: 'Katakana', learned: 1 },
      { id: 'kanji', title: 'Kanji', learned: 1 },
    ]);
  });

  it('lists no script for a plugin without character practice, and 404s when not enrolled or signed out', async () => {
    const { courseId, bareId } = await seed();
    const aiko = await learner('aiko', [courseId, bareId]);
    const ben = await learner('ben', []);
    expect((await list(bareId, aiko.session)).json()).toEqual({ scripts: [] });
    expect((await start(bareId, 'hiragana', aiko.session)).statusCode).toBe(404);
    expect((await list(courseId, ben.session)).statusCode).toBe(404);
    expect((await start(courseId, 'hiragana', ben.session)).statusCode).toBe(404);
    expect(
      (await app.inject({ method: 'GET', url: `/api/v1/courses/${courseId}/character-practice` }))
        .statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/v1/courses/${courseId}/character-practice/hiragana/session`,
        })
      ).statusCode,
    ).toBe(401);
  });

  it('draws only learned characters of the chosen script, without teaching cards', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    // Learned: h1 h2 h3 (hiragana), a1 a2 a3 (katakana), k1; not learned: h4; archived: h5.
    await learnAll(userId, item, ['h1', 'h2', 'h3', 'h5', 'a1', 'a2', 'a3', 'k1']);

    const res = await start(courseId, 'hiragana', session);
    expect(res.statusCode).toBe(200);
    const body = res.json<CharacterPracticeSession>();
    expect(body).toMatchObject({
      script: 'hiragana',
      title: 'Hiragana',
      courseId,
      plugin: 'test',
      teachingCards: [],
      beyond: null,
    });
    expect(body).not.toHaveProperty('itemIds');
    expect(body.exercises).toHaveLength(10);
    expect(new Set(keysOf(body))).toEqual(new Set(['h1', 'h2', 'h3']));

    const kata = (await start(courseId, 'katakana', session)).json<CharacterPracticeSession>();
    expect(new Set(keysOf(kata))).toEqual(new Set(['a1', 'a2', 'a3']));
    const ids = await sql<{ state: { itemIds: number[] }; practice_mode: string }>(
      `SELECT state, practice_mode FROM lesson_sessions ORDER BY id`,
    );
    expect(ids.map((r) => r.practice_mode)).toEqual(['characters:hiragana', 'characters:katakana']);
    expect(new Set(ids[0]!.state.itemIds)).toEqual(new Set([item.h1, item.h2, item.h3]));
  });

  it('answers 409 with fewer than 3 learned characters of the script, or none, and 404 for an unknown script', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    const none = await start(courseId, 'hiragana', session);
    expect(none.statusCode).toBe(409);
    expect(none.json().error.code).toBe('conflict');
    // Two hiragana plus other scripts' characters still falls short.
    await learnAll(userId, item, ['h1', 'h2', 'a1', 'a2', 'a3', 'h5']);
    expect((await start(courseId, 'hiragana', session)).statusCode).toBe(409);
    expect((await start(courseId, 'kanji', session)).statusCode).toBe(409);
    expect((await start(courseId, 'katakana', session)).statusCode).toBe(200);
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toHaveLength(1);

    expect((await start(courseId, 'greek', session)).statusCode).toBe(404);
    expect((await start(courseId, 'colon%3Ax', session)).statusCode).toBe(400);
  });

  it('resumes the unexpired session per script, and starts a new one after it expired (FR-050)', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    await learnAll(userId, item, ['h1', 'h2', 'h3', 'a1', 'a2', 'a3']);
    const first = (await start(courseId, 'hiragana', session)).json<CharacterPracticeSession>();
    const again = (await start(courseId, 'hiragana', session)).json<CharacterPracticeSession>();
    expect(again.id).toBe(first.id);
    expect(again.exercises).toEqual(first.exercises);
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toHaveLength(1);
    expect(
      (await start(courseId, 'katakana', session)).json<CharacterPracticeSession>().id,
    ).not.toBe(first.id);

    await sql(
      `UPDATE lesson_sessions SET created_at = now() - interval '2 days',
       expires_at = now() - interval '1 minute' WHERE id = $1`,
      [first.id],
    );
    expect(
      (await start(courseId, 'hiragana', session)).json<CharacterPracticeSession>().id,
    ).not.toBe(first.id);
  });

  it('completes with exactly 5 drill XP and leaves stages, due dates and the review log alone', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    // One of them due now: practice still must not move it.
    await learnAll(userId, item, ['h1', 'h2', 'h3']);
    await sql(`UPDATE item_progress SET due_at = now() WHERE item_id = $1`, [item.h1]);
    const body = (await start(courseId, 'hiragana', session)).json<CharacterPracticeSession>();
    const before = await sql(`SELECT * FROM item_progress ORDER BY item_id, facet`);

    const done = await complete(body.id, session);
    expect(done.statusCode).toBe(200);
    expect(done.json<CharacterPracticeCompletion>()).toMatchObject({
      script: 'hiragana',
      accuracy: 100,
      xpEarned: 5,
      totalXp: 5,
    });
    expect(done.json()).not.toHaveProperty('lessonId');
    expect(await sql(`SELECT reason, ref_id, amount, course_id FROM xp_events`)).toEqual([
      { reason: 'drill', ref_id: null, amount: 5, course_id: courseId },
    ]);
    expect(await sql(`SELECT * FROM item_progress ORDER BY item_id, facet`)).toEqual(before);
    expect(await sql(`SELECT 1 FROM review_log`)).toEqual([]);
    for (const table of ['lesson_progress', 'unit_completions']) {
      expect(await sql(`SELECT 1 FROM ${table} WHERE user_id = $1`, [userId])).toEqual([]);
    }
    // The session is used up.
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toEqual([]);
    expect((await complete(body.id, session)).statusCode).toBe(404);
  });

  it('gives wrong answers 0 accuracy and still no stage change', async () => {
    const { courseId, item } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    await learnAll(userId, item, ['h1', 'h2', 'h3']);
    const body = (await start(courseId, 'hiragana', session)).json<CharacterPracticeSession>();
    const before = await sql(`SELECT * FROM item_progress ORDER BY item_id, facet`);
    const wrong = await app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${body.id}/complete`,
      ...session,
      payload: { responses: Array.from({ length: 10 }, () => ({ attempts: ['Fire'] })) },
    });
    expect(wrong.json<CharacterPracticeCompletion>().accuracy).toBe(0);
    expect(await sql(`SELECT * FROM item_progress ORDER BY item_id, facet`)).toEqual(before);
    expect(await sql(`SELECT 1 FROM review_log`)).toEqual([]);
  });

  it('cannot be completed by another learner', async () => {
    const { courseId, item } = await seed();
    const aiko = await learner('aiko', [courseId]);
    const ben = await learner('ben', [courseId]);
    await learnAll(aiko.userId, item, ['h1', 'h2', 'h3']);
    const body = (await start(courseId, 'hiragana', aiko.session)).json<CharacterPracticeSession>();
    expect((await complete(body.id, ben.session)).statusCode).toBe(404);
  });
});
