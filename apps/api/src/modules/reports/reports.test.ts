import type { FastifyInstance } from 'fastify';
import type {
  AnswerReport,
  AnswerReportPage,
  ExerciseGenerator,
  LanguagePlugin,
  LessonSession,
  SessionExercise,
} from '@manabi/core';
import type * as Core from '@manabi/core';
import type * as LangJa from '@manabi/lang-ja';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { sessionOf } from '../../test/session';
import { hashPassword } from '../auth/passwords';

// API tests for answer reports (issue #63): FR-054, FR-229, Product Spec sections 4 and 11.

// Japanese, with generators that make 3 choices and two typed answers per item: one in Japanese
// whose prompt is the same for every item (only the accept list differs, as for synonyms), and one
// in English that names no item in its payload, as the real generator's English answers do not.
jest.mock('../../plugins', () => {
  const core = jest.requireActual<typeof Core>('@manabi/core');
  const { japanese } = jest.requireActual<typeof LangJa>('@manabi/lang-ja');
  const choice: ExerciseGenerator = (item) =>
    Array.from({ length: 3 }, (_, variant) => ({
      type: 'choice',
      payload: { prompt: item.key, variant },
    }));
  const typed: ExerciseGenerator = (item) => [
    {
      type: 'typed_answer',
      payload: {
        prompt: 'Type the word',
        answerLanguage: 'target',
        accept: [{ text: item.key, tiles: [] }],
      },
    },
    {
      type: 'typed_answer',
      payload: {
        prompt: `Meaning of ${item.key}`,
        answerLanguage: 'base',
        accept: [{ text: 'water', tiles: [] }],
      },
    },
  ];
  // These tests cover the pin path; alsoAccepted.test.ts covers accepting for the item (#303).
  const ja: LanguagePlugin = {
    ...japanese,
    generators: { choice, typed_answer: typed },
    alsoAcceptedFacet: undefined,
  };
  return { languagePlugins: core.createLanguagePluginRegistry([ja]) };
});

const PASSWORD = 'correct horse battery';

/** A stored, authored typed answer in the course language. */
const AUTHORED = {
  prompt: 'Type water in Japanese',
  answerLanguage: 'target',
  accept: [{ text: 'みず', tiles: [{ surface: 'みず', base: 'みず', reading: 'みず' }] }],
};

