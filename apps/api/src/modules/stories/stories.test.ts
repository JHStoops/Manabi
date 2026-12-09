import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type {
  StoryCompletion,
  StoryDetail,
  StoryList,
  StoryProgress,
  StorySession,
} from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { WATER_STORY, withStory } from '../../test/stories';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';
import { readPack } from '../content/packFiles';
import { importPack } from '../content/service';

// API tests for short stories (#296): FR-253, FR-050, FR-140, NFR-14, NFR-20.

const FIXTURE = join(__dirname, '../../test/fixtures/ja-en');
const PASSWORD = 'correct horse battery';
const KEY = 'ja-en:story:water';
const url = (path = '') => `/api/v1/stories/${encodeURIComponent(KEY)}${path}`;

describeWithDb('stories API', () => {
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

  /** The fixture pack with the water story (two paragraphs, three sentences, two questions). */
  async function seed(story: Partial<typeof WATER_STORY> = {}) {
    await importPack(pool(), withStory(await readPack(FIXTURE), story));
    const [course] = await sql(`SELECT id FROM courses`);
    return course!.id;
  }

  async function learner(username: string, courseId: number | null) {
    const user = await seedUser(pool(), { username, passwordHash: await hashPassword(PASSWORD) });
    if (courseId !== null) {
      await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [
        user.id,
        courseId,
      ]);
    }
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: username, password: PASSWORD },
    });
    const auth = {
      cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
      headers: { origin: 'http://localhost:3000' },
    };
    const call = (method: 'GET' | 'PUT' | 'POST', path: string, payload?: object) =>
      app.inject({ method, url: path, ...auth, ...(payload ? { payload } : {}) });
    return { userId: user.id, call };
  }

  it('lists and shows stories only to learners enrolled in the course (NFR-14)', async () => {
    const courseId = await seed();
    const outsider = await learner('out', null);
    expect((await outsider.call('GET', '/api/v1/stories')).json<StoryList>().stories).toEqual([]);
    for (const [method, path, body] of [
      ['GET', url()],
      ['PUT', url('/progress'), { position: 1 }],
      ['POST', url('/session'), {}],
    ] as const) {
      const res = await outsider.call(method, path, body);
      expect([res.statusCode, res.json().error.code]).toEqual([404, 'not_found']);
    }
    expect(await sql(`SELECT 1 FROM story_progress`)).toEqual([]);

    const aiko = await learner('aiko', courseId);
    expect((await aiko.call('GET', '/api/v1/stories')).json<StoryList>().stories).toHaveLength(1);
    expect((await aiko.call('GET', url('-nope'))).statusCode).toBe(404);
    expect((await aiko.call('GET', '/api/v1/stories/Bad Key')).statusCode).toBe(400);
  });

  it('lists a story with its level, credit, counts and the beyond note until its unit is finished', async () => {
    const courseId = await seed();
    const { userId, call } = await learner('aiko', courseId);

    const [story] = (await call('GET', '/api/v1/stories')).json<StoryList>().stories;
    expect(story).toEqual({
      key: KEY,
      courseId,
      title: 'Water',
      icon: '💧',
      levelCode: 'N5',
      beyond: { levelCode: 'N5', unitTitle: 'Ordering' },
      sentenceCount: 3,
      position: 0,
      questionCount: 2,
      credit: { source: 'Manabi', licence: 'CC0', url: 'https://example.com/water' },
    });

    await sql(
      `INSERT INTO unit_completions (user_id, unit_id) SELECT $1, id FROM units WHERE key = $2`,
      [userId, 'ja-en:n5:ordering'],
    );
    expect((await call('GET', '/api/v1/stories')).json<StoryList>().stories[0]!.beyond).toBeNull();
  });

  it('lists stories in path order, leaves out archived ones and a credit without a url', async () => {
    const courseId = await seed();
    const pack = withStory(await readPack(FIXTURE));
    const early = {
      ...WATER_STORY,
      key: 'ja-en:story:a-first',
      title: 'First',
      icon: undefined,
      credit: { source: 'Me', licence: 'CC0' },
      recommendedFrom: 'ja-en:kana:hiragana',
    };
    await importPack(pool(), { ...pack, stories: [WATER_STORY, early] });
    const { call } = await learner('aiko', courseId);
    const stories = (await call('GET', '/api/v1/stories')).json<StoryList>().stories;
    expect(stories.map((s) => [s.key, s.levelCode])).toEqual([
      ['ja-en:story:a-first', 'kana'],
      [KEY, 'N5'],
    ]);
    expect(stories[0]!.icon).toBeNull();
    expect(stories[0]!.credit).toEqual({ source: 'Me', licence: 'CC0' });

    await importPack(pool(), { ...pack, stories: [early] });
    expect((await call('GET', '/api/v1/stories')).json<StoryList>().stories).toHaveLength(1);
    for (const [method, path, body] of [
      ['GET', url()],
      ['PUT', url('/progress'), { position: 1 }],
      ['POST', url('/session'), {}],
    ] as const) {
      expect((await call(method, path, body)).statusCode).toBe(404);
    }
  });

  it('shows paragraphs of sentences with tiles and translations, and the items learned (FR-140)', async () => {
    const courseId = await seed();
    const { userId, call } = await learner('aiko', courseId);
    const detail = (await call('GET', url())).json<StoryDetail>();
    expect(detail).toMatchObject({ key: KEY, plugin: 'ja', sentenceCount: 3, learnedItems: [] });
    expect(
      detail.paragraphs.map((p) => p.map((s) => [s.text, s.translation, s.tiles.length])),
    ).toEqual([
      [
        ['水です。', 'It is water.', 2],
        ['水をください。', 'Water, please.', 3],
      ],
      [['ありがとう。', 'Thank you.', 1]],
    ]);
    const [water] = await sql(`SELECT id FROM items WHERE key = 'ja:word:水:みず'`);
    expect(detail.paragraphs[0]![0]!.tiles[0]).toMatchObject({ surface: '水', itemId: water!.id });
    expect(detail.paragraphs[0]![0]!.id).toEqual(expect.any(Number));

    // Learned means every facet at stage 4 or above: one facet at 3 keeps the word out.
    await sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       VALUES ($1, $2, 'meaning', 4, now()), ($1, $2, 'reading', 3, now())`,
      [userId, water!.id],
    );
    expect((await call('GET', url())).json<StoryDetail>().learnedItems).toEqual([]);
    await sql(`UPDATE item_progress SET stage = 5 WHERE facet = 'reading'`);
    const learned = (await call('GET', url())).json<StoryDetail>().learnedItems;
    expect(learned.map((i) => i.key)).toEqual(['ja:word:水:みず']);
  });

  it('keeps the furthest position, at most the sentence count, per learner (FR-253)', async () => {
    const courseId = await seed();
    const aiko = await learner('aiko', courseId);
    const ben = await learner('ben', courseId);
    const put = async (who: typeof aiko, position: number) =>
      (await who.call('PUT', url('/progress'), { position })).json<StoryProgress>().position;

    expect(await put(aiko, 2)).toBe(2);
    expect(await put(aiko, 1)).toBe(2);
    expect(await put(aiko, 0)).toBe(2);
    expect(await put(aiko, 99)).toBe(3);
    expect(await put(aiko, 1)).toBe(3);
    // A first save past the end is clamped too, and another learner's position is their own.
    expect(await put(ben, 50)).toBe(3);
    const positions = async (who: typeof aiko) =>
      (await who.call('GET', '/api/v1/stories')).json<StoryList>().stories[0]!.position;
    expect(await positions(aiko)).toBe(3);
    await sql(`UPDATE story_progress SET position = 1 WHERE user_id = $1`, [ben.userId]);
    expect(await positions(ben)).toBe(1);
    expect(await positions(aiko)).toBe(3);

    for (const body of [{ position: -1 }, { position: 1.5 }, { position: '2' }, {}]) {
      expect((await aiko.call('PUT', url('/progress'), body)).statusCode).toBe(400);
    }
  });

  it('caps a position that is above a story cut shorter on re-import', async () => {
    const courseId = await seed();
    const { call } = await learner('aiko', courseId);
    await call('PUT', url('/progress'), { position: 3 });
    await importPack(
      pool(),
      withStory(await readPack(FIXTURE), { paragraphs: [WATER_STORY.paragraphs[0]!] }),
    );
    const [story] = (await call('GET', '/api/v1/stories')).json<StoryList>().stories;
    expect([story!.sentenceCount, story!.position]).toEqual([2, 2]);
  });

  it('refuses a session for a story without questions, and writes nothing (409)', async () => {
    const courseId = await seed({ questions: [] });
    const { call } = await learner('aiko', courseId);
    const res = await call('POST', url('/session'), {});
    expect([res.statusCode, res.json().error.code]).toEqual([409, 'conflict']);
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toEqual([]);
  });

  it('starts one choice exercise per question with the answer among the options, and resumes', async () => {
    const courseId = await seed();
    const aiko = await learner('aiko', courseId);
    const ben = await learner('ben', courseId);

    const started = await aiko.call('POST', url('/session'), {});
    expect(started.statusCode).toBe(200);
    const session = started.json<StorySession>();
    expect(session).toMatchObject({
      story: true,
      storyKey: KEY,
      storyTitle: 'Water',
      plugin: 'ja',
      teachingCards: [],
    });
    expect(session.exercises.map((e) => e.type)).toEqual(['choice', 'choice']);
    for (const [i, exercise] of session.exercises.entries()) {
      const { prompt, answer, wrong } = WATER_STORY.questions![i]!;
      const { options, correct } = exercise.payload as {
        options: { text: string }[];
        correct: number;
      };
      expect(exercise.payload.prompt).toBe(prompt);
      expect(options.map((o) => o.text).sort()).toEqual([answer, ...wrong].sort());
      expect(options[correct]!.text).toBe(answer);
    }

    // Starting again returns the same session and keeps it 24 more hours; others get their own.
    await sql(`UPDATE lesson_sessions SET expires_at = now() + interval '1 minute'`);
    const again = (await aiko.call('POST', url('/session'), {})).json<StorySession>();
    expect(again.id).toBe(session.id);
    expect(again.exercises).toEqual(session.exercises);
    expect(Date.parse(again.expiresAt) - Date.now()).toBeGreaterThan(23 * 3600 * 1000);
    const other = (await ben.call('POST', url('/session'), {})).json<StorySession>();
    expect(other.id).not.toBe(session.id);

    // An expired session is not resumed.
    await sql(
      `UPDATE lesson_sessions SET created_at = now() - interval '2 hours', expires_at = now() - interval '1 minute'`,
    );
    const fresh = (await aiko.call('POST', url('/session'), {})).json<StorySession>();
    expect(fresh.id).not.toBe(session.id);
  });

  it('makes one session of two starts at once', async () => {
    const courseId = await seed();
    const { call } = await learner('aiko', courseId);
    const both = await Promise.all([
      call('POST', url('/session'), {}),
      call('POST', url('/session'), {}),
    ]);
    expect(new Set(both.map((r) => r.json<StorySession>().id)).size).toBe(1);
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toHaveLength(1);
  });

  describe('completion', () => {
    const answers = (session: StorySession, wrongCount = 0) => ({
      responses: session.exercises.map((e, i) => {
        const { correct } = e.payload as { correct: number };
        return { attempts: [i < wrongCount ? (correct + 1) % 4 : correct] };
      }),
    });
    const complete = (who: Awaited<ReturnType<typeof learner>>, id: number, body: object) =>
      who.call('POST', `/api/v1/lesson-sessions/${id}/complete`, body);

    it('awards 5 drill XP, grades on the server and writes no reviews or path progress', async () => {
      const courseId = await seed();
      const aiko = await learner('aiko', courseId);
      await aiko.call('PUT', url('/progress'), { position: 2 });
      const session = (await aiko.call('POST', url('/session'), {})).json<StorySession>();

      const done = await complete(aiko, session.id, answers(session));
      expect(done.statusCode).toBe(200);
      expect(done.json<StoryCompletion>()).toMatchObject({
        storyKey: KEY,
        accuracy: 100,
        xpEarned: 5,
        totalXp: 5,
        level: 1,
      });
      expect(await sql(`SELECT reason, ref_id, amount FROM xp_events`)).toEqual([
        { reason: 'drill', ref_id: null, amount: 5 },
      ]);
      for (const table of ['item_progress', 'review_log', 'lesson_progress', 'unit_completions']) {
        expect(await sql(`SELECT 1 FROM ${table}`)).toEqual([]);
      }
      expect(await sql(`SELECT 1 FROM lesson_sessions`)).toEqual([]);
      expect(await sql(`SELECT position FROM story_progress`)).toEqual([{ position: 2 }]);
      // The session is used up.
      expect((await complete(aiko, session.id, answers(session))).statusCode).toBe(404);
    });

    it('rates a wrong answer in the accuracy and awards XP every time, like drills', async () => {
      const courseId = await seed();
      const aiko = await learner('aiko', courseId);
      for (const wrongCount of [1, 2]) {
        const session = (await aiko.call('POST', url('/session'), {})).json<StorySession>();
        const done = (
          await complete(aiko, session.id, answers(session, wrongCount))
        ).json<StoryCompletion>();
        expect(done.accuracy).toBe(wrongCount === 1 ? 50 : 0);
        expect(done.xpEarned).toBe(5);
      }
      expect(await sql(`SELECT 1 FROM xp_events`)).toHaveLength(2);
    });

    it('lets the second try decide a question, as in every session (FR-046, FR-053)', async () => {
      const third = { prompt: 'Who is asking?', answer: 'Aiko', wrong: ['Ben', 'Cho', 'Dai'] };
      const courseId = await seed({ questions: [...WATER_STORY.questions, third] });
      const aiko = await learner('aiko', courseId);
      for (const [secondTry, accuracy] of [
        [true, 100],
        [false, 67],
      ] as const) {
        const session = (await aiko.call('POST', url('/session'), {})).json<StorySession>();
        expect(session.exercises).toHaveLength(3);
        const correct = session.exercises.map((e) => (e.payload as { correct: number }).correct);
        const wrong = (correct[0]! + 1) % 4;
        const done = await complete(aiko, session.id, {
          responses: [
            { attempts: [wrong, secondTry ? correct[0] : wrong] },
            { attempts: [correct[1]] },
            { attempts: [correct[2]] },
          ],
        });
        expect(done.statusCode).toBe(200);
        expect(done.json<StoryCompletion>().accuracy).toBe(accuracy);
      }
    });

    it('changes nothing when the answers are invalid, and leaves the session to try again (NFR-20)', async () => {
      const courseId = await seed();
      const aiko = await learner('aiko', courseId);
      const session = (await aiko.call('POST', url('/session'), {})).json<StorySession>();

      const short = await complete(aiko, session.id, { responses: [{ attempts: [0] }] });
      expect([short.statusCode, short.json().error.code]).toEqual([400, 'validation_failed']);
      const skipped = await complete(aiko, session.id, {
        responses: [{ skipped: true }, { skipped: true }],
      });
      expect(skipped.statusCode).toBe(400);
      const notAChoice = await complete(aiko, session.id, {
        responses: [{ attempts: ['x'] }, { attempts: [9] }],
      });
      expect(notAChoice.statusCode).toBe(400);
      expect(await sql(`SELECT 1 FROM xp_events`)).toEqual([]);
      expect(await sql(`SELECT 1 FROM lesson_sessions`)).toHaveLength(1);
      expect((await complete(aiko, session.id, answers(session))).statusCode).toBe(200);
    });

    it('completes a session whose story was archived since it started', async () => {
      const courseId = await seed();
      const aiko = await learner('aiko', courseId);
      const session = (await aiko.call('POST', url('/session'), {})).json<StorySession>();
      await importPack(pool(), { ...(await readPack(FIXTURE)), stories: [] });
      const done = await complete(aiko, session.id, answers(session));
      expect(done.statusCode).toBe(200);
      expect(done.json<StoryCompletion>().storyKey).toBe(KEY);
    });

    it("does not complete another learner's session (NFR-14)", async () => {
      const courseId = await seed();
      const aiko = await learner('aiko', courseId);
      const ben = await learner('ben', courseId);
      const session = (await aiko.call('POST', url('/session'), {})).json<StorySession>();
      expect((await complete(ben, session.id, answers(session))).statusCode).toBe(404);
      expect(await sql(`SELECT 1 FROM xp_events`)).toEqual([]);
      expect(await sql(`SELECT 1 FROM lesson_sessions`)).toHaveLength(1);
    });
  });
});
