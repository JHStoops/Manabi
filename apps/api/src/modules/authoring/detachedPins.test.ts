import type { FastifyInstance } from 'fastify';
import type { ItemExercises, LessonEditor } from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedCourse, seedItems, seedLesson, seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';

// API tests for detached pins (#286): FR-229, SDD section 6. A sentence pin is detached when its
// sentence is archived or no longer uses its item; no other exercise is ever marked.

const PASSWORD = 'correct horse battery';

describeWithDb('detached pins in authoring API', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;
  let admin: object;
  let lessonId: number;
  let water: number;
  let dog: number;
  let sentenceId: number;

  const sql = <R extends object = { id: number }>(text: string, params: unknown[] = []) =>
    query<R>(pool(), text, params);

  beforeEach(async () => {
    current = await testApp({ pool: pool() });
    app = current.app;
    await seedUser(pool(), {
      username: 'admin',
      role: 'admin',
      passwordHash: await hashPassword(PASSWORD),
    });
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: 'admin', password: PASSWORD },
    });
    admin = {
      cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
      headers: { origin: 'http://localhost:3000' },
    };
    const courseId = await seedCourse(pool());
    ({ lessonId } = await seedLesson(pool(), courseId));
    [water, dog] = (await seedItems(pool(), courseId, 2)) as [number, number];
    const [row] = await sql(
      `INSERT INTO sentences (course_id, text, tokens, translation, vocab_level_code)
       VALUES ($1, '水を飲む。', '[]', 'I drink water.', 'N5') RETURNING id`,
      [courseId],
    );
    sentenceId = row!.id;
    await sql(`INSERT INTO sentence_items (sentence_id, item_id) VALUES ($1, $2), ($1, $3)`, [
      sentenceId,
      water,
      dog,
    ]);
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  /** A generated fill the blank of 水's sentence, as accepting a report pins it (#254). */
  const blank = (accept: string[]) => ({
    prompt: 'I drink water.',
    before: '',
    after: 'を飲む。',
    accept: accept.map((text) => ({ text, tiles: [] })),
    sentenceId,
    itemId: water,
  });
  const pin = async (owner: 'lesson_id' | 'item_id', type: string, payload: object) =>
    (
      await sql(
        `INSERT INTO exercises (${owner}, type, payload, origin, original_payload)
         VALUES ($1, $2, $3, 'pinned', $3::jsonb - 'accept') RETURNING id`,
        [owner === 'lesson_id' ? lessonId : water, type, payload],
      )
    )[0]!.id;

  async function marks(): Promise<boolean[]> {
    const get = (url: string) =>
      app.inject({ method: 'GET', url: `/api/v1${url}`, ...admin }).then((r) => r.json<object>());
    const lesson = (await get(`/authoring/lessons/${lessonId}/editor`)) as LessonEditor;
    const item = (await get(`/authoring/items/${water}/exercises`)) as ItemExercises;
    return [...lesson.exercises, ...item.exercises].map((e) => e.detached);
  }

  it('marks sentence pins once their sentence is archived, and nothing else', async () => {
    await pin('lesson_id', 'fill_blank', blank(['みず', 'お水']));
    await pin('item_id', 'fill_blank', blank(['みず', 'お水']));
    // A written-form typed answer pin (owner decision on #286) and an authored exercise.
    await pin('lesson_id', 'typed_answer', {
      prompt: 'Which word means “water”?',
      answerLanguage: 'target',
      accept: [{ text: '水', tiles: [] }],
    });
    await sql(
      `INSERT INTO exercises (lesson_id, type, payload, origin) VALUES ($1, 'fill_blank', $2, 'authored')`,
      [lessonId, { ...blank(['水']), sentenceId: 999999 }],
    );
    expect(await marks()).toEqual([false, false, false, false]);
    // An edit to the sentence's text keeps it tied: it still uses 水.
    await sql(`UPDATE sentences SET text = '水を飲みます。' WHERE id = $1`, [sentenceId]);
    expect(await marks()).toEqual([false, false, false, false]);
    await sql(`UPDATE sentences SET archived_at = now() WHERE id = $1`, [sentenceId]);
    expect(await marks()).toEqual([true, false, false, true]);
  });

  it('marks a sentence pin once its sentence is retiled without its item', async () => {
    await pin('lesson_id', 'fill_blank', blank(['みず']));
    await sql(`DELETE FROM sentence_items WHERE sentence_id = $1 AND item_id = $2`, [
      sentenceId,
      dog,
    ]);
    expect(await marks()).toEqual([false]);
    await sql(`DELETE FROM sentence_items WHERE sentence_id = $1 AND item_id = $2`, [
      sentenceId,
      water,
    ]);
    expect(await marks()).toEqual([true]);
  });

  it('marks a pin by its recorded original, not its edited payload', async () => {
    const id = await pin('lesson_id', 'fill_blank', blank(['みず']));
    await sql(`UPDATE exercises SET payload = payload || '{"sentenceId": 999999}' WHERE id = $1`, [
      id,
    ]);
    expect(await marks()).toEqual([false]);
  });
});