describeWithDb('answer reports API', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;
  let lessonId: number;
  let itemId: number;
  let authoredId: number;

  type Who = { cookies: Record<string, string>; headers: Record<string, string> };

  async function signIn(username: string, role: 'admin' | 'learner' = 'learner'): Promise<Who> {
    const user = await seedUser(pool(), {
      username,
      role,
      passwordHash: await hashPassword(PASSWORD),
    });
    await sql(`INSERT INTO enrollments (user_id, course_id) SELECT $1, id FROM courses`, [user.id]);
    return await sessionOf(app, username, PASSWORD);
  }

  async function sql<R extends object = { id: number }>(text: string, params: unknown[] = []) {
    return query<R>(pool(), text, params);
  }

  function call(who: Who, method: 'GET' | 'POST' | 'PATCH', url: string, payload?: object) {
    return app.inject({ method, url: `/api/v1${url}`, payload, ...who });
  }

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
    // Two items, so the session (1 stored, then 3 + 2 + 3 + 1 generated) has both typed answers.
    const items = await sql(
      `INSERT INTO items (course_id, key, type, level_code)
       VALUES ($1, 'ja:word:mizu', 'word', 'N5'), ($1, 'ja:word:yama', 'word', 'N5')
       RETURNING id`,
      [course!.id],
    );
    itemId = items[0]!.id;
    await sql(
      `INSERT INTO lesson_items (lesson_id, item_id, position) VALUES ($1, $2, 0), ($1, $3, 1)`,
      [lessonId, itemId, items[1]!.id],
    );
    const [authored] = await sql(
      `INSERT INTO exercises (lesson_id, key, position, type, payload, origin)
       VALUES ($1, 'mizu', 0, 'typed_answer', $2, 'authored') RETURNING id`,
      [lessonId, AUTHORED],
    );
    authoredId = authored!.id;
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  async function startLesson(who: Who): Promise<LessonSession> {
    const response = await call(who, 'POST', `/lessons/${lessonId}/sessions`, {});
    expect(response.statusCode).toBe(200);
    return response.json<LessonSession>();
  }

  const generatedTyped = (session: LessonSession) =>
    session.exercises.find(
      (e) => e.type === 'typed_answer' && e.payload.answerLanguage === 'base',
    )!;

  function report(who: Who, sessionId: number, exercise: SessionExercise, answer: string) {
    return call(who, 'POST', '/answer-reports', {
      session: { kind: 'lesson', id: sessionId },
      exercise: { type: exercise.type, payload: exercise.payload },
      answer,
    });
  }

  async function inbox(who: Who, status = 'open') {
    const response = await call(who, 'GET', `/authoring/reports?status=${status}`);
    expect(response.statusCode).toBe(200);
    return response.json<AnswerReportPage>().items;
  }

  const reportRows = () =>
    sql<{ exercise_id: number | null; item_id: number | null; lesson_id: number | null }>(
      `SELECT exercise_id, item_id, lesson_id FROM answer_reports ORDER BY id`,
    );

  it("files a report without the session's wrong words (FR-144)", async () => {
    const learner = await signIn('learner');
    const session = await startLesson(learner);
    const exercise = generatedTyped(session);
    const [row0] = await sql<{ state: { exercises: SessionExercise[] } }>(
      `SELECT state FROM lesson_sessions WHERE id = $1`,
      [session.id],
    );
    const state = row0!.state;
    const played = state.exercises.find((e) => e.payload.prompt === exercise.payload.prompt)!;
    played.payload.wrongWords = [{ surface: 'x', base: 'x', reading: 'x', itemId: 1 }];
    await sql(`UPDATE lesson_sessions SET state = $2 WHERE id = $1`, [session.id, state]);
    const withWords = { ...exercise, payload: { ...played.payload } };

    expect((await report(learner, session.id, withWords, 'H2O')).statusCode).toBe(201);
    const [row] = await sql<{ exercise_payload: object }>(
      `SELECT exercise_payload FROM answer_reports`,
    );
    expect(row!.exercise_payload).toEqual(exercise.payload);
  });

  it('files a report on a generated exercise once, from the server copy', async () => {
    const learner = await signIn('learner');
    const session = await startLesson(learner);
    const exercise = generatedTyped(session);
    // Generated questions that differ only in their accept lists are both kept.
    expect(session.exercises.filter((e) => e.payload.prompt === 'Type the word')).toHaveLength(2);

    const filed = await report(learner, session.id, exercise, '  H2O ');
    expect(filed.statusCode).toBe(201);
    expect(filed.json()).toMatchObject({ status: 'open' });
    // Filing it again (a double tap) returns the same report.
    const again = await report(learner, session.id, exercise, 'H2O');
    expect([again.statusCode, again.json().id]).toEqual([200, filed.json().id]);

    // Generated, so no stored exercise; the English answer names no item: the lesson is the target.
    expect(await reportRows()).toEqual([{ exercise_id: null, item_id: null, lesson_id: lessonId }]);
    const [row] = await sql<{ given_answer: string; exercise_payload: object }>(
      `SELECT given_answer, exercise_payload FROM answer_reports`,
    );
    expect(row).toEqual({ given_answer: 'H2O', exercise_payload: exercise.payload });
  });

  it('files a report from a topic session on the item its exercise was made for (FR-054, FR-245)', async () => {
    const admin = await signIn('admin', 'admin');
    const learner = await signIn('learner');
    const items = await sql<{ id: number; key: string }>(`SELECT id, key FROM items ORDER BY key`);
    const [topic] = await sql(
      `INSERT INTO topics (course_id, key, position, title, icon)
       SELECT course_id, 'food', 0, 'Food', 'F' FROM items LIMIT 1 RETURNING id`,
    );
    // Neither question names its item in its payload: only `itemIds` does (yama is the second).
    const exercises = items.map((i) => ({
      type: 'typed_answer',
      payload: {
        prompt: `Meaning of ${i.key}`,
        answerLanguage: 'base',
        accept: [{ text: 'water', tiles: [] }],
      },
    }));
    const [row] = await sql(
      `INSERT INTO lesson_sessions (user_id, topic_id, state, expires_at)
       SELECT u.id, $1, $2, now() + interval '24 hours' FROM users u WHERE username = 'learner'
       RETURNING id`,
      [topic!.id, { topic: true, exercises, itemIds: items.map((i) => i.id) }],
    );

    const filed = await report(learner, row!.id, exercises[1] as SessionExercise, 'H2O');
    expect(filed.statusCode).toBe(201);
    expect(await reportRows()).toEqual([
      { exercise_id: null, item_id: items[1]!.id, lesson_id: null },
    ]);
    // Accepting pins it for that item, not for a lesson.
    const accepted = await call(admin, 'POST', `/authoring/reports/${filed.json().id}/accept`, {});
    expect(accepted.statusCode).toBe(200);
    expect(
      await sql(`SELECT item_id, lesson_id, origin FROM exercises WHERE origin = 'pinned'`),
    ).toEqual([{ item_id: items[1]!.id, lesson_id: null, origin: 'pinned' }]);
  });

  it('files a report from a study list session on the item its exercise was made for (FR-250)', async () => {
    const learner = await signIn('learner');
    const items = await sql<{ id: number; key: string }>(`SELECT id, key FROM items ORDER BY key`);
    const [list] = await sql(
      `INSERT INTO study_lists (user_id, course_id, name)
       SELECT u.id, i.course_id, 'Mine' FROM users u, items i WHERE u.username = 'learner' LIMIT 1
       RETURNING id`,
    );
    const exercises = items.map((i) => ({
      type: 'typed_answer',
      payload: {
        prompt: `Meaning of ${i.key}`,
        answerLanguage: 'base',
        accept: [{ text: 'water', tiles: [] }],
      },
    }));
    const [row] = await sql(
      `INSERT INTO lesson_sessions (user_id, study_list_id, state, expires_at)
       SELECT u.id, $1, $2, now() + interval '24 hours' FROM users u WHERE username = 'learner'
       RETURNING id`,
      [list!.id, { studyList: true, exercises, itemIds: items.map((i) => i.id) }],
    );

    const filed = await report(learner, row!.id, exercises[1] as SessionExercise, 'H2O');
    expect(filed.statusCode).toBe(201);
    expect(await reportRows()).toEqual([
      { exercise_id: null, item_id: items[1]!.id, lesson_id: null },
    ]);
  });

  it('links a report on a stored exercise to it', async () => {
    const learner = await signIn('learner');
    const session = await startLesson(learner);
    const authored = session.exercises.find((e) => e.payload.prompt === AUTHORED.prompt)!;
    expect((await report(learner, session.id, authored, 'お水')).statusCode).toBe(201);
    expect(await reportRows()).toEqual([
      { exercise_id: authoredId, item_id: null, lesson_id: lessonId },
    ]);
  });

  it('rejects reports that cannot be accepted', async () => {
    const learner = await signIn('learner');
    const other = await signIn('other');
    const session = await startLesson(learner);
    const exercise = generatedTyped(session);
    const choice = session.exercises.find((e) => e.type === 'choice')!;

    // Already accepted, or a near-miss the grader accepts.
    expect((await report(learner, session.id, exercise, 'water')).statusCode).toBe(409);
    expect((await report(learner, session.id, exercise, 'watr')).statusCode).toBe(409);
    // Not an exercise of the session: a made-up payload, or someone else's session.
    const madeUp = { ...exercise, payload: { ...exercise.payload, prompt: 'Something else' } };
    expect((await report(learner, session.id, madeUp, 'H2O')).statusCode).toBe(404);
    expect((await report(other, session.id, exercise, 'H2O')).statusCode).toBe(404);
    // No accept list to add to.
    expect((await report(learner, session.id, choice, 'H2O')).statusCode).toBe(400);
    // Blank and overlong answers.
    expect((await report(learner, session.id, exercise, '   ')).statusCode).toBe(400);
    expect((await report(learner, session.id, exercise, 'x'.repeat(201))).statusCode).toBe(400);
    expect(await reportRows()).toEqual([]);
  });

  it('lets only an admin list and resolve reports', async () => {
    const learner = await signIn('learner');
    const session = await startLesson(learner);
    const filed = (await report(learner, session.id, generatedTyped(session), 'H2O')).json();

    expect((await call(learner, 'GET', '/authoring/reports')).statusCode).toBe(403);
    for (const action of ['accept', 'dismiss']) {
      const response = await call(learner, 'POST', `/authoring/reports/${filed.id}/${action}`, {});
      expect(response.statusCode).toBe(403);
    }
    expect(await sql(`SELECT status FROM answer_reports WHERE id = $1`, [filed.id])).toEqual([
      { status: 'open' },
    ]);
  });

  it('pages the report inbox with the shared cursor and rejects a bad one (#365)', async () => {
    const learner = await signIn('learner');
    const admin = await signIn('admin', 'admin');
    const session = await startLesson(learner);
    const typed = session.exercises.filter((e) => e.payload.prompt === 'Type the word');
    for (const exercise of typed.slice(0, 2)) {
      expect((await report(learner, session.id, exercise, 'H2O')).statusCode).toBe(201);
    }
    const first = await call(admin, 'GET', '/authoring/reports?limit=1');
    expect(first.statusCode).toBe(200);
    const page = first.json<AnswerReportPage>();
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).not.toBeNull();
    const second = (
      await call(admin, 'GET', `/authoring/reports?limit=1&cursor=${page.nextCursor}`)
    ).json<AnswerReportPage>();
    expect(second.items).toHaveLength(1);
    expect(second.items[0]!.id).not.toBe(page.items[0]!.id);
    expect(second.nextCursor).toBeNull();
    // 'nope' in base64url: not a number.
    expect((await call(admin, 'GET', '/authoring/reports?cursor=bm9wZQ')).statusCode).toBe(400);
  });

  it('accepts a report on a generated exercise by pinning it with the answer added', async () => {
    const admin = await signIn('admin', 'admin');
    const learner = await signIn('learner');
    const second = await signIn('second');
    const session = await startLesson(learner);
    const exercise = generatedTyped(session);
    const first = (await report(learner, session.id, exercise, 'H2O')).json();
    const secondSession = await startLesson(second);
    const other = (await report(second, secondSession.id, exercise, 'aqua')).json();

    const [open] = await inbox(admin);
    expect(open).toMatchObject({
      id: first.id,
      exerciseType: 'typed_answer',
      givenAnswer: 'H2O',
      exerciseId: null,
      currentAccept: null,
      lessonId,
      courseTitle: 'Japanese',
      plugin: 'ja',
      reporter: 'learner',
      resolvedAt: null,
    });

    const response = await call(admin, 'POST', `/authoring/reports/${first.id}/accept`, {});
    expect(response.statusCode).toBe(200);
    const accepted = response.json<AnswerReport>();
    expect(accepted).toMatchObject({ status: 'accepted', currentAccept: ['water', 'H2O'] });
    expect(accepted.resolvedAt).not.toBeNull();

    // Pinned into the lesson it was played in, with the answer on its accept list (with tiles).
    const pinned = await sql<{ id: number; lesson_id: number; origin: string; payload: never }>(
      `SELECT id, lesson_id, origin, payload FROM exercises WHERE id = $1`,
      [accepted.exerciseId],
    );
    expect(pinned).toEqual([expect.objectContaining({ lesson_id: lessonId, origin: 'pinned' })]);
    const accept = (pinned[0]!.payload as { accept: { text: string; tiles: unknown[] }[] }).accept;
    // An English answer gets no tiles, like the generated ones. #251: marked as report-accepted.
    expect(accept).toEqual([
      { text: 'water', tiles: [] },
      { text: 'H2O', tiles: [], source: 'report' },
    ]);

    // The other open report of the same exercise now points at the pinned one, so accepting it
    // extends that exercise instead of pinning a second copy.
    const [still] = await inbox(admin);
    expect(still).toMatchObject({ id: other.id, exerciseId: accepted.exerciseId });
    expect(
      (await call(admin, 'POST', `/authoring/reports/${other.id}/accept`, {})).json(),
    ).toMatchObject({ status: 'accepted', currentAccept: ['water', 'H2O', 'aqua'] });
    expect(await sql(`SELECT id FROM exercises WHERE origin = 'pinned'`)).toHaveLength(1);

    // A new session plays the pinned copy once, in place of its generated original.
    await sql(`DELETE FROM lesson_sessions`);
    const next = await startLesson(learner);
    const typed = next.exercises.filter((e) => e.payload.prompt === exercise.payload.prompt);
    expect(typed).toHaveLength(1);
    expect((typed[0]!.payload.accept as { text: string }[]).map((a) => a.text)).toEqual([
      'water',
      'H2O',
      'aqua',
    ]);
    expect(await inbox(admin)).toEqual([]);
    expect((await inbox(admin, 'accepted')).map((r) => r.id)).toEqual([first.id, other.id]);
  });

  it('keeps an edited pin tied to its generated original in lessons and reports (#254)', async () => {
    const admin = await signIn('admin', 'admin');
    const learner = await signIn('learner');
    const second = await signIn('second');
    const session = await startLesson(learner);
    const exercise = generatedTyped(session);
    // A session built before the pin, which still holds the generated original.
    const older = await startLesson(second);
    const filed = (await report(learner, session.id, exercise, 'H2O')).json();
    const { exerciseId } = (
      await call(admin, 'POST', `/authoring/reports/${filed.id}/accept`, {})
    ).json<AnswerReport>();
    // The pin records the generated original it was made from, without its accept list.
    const question = { ...exercise.payload };
    delete question.accept;
    expect(await sql(`SELECT original_payload FROM exercises WHERE id = $1`, [exerciseId])).toEqual(
      [{ original_payload: question }],
    );

    // The author fixes the pin's prompt.
    const [row] = await sql<{ payload: Record<string, unknown> }>(
      `SELECT payload FROM exercises WHERE id = $1`,
      [exerciseId],
    );
    const edited = { ...row!.payload, prompt: 'What does mizu mean?' };
    const patched = await call(admin, 'PATCH', `/authoring/exercises/${exerciseId}`, {
      payload: edited,
    });
    expect(patched.statusCode).toBe(200);

    // A new session serves the edited pin once, and never its generated original next to it.
    await sql(`DELETE FROM lesson_sessions WHERE id = $1`, [session.id]);
    const next = await startLesson(learner);
    const base = next.exercises.filter(
      (e) => e.type === 'typed_answer' && e.payload.answerLanguage === 'base',
    );
    expect(base.map((e) => e.payload.prompt)).toEqual(['What does mizu mean?']);

    // A report filed on the original from an older session extends the edited pin, not a new one.
    const again = (await report(second, older.id, exercise, 'aqua')).json();
    expect((await inbox(admin)).find((r) => r.id === again.id)).toMatchObject({ exerciseId });
    expect(await sql(`SELECT id FROM exercises WHERE origin = 'pinned'`)).toHaveLength(1);
  });

  it('accepts a report on a stored exercise into its accept list', async () => {
    const admin = await signIn('admin', 'admin');
    const learner = await signIn('learner');
    const session = await startLesson(learner);
    const authored = session.exercises.find((e) => e.payload.prompt === AUTHORED.prompt)!;
    const filed = (await report(learner, session.id, authored, 'お水')).json();
    expect((await inbox(admin))[0]).toMatchObject({
      exerciseId: authoredId,
      currentAccept: ['みず'],
    });

    const accepted = (
      await call(admin, 'POST', `/authoring/reports/${filed.id}/accept`, {})
    ).json();
    expect(accepted).toMatchObject({ exerciseId: authoredId, currentAccept: ['みず', 'お水'] });
    const [row] = await sql<{ payload: { accept: { text: string; tiles: object[] }[] } }>(
      `SELECT payload FROM exercises WHERE id = $1`,
      [authoredId],
    );
    // The new answer is segmented into tiles, as the lesson editor does (DR-12), and marked as
    // report-accepted so a pack re-import keeps it (#251); the pack's own answer is not.
    expect(row!.payload.accept[1]!.tiles.length).toBeGreaterThan(0);
    expect(row!.payload.accept.map((a) => (a as { source?: string }).source)).toEqual([
      undefined,
      'report',
    ]);
    expect(await sql(`SELECT id FROM exercises WHERE origin = 'pinned'`)).toEqual([]);
    // Resolved reports cannot be resolved again.
    expect(
      (await call(admin, 'POST', `/authoring/reports/${filed.id}/accept`, {})).statusCode,
    ).toBe(409);
    expect(
      (await call(admin, 'POST', `/authoring/reports/${filed.id}/dismiss`, {})).statusCode,
    ).toBe(409);
    expect((await call(admin, 'POST', `/authoring/reports/999999/accept`, {})).statusCode).toBe(
      404,
    );
  });

  it('dismisses a report and leaves the exercise as it was', async () => {
    const admin = await signIn('admin', 'admin');
    const learner = await signIn('learner');
    const session = await startLesson(learner);
    const authored = session.exercises.find((e) => e.payload.prompt === AUTHORED.prompt)!;
    const filed = (await report(learner, session.id, authored, 'みずみず')).json();

    const response = await call(admin, 'POST', `/authoring/reports/${filed.id}/dismiss`, {});
    expect(response.json()).toMatchObject({ status: 'dismissed', currentAccept: ['みず'] });
    const [row] = await sql<{ payload: object }>(`SELECT payload FROM exercises WHERE id = $1`, [
      authoredId,
    ]);
    expect(row!.payload).toEqual(AUTHORED);
    const [resolved] = await sql<{ resolved_by: number }>(
      `SELECT resolved_by FROM answer_reports WHERE id = $1`,
      [filed.id],
    );
    const [adminRow] = await sql(`SELECT id FROM users WHERE username = 'admin'`);
    expect(resolved!.resolved_by).toBe(adminRow!.id);
    expect(await inbox(admin)).toEqual([]);
    expect((await inbox(admin, 'dismissed')).map((r) => r.id)).toEqual([filed.id]);
  });

  it('links a report from a session built before the author extended the exercise', async () => {
    const learner = await signIn('learner');
    const session = await startLesson(learner);
    const authored = session.exercises.find((e) => e.payload.prompt === AUTHORED.prompt)!;
    await sql(`UPDATE exercises SET payload = $2 WHERE id = $1`, [
      authoredId,
      { ...AUTHORED, accept: [...AUTHORED.accept, { text: '水', tiles: [] }] },
    ]);
    expect((await report(learner, session.id, authored, 'お水')).statusCode).toBe(201);
    expect(await reportRows()).toEqual([
      { exercise_id: authoredId, item_id: null, lesson_id: lessonId },
    ]);
  });

  it('pins one copy when two reports of a generated exercise are accepted at once', async () => {
    const admin = await signIn('admin', 'admin');
    const learner = await signIn('learner');
    const second = await signIn('second');
    const session = await startLesson(learner);
    const exercise = generatedTyped(session);
    const first = (await report(learner, session.id, exercise, 'H2O')).json();
    const other = (await report(second, (await startLesson(second)).id, exercise, 'aqua')).json();
    // Not yet linked: the race is between two pins.
    await sql(`UPDATE answer_reports SET exercise_id = NULL`);

    const responses = await Promise.all(
      [first.id, other.id].map((id) => call(admin, 'POST', `/authoring/reports/${id}/accept`, {})),
    );
    expect(responses.map((r) => r.statusCode)).toEqual([200, 200]);
    const pins = await sql<{ payload: { accept: { text: string }[] } }>(
      `SELECT payload FROM exercises WHERE origin = 'pinned'`,
    );
    expect(pins).toHaveLength(1);
    expect(pins[0]!.payload.accept.map((a) => a.text).sort()).toEqual(['H2O', 'aqua', 'water']);
  });

  it('does not add an answer the grader already takes', async () => {
    const admin = await signIn('admin', 'admin');
    const learner = await signIn('learner');
    const second = await signIn('second');
    const session = await startLesson(learner);
    const exercise = generatedTyped(session);
    const first = (await report(learner, session.id, exercise, 'H2O')).json();
    const other = (await report(second, (await startLesson(second)).id, exercise, 'h2o')).json();
    await call(admin, 'POST', `/authoring/reports/${first.id}/accept`, {});
    const accepted = (
      await call(admin, 'POST', `/authoring/reports/${other.id}/accept`, {})
    ).json<AnswerReport>();
    expect(accepted).toMatchObject({ status: 'accepted', currentAccept: ['water', 'H2O'] });
  });

  it('keeps a review pin and a lesson pin of the same question apart', async () => {
    const admin = await signIn('admin', 'admin');
    const learner = await signIn('learner');
    const session = await startLesson(learner);
    const exercise = generatedTyped(session);
    const lessonReport = (await report(learner, session.id, exercise, 'H2O')).json();
    const reviewReport = await reviewReportOf(learner, exercise, 'aqua');

    // Accepting the review report pins at item level and leaves the lesson report alone.
    await call(admin, 'POST', `/authoring/reports/${reviewReport}/accept`, {});
    expect(await reportRows()).toEqual([
      { exercise_id: null, item_id: null, lesson_id: lessonId },
      { exercise_id: expect.any(Number), item_id: itemId, lesson_id: null },
    ]);
    const lessonAccepted = (
      await call(admin, 'POST', `/authoring/reports/${lessonReport.id}/accept`, {})
    ).json<AnswerReport>();
    expect(lessonAccepted.currentAccept).toEqual(['water', 'H2O']);
    expect(
      await sql(
        `SELECT lesson_id, item_id FROM exercises WHERE origin = 'pinned' ORDER BY lesson_id`,
      ),
    ).toEqual([
      { lesson_id: lessonId, item_id: null },
      { lesson_id: null, item_id: itemId },
    ]);
  });

  it('extends the pin of a single-item lesson for a review report, as reviews serve it (#255)', async () => {
    const admin = await signIn('admin', 'admin');
    const learner = await signIn('learner');
    const session = await startLesson(learner);
    const exercise = generatedTyped(session);
    const lessonReport = (await report(learner, session.id, exercise, 'H2O')).json();
    const { exerciseId } = (
      await call(admin, 'POST', `/authoring/reports/${lessonReport.id}/accept`, {})
    ).json<AnswerReport>();

    // The lesson now teaches only the first item (a session needs two to start), so reviews serve
    // its pin. A review built before the pin served the generated original; its report goes to
    // the pin.
    await sql(`DELETE FROM lesson_items WHERE lesson_id = $1 AND item_id <> $2`, [
      lessonId,
      itemId,
    ]);
    const reviewReport = await reviewReportOf(learner, exercise, 'aqua');
    const accepted = (
      await call(admin, 'POST', `/authoring/reports/${reviewReport}/accept`, {})
    ).json<AnswerReport>();
    expect(accepted).toMatchObject({ exerciseId, currentAccept: ['water', 'H2O', 'aqua'] });
    expect(await sql(`SELECT id FROM exercises WHERE origin = 'pinned'`)).toEqual([
      { id: exerciseId },
    ]);
  });

  /** Files a report from a review session holding `exercise` for the first item; its id. */
  async function reviewReportOf(who: Who, exercise: SessionExercise, answer: string) {
    const [user] = await sql(`SELECT id FROM users WHERE username = 'learner'`);
    const [course] = await sql(`SELECT id FROM courses`);
    const [session] = await sql(
      `INSERT INTO review_sessions (user_id, state, expires_at)
       VALUES ($1, $2, now() + interval '1 day') RETURNING id`,
      [
        user!.id,
        {
          exercises: [
            {
              type: exercise.type,
              payload: exercise.payload,
              itemId,
              facet: 'meaning',
              plugin: 'ja',
              courseId: course!.id,
              correct: null,
              retry: false,
            },
          ],
        },
      ],
    );
    const filed = await call(who, 'POST', '/answer-reports', {
      session: { kind: 'review', id: session!.id },
      exercise: { type: exercise.type, payload: exercise.payload },
      answer,
    });
    expect(filed.statusCode).toBe(201);
    return filed.json<{ id: number }>().id;
  }

  it('pins a reported review exercise at item level when accepted', async () => {
    const admin = await signIn('admin', 'admin');
    const learner = await signIn('learner');
    const [user] = await sql(`SELECT id FROM users WHERE username = 'learner'`);
    const [course] = await sql(`SELECT id FROM courses`);
    const exercise = {
      type: 'typed_answer',
      payload: {
        prompt: 'Meaning of mizu',
        answerLanguage: 'base',
        accept: [{ text: 'water', tiles: [] }],
      },
    };
    const [session] = await sql(
      `INSERT INTO review_sessions (user_id, state, expires_at)
       VALUES ($1, $2, now() + interval '1 day') RETURNING id`,
      [
        user!.id,
        {
          exercises: [
            {
              ...exercise,
              itemId,
              facet: 'meaning',
              plugin: 'ja',
              courseId: course!.id,
              correct: null,
              retry: false,
            },
          ],
        },
      ],
    );
    const filed = await call(learner, 'POST', '/answer-reports', {
      session: { kind: 'review', id: session!.id },
      exercise,
      answer: 'H2O',
    });
    expect(filed.statusCode).toBe(201);
    expect(await reportRows()).toEqual([{ exercise_id: null, item_id: itemId, lesson_id: null }]);

    const accepted = (
      await call(admin, 'POST', `/authoring/reports/${filed.json().id}/accept`, {})
    ).json<AnswerReport>();
    expect(accepted.currentAccept).toEqual(['water', 'H2O']);
    expect(
      await sql(`SELECT item_id, lesson_id, origin FROM exercises WHERE id = $1`, [
        accepted.exerciseId,
      ]),
    ).toEqual([{ item_id: itemId, lesson_id: null, origin: 'pinned' }]);
  });
});
