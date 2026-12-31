import type { FastifyInstance } from 'fastify';
import type {
  ExerciseGenerator,
  ExerciseWrite,
  LanguagePlugin,
  LessonEditor,
  LessonPreview,
} from '@manabi/core';
import type * as Core from '@manabi/core';
import type * as LangJa from '@manabi/lang-ja';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedCourse, seedItems, seedLesson, seedUser } from '../../test/fixtures';
import { sessionOf } from '../../test/session';
import { hashPassword } from '../auth/passwords';

// API tests for the lesson editor (issue #43): FR-223, FR-224, FR-237, FR-238.

// Japanese, with a choice generator that makes 9 exercises per item, so a preview has enough.
jest.mock('../../plugins', () => {
  const core = jest.requireActual<typeof Core>('@manabi/core');
  const { japanese } = jest.requireActual<typeof LangJa>('@manabi/lang-ja');
  const choice: ExerciseGenerator = (item) =>
    Array.from({ length: 9 }, (_, variant) => ({
      type: 'choice',
      payload: { prompt: item.key, variant },
    }));
  const ja: LanguagePlugin = { ...japanese, generators: { choice } };
  return { languagePlugins: core.createLanguagePluginRegistry([ja]) };
});

const PASSWORD = 'correct horse battery';

const typedAnswer = (accept: object[]) => ({
  prompt: 'water',
  answerLanguage: 'target',
  accept,
});

