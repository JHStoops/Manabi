import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type {
  LanguagePlugin,
  PracticeModeCompletion,
  PracticeModeList,
  PracticeModeSession,
  TtsRequest,
} from '@manabi/core';
import type * as Core from '@manabi/core';
import type * as LangJa from '@manabi/lang-ja';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { wav } from '../../test/audio';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { sessionOf } from '../../test/session';
import { hashPassword } from '../auth/passwords';

// API tests for language practice modes (#290): FR-246, FR-050, FR-094, NFR-20.

// 'test' offers three modes whose exercises are `test_echo` (answer 'Water'); 'bare' none.
jest.mock('../../plugins', () => {
  const core = jest.requireActual<typeof Core>('@manabi/core');
  const { japanese } = jest.requireActual<typeof LangJa>('@manabi/lang-ja');
  const { testPlugin } = jest.requireActual<{ testPlugin: LanguagePlugin }>(
    '@manabi/core/src/testExerciseType',
  );
  const mode = (id: string, levelCode: string, unit: number) => ({
    id,
    title: `Mode ${id}`,
    description: `About ${id}`,
    recommendedFrom: { levelCode, unit },
    generate: (count: number) => ({
      exercises: Array.from({ length: id === 'empty' ? 0 : count }, (_, n) =>
        // 'heard' asks about spoken values among other exercises, as Japanese numbers do (#394).
        id === 'drawn'
          ? { type: 'stroke_trace', payload: { character: '水' } }
          : id === 'traced' && n < 4
            ? { type: n % 2 ? 'draw_memory' : 'stroke_trace', payload: { character: '水' } }
            : id === 'heard' && n < 8
              ? {
                  type: 'dictation',
                  payload: {
                    prompt: `${id}-${n}`,
                    audio: { text: `¥${n}`, reading: n === 1 ? 'いちえん' : 'にえん' },
                    accept: [{ text: 'Water', tiles: [] }],
                  },
                }
              : // 'typed' has an accept list, which an answer report needs.
                id === 'typed'
                ? {
                    type: 'typed_answer',
                    payload: {
                      prompt: `${id}-${n}`,
                      answerLanguage: 'target',
                      accept: [{ text: 'みず', tiles: [] }],
                    },
                  }
                : { type: 'test_echo', payload: { prompt: `${id}-${n}`, answer: 'Water' } },
      ),
      cards: [{ term: id, reading: null, meaning: `Meaning ${id}`, spoken: id }],
    }),
  });
  const test: LanguagePlugin = {
    ...japanese,
    code: 'test',
    checkAnswer: testPlugin.checkAnswer,
    practiceModes: [
      mode('near', 'N5', 1),
      mode('far', 'N4', 1),
      mode('nowhere', 'N1', 4),
      mode('past-end', 'N5', 9),
      mode('typed', 'N5', 1),
      mode('heard', 'N5', 1),
      mode('traced', 'N5', 1),
      mode('drawn', 'N5', 1),
      mode('empty', 'N5', 1),
    ],
  };
  const bare: LanguagePlugin = { ...test, code: 'bare', practiceModes: undefined };
  return { languagePlugins: core.createLanguagePluginRegistry([japanese, test, bare]) };
});

const PASSWORD = 'correct horse battery';

describeWithDb('practice modes API', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;
  let mediaDir: string;
  const tts = { synthesize: jest.fn<Promise<Uint8Array>, [TtsRequest]>() };

  beforeEach(async () => {
    tts.synthesize.mockReset().mockImplementation(() => Promise.resolve(wav()));
    mediaDir = await mkdtemp(join(tmpdir(), 'manabi-media-'));
    current = await testApp({ pool: pool(), env: { MEDIA_DIR: mediaDir }, tts });
    app = current.app;
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
    await rm(mediaDir, { recursive: true, force: true });
  });

  const sql = <R extends object = { id: number }>(text: string, params: unknown[] = []) =>
    query<R>(pool(), text, params);

  /**
   * Courses 'test-en' (plugin test) and 'bare-en' (plugin bare). Test has section N5 / unit
   * Greetings (lesson available to every learner) and section N4 / unit Travel (locked).
   */
  async function seed() {
    const [course, bare] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('test-en', 'ja', 'en', 'test', 'Test', 'published'),
              ('bare-en', 'ja', 'en', 'bare', 'Bare', 'published') RETURNING id`,
    );
    const sections = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 's:n5', 0, 'N5', 'N5'), ($1, 's:n4', 1, 'N4', 'N4') RETURNING id`,
      [course!.id],
    );
    const units = await sql(
      `INSERT INTO units (section_id, key, position, title, status)
       VALUES ($1, 'u1', 0, 'Greetings', 'published'), ($2, 'u2', 0, 'Travel', 'published')
       RETURNING id`,
      [sections[0]!.id, sections[1]!.id],
    );
    await sql(
      `INSERT INTO lessons (unit_id, key, position, type, title, status)
       VALUES ($1, 'a', 0, 'vocabulary', 'a', 'published'),
              ($2, 'b', 0, 'vocabulary', 'b', 'published')`,
      [units[0]!.id, units[1]!.id],
    );
    return { courseId: course!.id, bareId: bare!.id };
  }

  async function learner(username: string, courseIds: number[]) {
    const user = await seedUser(pool(), { username, passwordHash: await hashPassword(PASSWORD) });
    for (const courseId of courseIds) {
      await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [
        user.id,
        courseId,
      ]);
    }
    return {
      userId: user.id,
      session: await sessionOf(app, username, PASSWORD),
    };
  }

  type Session = Awaited<ReturnType<typeof learner>>['session'];

  const list = (courseId: number, session: Session) =>
    app.inject({ method: 'GET', url: `/api/v1/courses/${courseId}/practice-modes`, ...session });
  const start = (courseId: number, mode: string, session: Session) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/courses/${courseId}/practice-modes/${mode}/session`,
      ...session,
    });
  const complete = (id: number, session: Session, answer = 'Water', key?: string) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/lesson-sessions/${id}/complete`,
      cookies: session.cookies,
      headers: { ...session.headers, ...(key ? { 'idempotency-key': key } : {}) },
      payload: { responses: Array.from({ length: 10 }, () => ({ attempts: [answer] })) },
    });

  it("lists the plugin's modes in its order, with beyond only for a unit not yet reached", async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const res = await list(courseId, session);
    expect(res.statusCode).toBe(200);
    expect(res.json<PracticeModeList>()).toEqual({
      modes: [
        { id: 'near', title: 'Mode near', description: 'About near', beyond: null, options: [] },
        {
          id: 'far',
          title: 'Mode far',
          description: 'About far',
          beyond: { levelCode: 'N4', unitTitle: 'Travel' },
          options: [],
        },
        // A recommended place the path does not have shows no notice.
        {
          id: 'nowhere',
          title: 'Mode nowhere',
          description: 'About nowhere',
          beyond: null,
          options: [],
        },
        {
          id: 'past-end',
          title: 'Mode past-end',
          description: 'About past-end',
          beyond: null,
          options: [],
        },
        { id: 'typed', title: 'Mode typed', description: 'About typed', beyond: null, options: [] },
        { id: 'heard', title: 'Mode heard', description: 'About heard', beyond: null, options: [] },
        {
          id: 'traced',
          title: 'Mode traced',
          description: 'About traced',
          beyond: null,
          options: [],
        },
        { id: 'drawn', title: 'Mode drawn', description: 'About drawn', beyond: null, options: [] },
        { id: 'empty', title: 'Mode empty', description: 'About empty', beyond: null, options: [] },
      ],
    });
  });

  it('counts the recommended unit across all sections of its level (#449)', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const sections = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 's:n1-1', 2, 'N1 Part 1', 'N1'), ($1, 's:n1-2', 3, 'N1 Part 2', 'N1')
       RETURNING id`,
      [courseId],
    );
    await sql(
      `WITH u AS (
         INSERT INTO units (section_id, key, position, title, status)
         VALUES ($1, 'n1-a', 0, 'First', 'published'), ($1, 'n1-b', 1, 'Second', 'published'),
                ($2, 'n1-c', 0, 'Third', 'published'), ($2, 'n1-d', 1, 'Fourth', 'published')
         RETURNING id, key)
       INSERT INTO lessons (unit_id, key, position, type, title, status)
       SELECT id, key || ':l', 0, 'vocabulary', 'l', 'published' FROM u`,
      [sections[0]!.id, sections[1]!.id],
    );
    const { modes } = (await list(courseId, session)).json<PracticeModeList>();
    expect(modes.find((m) => m.id === 'nowhere')!.beyond).toEqual({
      levelCode: 'N1',
      unitTitle: 'Fourth',
    });
  });

  it('lists no modes for a course whose plugin has none', async () => {
    const { bareId } = await seed();
    const { session } = await learner('aiko', [bareId]);
    const res = await list(bareId, session);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ modes: [] });
  });

  it('answers 404 to a learner not enrolled, for a missing course, and 401 signed out', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', []);
    expect((await list(courseId, session)).statusCode).toBe(404);
    expect((await list(9999, session)).statusCode).toBe(404);
    expect((await start(courseId, 'near', session)).statusCode).toBe(404);
    expect(
      (await app.inject({ method: 'GET', url: `/api/v1/courses/${courseId}/practice-modes` }))
        .statusCode,
    ).toBe(401);
  });

  it('starts a session of 10 plugin exercises, with the mode title and beyond info', async () => {
    const { courseId } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    const res = await start(courseId, 'far', session);
    expect(res.statusCode).toBe(200);
    const body = res.json<PracticeModeSession>();
    expect(body).toMatchObject({
      courseId,
      modeId: 'far',
      modeTitle: 'Mode far',
      plugin: 'test',
      practiceMode: true,
      beyond: { levelCode: 'N4', unitTitle: 'Travel' },
    });
    expect(body.exercises).toHaveLength(10);
    expect(body.exercises[3]!.payload.prompt).toBe('far-3');
    expect(
      await sql(`SELECT course_id, practice_mode FROM lesson_sessions WHERE user_id = $1`, [
        userId,
      ]),
    ).toEqual([{ course_id: courseId, practice_mode: 'far' }]);
  });

  it('drops drawing exercises when the learner has drawing off, and keeps them when on (FR-074)', async () => {
    const { courseId } = await seed();
    const on = await learner('aiko', [courseId]);
    const off = await learner('bento', [courseId]);
    await sql(
      `UPDATE users SET settings = settings || '{"drawingExercises": false}' WHERE id = $1`,
      [off.userId],
    );
    const types = async (l: typeof on) =>
      (await start(courseId, 'traced', l.session))
        .json<PracticeModeSession>()
        .exercises.map((e) => e.type);
    expect((await types(on)).filter((t) => t !== 'test_echo')).toEqual([
      'stroke_trace',
      'draw_memory',
      'stroke_trace',
      'draw_memory',
    ]);
    expect(await types(off)).toEqual(Array(6).fill('test_echo'));
  });

  it('says so when drawing is off and the mode is all drawing, but not when the mode has nothing (FR-074, FR-266)', async () => {
    const { courseId } = await seed();
    const on = await learner('aiko', [courseId]);
    const off = await learner('bento', [courseId]);
    await sql(
      `UPDATE users SET settings = settings || '{"drawingExercises": false}' WHERE id = $1`,
      [off.userId],
    );
    expect((await start(courseId, 'drawn', on.session)).statusCode).toBe(200);
    const drawn = await start(courseId, 'drawn', off.session);
    expect(drawn.statusCode).toBe(409);
    expect(drawn.json().error.message).toMatch(/all drawing/);
    for (const l of [on, off]) {
      const empty = await start(courseId, 'empty', l.session);
      expect(empty.statusCode).toBe(409);
      expect(empty.json().error.message).toMatch(/Nothing you have learned/);
    }
  });

  it('sends the plugin cards to teach first only when the mode is beyond the path (FR-041)', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const far = (await start(courseId, 'far', session)).json<PracticeModeSession>();
    expect(far.teachingCards).toEqual([
      { term: 'far', reading: null, meaning: 'Meaning far', spoken: 'far', before: 0 },
    ]);
    const near = (await start(courseId, 'near', session)).json<PracticeModeSession>();
    expect(near.teachingCards).toEqual([]);
  });

  it('finds a practice mode session to report from, but cannot file a report on generated exercises', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const started = (await start(courseId, 'typed', session)).json<PracticeModeSession>();
    const exercise = started.exercises[0]!;
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/answer-reports',
      cookies: session.cookies,
      headers: session.headers,
      payload: {
        session: { kind: 'lesson', id: started.id },
        exercise: { type: exercise.type, payload: exercise.payload },
        answer: 'Aqua',
      },
    });
    // Not 404: the session resolves to its course. Nothing to attach an accepted answer to: 409.
    expect(res.statusCode).toBe(409);
    expect(res.json().error.message).toBe('This exercise cannot be reported');
    expect(await sql(`SELECT 1 FROM answer_reports`)).toEqual([]);
  });

  it('answers 404 for an unknown mode, a mode of another course and a course without modes', async () => {
    const { courseId, bareId } = await seed();
    const { session } = await learner('aiko', [courseId, bareId]);
    expect((await start(courseId, 'nope', session)).statusCode).toBe(404);
    expect((await start(bareId, 'near', session)).statusCode).toBe(404);
    expect((await start(courseId, 'bad%20id', session)).statusCode).toBe(400);
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toEqual([]);
  });

  it('resumes the unexpired session for 24 more hours, and starts a new one after expiry (FR-050)', async () => {
    const { courseId } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    const first = (await start(courseId, 'near', session)).json<PracticeModeSession>();
    await sql(`UPDATE lesson_sessions SET expires_at = now() + interval '1 hour'`);
    const again = (await start(courseId, 'near', session)).json<PracticeModeSession>();
    expect(again.id).toBe(first.id);
    expect(Date.parse(again.expiresAt)).toBeGreaterThan(Date.now() + 23 * 3600 * 1000);
    // Another mode, and another learner, get their own.
    const other = (await start(courseId, 'far', session)).json<PracticeModeSession>();
    expect(other.id).not.toBe(first.id);
    const { session: other2 } = await learner('ben', [courseId]);
    expect((await start(courseId, 'near', other2)).json<PracticeModeSession>().id).not.toBe(
      first.id,
    );

    await sql(
      `UPDATE lesson_sessions SET created_at = now() - interval '2 days',
       expires_at = now() - interval '1 minute' WHERE id = $1`,
      [first.id],
    );
    const fresh = (await start(courseId, 'near', session)).json<PracticeModeSession>();
    expect(fresh.id).not.toBe(first.id);
    expect(
      await sql(
        `SELECT 1 FROM lesson_sessions WHERE user_id = $1 AND practice_mode = 'near' AND expires_at > now()`,
        [userId],
      ),
    ).toHaveLength(1);
  });

  it('makes one session when two starts race', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const [a, b] = await Promise.all([
      start(courseId, 'near', session),
      start(courseId, 'near', session),
    ]);
    expect(a.json<PracticeModeSession>().id).toBe(b.json<PracticeModeSession>().id);
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toHaveLength(1);
  });

  it('completes with 5 drill XP and writes no review, item or path progress', async () => {
    const { courseId } = await seed();
    const { userId, session } = await learner('aiko', [courseId]);
    const started = (await start(courseId, 'near', session)).json<PracticeModeSession>();
    const done = await complete(started.id, session, 'Water', 'key-1');
    expect(done.statusCode).toBe(200);
    expect(done.json<PracticeModeCompletion>()).toMatchObject({
      modeId: 'near',
      accuracy: 100,
      xpEarned: 5,
      totalXp: 5,
    });
    expect(done.json()).not.toHaveProperty('lessonId');
    expect(done.json()).not.toHaveProperty('path');
    expect(await sql(`SELECT reason, ref_id, amount, course_id FROM xp_events`)).toEqual([
      { reason: 'drill', ref_id: null, amount: 5, course_id: courseId },
    ]);
    for (const table of ['review_log', 'item_progress', 'lesson_progress', 'unit_completions']) {
      expect(await sql(`SELECT 1 FROM ${table} WHERE user_id = $1`, [userId])).toEqual([]);
    }
    // The session is used up; a retry with the same key replays, without a second award.
    expect(await sql(`SELECT 1 FROM lesson_sessions`)).toEqual([]);
    expect((await complete(started.id, session, 'Water', 'key-1')).json()).toEqual(done.json());
    expect(await sql(`SELECT 1 FROM xp_events`)).toHaveLength(1);
    expect((await complete(started.id, session)).statusCode).toBe(404);
  });

  it('re-grades on the server: wrong answers give accuracy 0, and the XP is still drill XP', async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const started = (await start(courseId, 'near', session)).json<PracticeModeSession>();
    const done = await complete(started.id, session, 'nope');
    expect(done.statusCode).toBe(200);
    expect(done.json<PracticeModeCompletion>()).toMatchObject({ accuracy: 0, xpEarned: 5 });
  });

  describe('spoken values (#394, FR-247)', () => {
    const clip = (id: number, index: number | string, session: Session) =>
      app.inject({
        method: 'GET',
        url: `/api/v1/lesson-sessions/${id}/audio/${index}`,
        ...session,
      });

    it('names the clip of each exercise, spoken from its kana once and then cached', async () => {
      const { courseId } = await seed();
      const { session } = await learner('amy', [courseId]);
      const started = (await start(courseId, 'heard', session)).json<PracticeModeSession>();
      expect(started.exercises[1]!.payload.audio).toEqual({
        text: '¥1',
        reading: 'いちえん',
        sessionClip: { sessionId: started.id, index: 1 },
      });

      const first = await clip(started.id, 1, session);
      expect(first.statusCode).toBe(200);
      expect(first.headers['content-type']).toBe('audio/ogg');
      expect(first.headers['cache-control']).toBe('private, max-age=86400, immutable');
      expect(first.rawPayload.subarray(0, 4).toString()).toBe('OggS');
      // FR-136: the engine gets the reading. Exercises 2 and 3 say the same, so share a clip.
      for (const index of [1, 2, 3]) {
        expect((await clip(started.id, index, session)).statusCode).toBe(200);
      }
      // FR-269: the voice is picked from the reading's hash, so each value keeps its own.
      expect(tts.synthesize.mock.calls.map(([r]) => [r.reading, r.voice])).toEqual([
        ['いちえん', 'jf_tebukuro'],
        ['にえん', 'jf_alpha'],
      ]);

      // The resumed session names the same clips, and nothing of it is stored.
      const again = (await start(courseId, 'heard', session)).json<PracticeModeSession>();
      expect(again.exercises).toEqual(started.exercises);
      const [row] = await sql<{ n: number }>(
        `SELECT count(*)::int AS n FROM lesson_sessions WHERE state::text LIKE '%sessionClip%'`,
      );
      expect(row!.n).toBe(0);
      expect((await complete(started.id, session)).json()).toMatchObject({ accuracy: 100 });
    });

    it("answers 404 for another learner's session and for an exercise without a clip", async () => {
      const { courseId } = await seed();
      const amy = await learner('amy', [courseId]);
      const bob = await learner('bob', [courseId]);
      const heard = (await start(courseId, 'heard', amy.session)).json<PracticeModeSession>();
      const near = (await start(courseId, 'near', amy.session)).json<PracticeModeSession>();
      const answers = [
        await clip(heard.id, 0, bob.session),
        await clip(heard.id, 9, amy.session),
        await clip(heard.id, 10, amy.session),
        await clip(near.id, 0, amy.session),
        await clip(999_999, 0, amy.session),
      ];
      expect(answers.map((r) => [r.statusCode, r.json().error.code])).toEqual(
        answers.map(() => [404, 'not_found']),
      );
      expect((await clip(heard.id, 'x', amy.session)).statusCode).toBe(400);
      expect(tts.synthesize).not.toHaveBeenCalled();
    });

    it('answers 503 when the engine is down, and lets the learner skip them all (FR-134)', async () => {
      const { courseId } = await seed();
      const { session } = await learner('amy', [courseId]);
      const { id } = (await start(courseId, 'heard', session)).json<PracticeModeSession>();
      tts.synthesize.mockRejectedValue(new Error('down'));
      expect((await clip(id, 0, session)).statusCode).toBe(503);
      const done = await app.inject({
        method: 'POST',
        url: `/api/v1/lesson-sessions/${id}/complete`,
        ...session,
        payload: {
          responses: Array.from({ length: 10 }, (_, n) =>
            n < 8 ? { skipped: true } : { attempts: ['Water'] },
          ),
        },
      });
      expect(done.json()).toMatchObject({ accuracy: 100, xpEarned: 5 });
    });
  });

  it("does not let another learner complete someone else's session", async () => {
    const { courseId } = await seed();
    const { session } = await learner('aiko', [courseId]);
    const { session: other } = await learner('ben', [courseId]);
    const started = (await start(courseId, 'near', session)).json<PracticeModeSession>();
    expect((await complete(started.id, other)).statusCode).toBe(404);
    expect(await sql(`SELECT 1 FROM xp_events`)).toEqual([]);
  });
});