describeWithDb('lesson editor API', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;
  let admin: object;
  let courseId: number;
  let lessonId: number;
  let itemIds: number[];

  beforeEach(async () => {
    current = await testApp({ pool: pool() });
    app = current.app;
    await seedUser(pool(), {
      username: 'admin',
      role: 'admin',
      passwordHash: await hashPassword(PASSWORD),
    });
    admin = await sessionOf(app, 'admin', PASSWORD);
    courseId = await seedCourse(pool());
    ({ lessonId } = await seedLesson(pool(), courseId));
    itemIds = await seedItems(pool(), courseId, 3);
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  function call(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    payload?: object,
  ) {
    return app.inject({ method, url: `/api/v1${url}`, payload, ...admin });
  }

  async function ok<T>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    payload?: object,
  ): Promise<T> {
    const response = await call(method, url, payload);
    expect([response.statusCode, response.statusCode < 300 || response.json()]).toEqual([
      method === 'POST' && url === '/authoring/exercises' ? 201 : 200,
      true,
    ]);
    return response.json<T>();
  }

  const count = async (table: string) =>
    (await query<{ n: number }>(pool(), `SELECT count(*)::int AS n FROM ${table}`))[0]!.n;

  it('sets the new items in order and rejects unknown ones', async () => {
    const editor = await ok<LessonEditor>('PUT', `/authoring/lessons/${lessonId}/items`, {
      itemIds: [itemIds[2], itemIds[0]],
    });
    expect(editor.items.map((i) => i.id)).toEqual([itemIds[2], itemIds[0]]);

    const unknown = await call('PUT', `/authoring/lessons/${lessonId}/items`, {
      itemIds: [999999],
    });
    expect(unknown.statusCode).toBe(400);
  });

  it('sets refresher items taught in earlier lessons and shows them in the preview (FR-041, #270)', async () => {
    const [l2] = await query<{ id: number }>(
      pool(),
      `INSERT INTO lessons (unit_id, key, position, type, title)
       SELECT unit_id, 'ja-en:n5:u1:l2', 1, 'vocabulary', 'Lesson 2' FROM lessons WHERE id = $1
       RETURNING id`,
      [lessonId],
    );
    await ok('PUT', `/authoring/lessons/${lessonId}/items`, { itemIds: [itemIds[0]] });
    await ok('PUT', `/authoring/lessons/${l2!.id}/items`, {
      itemIds: [itemIds[1], itemIds[2]],
    });

    const editor = await ok<LessonEditor>('PUT', `/authoring/lessons/${l2!.id}/refreshers`, {
      itemIds: [itemIds[0]],
    });
    expect(editor.refreshers.map((i) => i.id)).toEqual([itemIds[0]]);
    // The new items are unchanged: a refresher is not taught here.
    expect(editor.items.map((i) => i.id)).toEqual([itemIds[1], itemIds[2]]);
    expect(
      (await ok<LessonEditor>('GET', `/authoring/lessons/${l2!.id}/editor`)).refreshers,
    ).toEqual(editor.refreshers);

    // The lesson's own item, and an item of the first lesson for the first lesson, are refused.
    for (const [id, itemId] of [
      [l2!.id, itemIds[2]],
      [lessonId, itemIds[0]],
    ]) {
      const refused = await call('PUT', `/authoring/lessons/${id}/refreshers`, {
        itemIds: [itemId],
      });
      expect([refused.statusCode, refused.json().error.code]).toEqual([400, 'validation_failed']);
    }
    expect(
      (await call('PUT', `/authoring/lessons/${l2!.id}/refreshers`, { itemIds: [1, 1] }))
        .statusCode,
    ).toBe(400);

    // Once the first lesson is published, the preview shows the refreshers, upfront: no
    // generated exercise names an item.
    await query(pool(), `UPDATE units SET status = 'published'`);
    await query(pool(), `UPDATE lessons SET status = 'published' WHERE id = $1`, [lessonId]);
    const preview = await ok<LessonPreview>('POST', `/authoring/lessons/${l2!.id}/preview`, {});
    expect(preview.teachingCards.map((c) => [c.item.id, c.refresher, c.before])).toEqual([
      [itemIds[1], false, 0],
      [itemIds[2], false, 0],
      [itemIds[0], true, 0],
    ]);

    // Clearing them leaves none.
    const cleared = await ok<LessonEditor>('PUT', `/authoring/lessons/${l2!.id}/refreshers`, {
      itemIds: [],
    });
    expect(cleared.refreshers).toEqual([]);
  });

  it('accepts only refreshers an earlier active lesson on the path teaches (FR-048, #270)', async () => {
    // A second section (N4) before the seeded N5 one, with a lesson teaching item 0, and a lesson
    // after the seeded one teaching item 1.
    await query(pool(), `UPDATE sections SET position = 1`);
    const [n4] = await query<{ id: number }>(
      pool(),
      `WITH s AS (
         INSERT INTO sections (course_id, key, position, title, level_code)
         VALUES ($1, 'ja-en:kana', 0, 'Kana', 'kana') RETURNING id
       ), u AS (
         INSERT INTO units (section_id, key, position, title) SELECT id, 'ja-en:kana:u', 0, 'U' FROM s
         RETURNING id
       )
       INSERT INTO lessons (unit_id, key, position, type, title)
       SELECT id, 'ja-en:kana:u:l', 0, 'kana', 'Kana' FROM u RETURNING id`,
      [courseId],
    );
    const [later] = await query<{ id: number }>(
      pool(),
      `INSERT INTO lessons (unit_id, key, position, type, title)
       SELECT unit_id, 'ja-en:n5:u1:l2', 1, 'vocabulary', 'Lesson 2' FROM lessons WHERE id = $1
       RETURNING id`,
      [lessonId],
    );
    await ok('PUT', `/authoring/lessons/${n4!.id}/items`, { itemIds: [itemIds[0]] });
    await ok('PUT', `/authoring/lessons/${later!.id}/items`, { itemIds: [itemIds[1]] });

    // An earlier section's draft lesson counts; a later lesson's item does not, and is named.
    expect(
      (
        await ok<LessonEditor>('PUT', `/authoring/lessons/${lessonId}/refreshers`, {
          itemIds: [itemIds[0]],
        })
      ).refreshers.map((i) => i.id),
    ).toEqual([itemIds[0]]);
    const refused = await call('PUT', `/authoring/lessons/${lessonId}/refreshers`, {
      itemIds: [itemIds[0], itemIds[1]],
    });
    expect(refused.statusCode).toBe(400);
    expect(refused.json().error).toMatchObject({
      message: expect.stringContaining('Not taught in an earlier lesson: ja:'),
      details: [{ path: ['itemIds', 1] }],
    });

    // Once the earlier lesson is archived, its item no longer counts.
    await query(pool(), `UPDATE lessons SET archived_at = now() WHERE id = $1`, [n4!.id]);
    expect(
      (await call('PUT', `/authoring/lessons/${lessonId}/refreshers`, { itemIds: [itemIds[0]] }))
        .statusCode,
    ).toBe(400);
  });

  it('keeps refresher items apart in the schema (migration 0016)', async () => {
    const insert = (lesson: number, item: number, position: number) =>
      query(
        pool(),
        `INSERT INTO lesson_refresher_items (lesson_id, item_id, position) VALUES ($1, $2, $3)`,
        [lesson, item, position],
      );
    await insert(lessonId, itemIds[0]!, 0);
    // One row per item, one item per position, positions from 0, known items only.
    await expect(insert(lessonId, itemIds[0]!, 1)).rejects.toMatchObject({ code: '23505' });
    await expect(insert(lessonId, itemIds[1]!, 0)).rejects.toMatchObject({ code: '23505' });
    await expect(insert(lessonId, itemIds[1]!, -1)).rejects.toMatchObject({ code: '23514' });
    await expect(insert(lessonId, 999_999, 1)).rejects.toMatchObject({ code: '23503' });
    // Not a taught item, and gone with its lesson.
    expect(await count('lesson_items')).toBe(0);
    await query(pool(), `DELETE FROM lessons WHERE id = $1`, [lessonId]);
    expect(await count('lesson_refresher_items')).toBe(0);
  });

  it('rejects a payload its exercise type does not accept, per type', async () => {
    const bad: [string, object][] = [
      ['typed_answer', { prompt: 'water', accept: [{ text: '水' }] }],
      ['choice', { prompt: 'water', options: [{ text: 'a' }], correct: 0 }],
      ['word_bank', { prompt: 'water', answer: { text: '水' }, distractors: 'x' }],
      ['fill_blank', { prompt: 'p', before: 'a', after: 'b', accept: [] }],
    ];
    for (const [type, payload] of bad) {
      const response = await call('POST', '/authoring/exercises', {
        lessonId,
        type,
        origin: 'authored',
        payload,
      });
      expect([type, response.statusCode, response.json().error.code]).toEqual([
        type,
        400,
        'validation_failed',
      ]);
    }
    const unknownType = await call('POST', '/authoring/exercises', {
      lessonId,
      type: 'no_such_type',
      origin: 'authored',
      payload: {},
    });
    expect(unknownType.statusCode).toBe(400);
    expect(await count('exercises')).toBe(0);
  });

  it('refuses a key clash with a pack exercise and leaves no row behind', async () => {
    // An archived pack exercise keyed ex-2 takes id 1, so the next id would make ex-2 again.
    await query(
      pool(),
      `INSERT INTO exercises (lesson_id, key, type, origin, payload, archived_at)
       VALUES ($1, 'ex-2', 'choice', 'authored', '{}', now())`,
      [lessonId],
    );
    const response = await call('POST', '/authoring/exercises', {
      lessonId,
      type: 'typed_answer',
      origin: 'authored',
      payload: typedAnswer([{ text: '水', tiles: [] }]),
    });
    expect(response.statusCode).toBe(409);
    expect(await count('exercises')).toBe(1);
  });

  it('does not remove an exercise of an archived lesson', async () => {
    const { exercise } = await ok<ExerciseWrite>('POST', '/authoring/exercises', {
      lessonId,
      type: 'typed_answer',
      origin: 'authored',
      payload: typedAnswer([{ text: '水', tiles: [] }]),
    });
    await query(pool(), `UPDATE lessons SET archived_at = now() WHERE id = $1`, [lessonId]);
    expect((await call('DELETE', `/authoring/exercises/${exercise.id}`)).statusCode).toBe(404);
    expect(await count('exercises')).toBe(1);
  });

  it('stores a pinned exercise with origin pinned and removes it', async () => {
    const payload = {
      prompt: 'water',
      options: ['a', 'b', 'c', 'd'].map((text) => ({ text })),
      correct: 1,
    };
    const { exercise } = await ok<ExerciseWrite>('POST', '/authoring/exercises', {
      lessonId,
      type: 'choice',
      origin: 'pinned',
      payload,
    });
    expect(exercise).toMatchObject({ type: 'choice', origin: 'pinned', payload });
    const [row] = await query<{ origin: string; key: string; original_payload: unknown }>(
      pool(),
      `SELECT origin, key, original_payload FROM exercises WHERE id = $1`,
      [exercise.id],
    );
    // #254: the pin records the generated payload it was made from.
    expect(row).toEqual({ origin: 'pinned', key: `ex-${exercise.id}`, original_payload: payload });

    const editor = await ok<LessonEditor>('DELETE', `/authoring/exercises/${exercise.id}`);
    expect(editor.exercises).toEqual([]);
    expect(await count('exercises')).toBe(0);
  });

  it('records the generated payload a pin was made from, before the author edited it (#254)', async () => {
    const original = {
      prompt: 'water',
      options: ['a', 'b', 'c', 'd'].map((text) => ({ text })),
      correct: 1,
    };
    const payload = { ...original, prompt: 'Which one is water?' };
    const { exercise } = await ok<ExerciseWrite>('POST', '/authoring/exercises', {
      lessonId,
      type: 'choice',
      origin: 'pinned',
      payload,
      original,
    });
    expect(exercise.payload).toEqual(payload);
    const [row] = await query<{ original_payload: unknown }>(
      pool(),
      `SELECT original_payload FROM exercises WHERE id = $1`,
      [exercise.id],
    );
    expect(row).toEqual({ original_payload: original });
  });

  it('segments authored answer text on save and keeps edited tiles', async () => {
    // EX-04 typed answer: the accept list comes without tiles.
    const created = await ok<ExerciseWrite>('POST', '/authoring/exercises', {
      lessonId,
      type: 'typed_answer',
      origin: 'authored',
      payload: typedAnswer([{ text: '水を飲む', tiles: [] }]),
    });
    const tiles = (created.exercise.payload.accept as { tiles: { surface: string }[] }[])[0]!.tiles;
    expect(tiles.map((t) => t.surface)).toEqual(['水', 'を', '飲む']);

    // The author joins two tiles; a re-save keeps them.
    const edited = [{ surface: '水を', base: '水を', reading: 'みずを' }, tiles[2]];
    const id = created.exercise.id;
    const saved = await ok<ExerciseWrite>('PATCH', `/authoring/exercises/${id}`, {
      payload: typedAnswer([{ text: '水を飲む', tiles: edited }]),
    });
    expect(saved.exercise.payload.accept).toEqual([{ text: '水を飲む', tiles: edited }]);

    // Only re-segment replaces them.
    const resegmented = await ok<ExerciseWrite>('PATCH', `/authoring/exercises/${id}`, {
      payload: typedAnswer([{ text: '水を飲む', tiles: edited }]),
      resegment: true,
    });
    expect(resegmented.exercise.payload.accept).toEqual([{ text: '水を飲む', tiles }]);
  });

  it.each([
    ['fill_blank', { prompt: 'I drink water', before: '水', after: '飲む' }, 'を'],
    ['conjugate', { prompt: 'Te-form', word: '飲む' }, '飲んで'],
  ])('segments the accept list of %s', async (type, rest, text) => {
    const { exercise } = await ok<ExerciseWrite>('POST', '/authoring/exercises', {
      lessonId,
      type,
      origin: 'authored',
      payload: { ...rest, accept: [{ text }] },
    });
    const [answer] = exercise.payload.accept as { text: string; tiles: object[] }[];
    expect(answer!.tiles.length).toBeGreaterThan(0);
  });

  it('segments a hand-written word bank answer and accepts its tile order', async () => {
    const { exercise } = await ok<ExerciseWrite>('POST', '/authoring/exercises', {
      lessonId,
      type: 'word_bank',
      origin: 'authored',
      payload: { prompt: 'I drink water', answer: { text: '水を飲む' }, distractors: [] },
    });
    const { answer, acceptedOrders } = exercise.payload as {
      answer: { tiles: { surface: string }[] };
      acceptedOrders: number[][];
    };
    expect(answer.tiles.map((t) => t.surface)).toEqual(['水', 'を', '飲む']);
    expect(acceptedOrders).toEqual([[0, 1, 2]]);
  });

  it('warns about blocked words in answer text', async () => {
    await query(pool(), `INSERT INTO blocked_words (lang, word) VALUES ('ja', '飲む')`);
    const { blockedWords } = await ok<ExerciseWrite>('POST', '/authoring/exercises', {
      lessonId,
      type: 'typed_answer',
      origin: 'authored',
      payload: typedAnswer([{ text: '水を飲んだ' }]),
    });
    expect(blockedWords).toEqual(['飲む']);

    const clean = await ok<ExerciseWrite>('POST', '/authoring/exercises', {
      lessonId,
      type: 'typed_answer',
      origin: 'authored',
      payload: typedAnswer([{ text: '水' }]),
    });
    expect(clean.blockedWords).toEqual([]);
  });

  it('previews a draft lesson without writing progress, sessions or XP', async () => {
    await ok('PUT', `/authoring/lessons/${lessonId}/items`, { itemIds: itemIds.slice(0, 2) });
    const generated = await ok<{ exercises: unknown[] }>(
      'GET',
      `/authoring/lessons/${lessonId}/generated`,
    );
    expect(generated.exercises).toHaveLength(15);
    // FR-144: no random wrong words, which a pin would store.
    expect(JSON.stringify(generated.exercises)).not.toContain('wrongWords');

    // Also in a flow lesson (kanji), which generates through the other path.
    await query(pool(), `UPDATE lessons SET type = 'kanji' WHERE id = $1`, [lessonId]);
    const flow = await ok<{ exercises: unknown[] }>(
      'GET',
      `/authoring/lessons/${lessonId}/generated`,
    );
    expect(flow.exercises.length).toBeGreaterThan(0);
    expect(JSON.stringify(flow.exercises)).not.toContain('wrongWords');
    await query(pool(), `UPDATE lessons SET type = 'vocabulary' WHERE id = $1`, [lessonId]);

    const preview = await ok<LessonPreview>('POST', `/authoring/lessons/${lessonId}/preview`, {});
    expect(preview).toMatchObject({ lessonId, lessonTitle: 'Lesson 1', plugin: 'ja' });
    expect(preview.teachingCards.map((c) => c.item.id)).toEqual(itemIds.slice(0, 2));
    expect(preview.exercises.length).toBeGreaterThanOrEqual(10);
    for (const table of ['lesson_sessions', 'lesson_progress', 'xp_events', 'enrollments'])
      expect([table, await count(table)]).toEqual([table, 0]);
  });

  it('answers 404 for an unknown lesson or exercise and 403 for a learner', async () => {
    expect((await call('GET', '/authoring/lessons/999999/editor')).statusCode).toBe(404);
    expect((await call('DELETE', '/authoring/exercises/999999')).statusCode).toBe(404);

    await seedUser(pool(), { username: 'learner', passwordHash: await hashPassword(PASSWORD) });
    const { cookies } = await sessionOf(app, 'learner', PASSWORD);
    const learner = await app.inject({
      method: 'GET',
      url: `/api/v1/authoring/lessons/${lessonId}/editor`,
      cookies,
    });
    expect(learner.statusCode).toBe(403);
  });
});
