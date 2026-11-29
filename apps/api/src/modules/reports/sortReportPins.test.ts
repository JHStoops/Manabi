import type { FastifyInstance } from 'fastify';
import type { PinsToReview } from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';
import { sortReportPins } from './service';

// API tests for moving report pins to the new model (#305): FR-229, SDD section 6, with the real
// Japanese plugin. Pins made before #286 are rows migration 0017 left unsorted (needs_review null).

const PASSWORD = 'correct horse battery';
const LIFE = {
  written: '生',
  reading: 'せい',
  senses: [{ partsOfSpeech: ['n'], meanings: ['life'] }],
};

describeWithDb('sorting report pins (#305)', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;
  let lessonId: number;
  let life: number;
  let log: string[];

  const sql = <R extends object = { id: number }>(text: string, params: unknown[] = []) =>
    query<R>(pool(), text, params);
  const sort = () => sortReportPins(pool(), (m) => log.push(m));

  beforeEach(async () => {
    current = await testApp({ pool: pool() });
    app = current.app;
    log = [];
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
    const [item] = await sql(
      `INSERT INTO items (course_id, key, type, level_code, data)
       VALUES ($1, 'ja:word:生:せい', 'word', 'N5', $2) RETURNING id`,
      [course!.id, LIFE],
    );
    life = item!.id;
    await sql(`INSERT INTO lesson_items (lesson_id, item_id, position) VALUES ($1, $2, 0)`, [
      lessonId,
      life,
    ]);
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  /** A pin as it was before #286: unsorted, its original recorded without the accept list. */
  async function pin(
    owner: { lessonId: number } | { itemId: number },
    type: string,
    payload: object,
    original?: object,
  ) {
    const [row] = await sql(
      `INSERT INTO exercises (lesson_id, item_id, type, origin, payload, original_payload,
                              needs_review)
       VALUES ($1, $2, $3, 'pinned', $4, coalesce($5, $4::jsonb - 'accept'), NULL) RETURNING id`,
      [
        'lessonId' in owner ? owner.lessonId : null,
        'itemId' in owner ? owner.itemId : null,
        type,
        payload,
        original ?? null,
      ],
    );
    return row!.id;
  }

  const meaning = (accept: string[], prompt = 'What does 生 mean?') => ({
    prompt,
    answerLanguage: 'base',
    accept: accept.map((text, i) => ({ text, tiles: [], ...(i > 0 ? { source: 'report' } : {}) })),
  });
  const tile = { surface: '生', base: '生', reading: 'せい', itemId: 0 };
  const blank = (accept: string[]) => ({
    prompt: 'Life is short.',
    before: '',
    after: 'は短い。',
    accept: accept.map((text) => ({ text, tiles: [{ ...tile, itemId: life }] })),
  });
  const state = () =>
    sql<{ id: number; needs_review: boolean; archived_at: Date | null; original_payload: object }>(
      `SELECT id, needs_review, archived_at, original_payload FROM exercises ORDER BY id`,
    );
  const overrides = async () =>
    (await sql<{ overrides: object }>(`SELECT overrides FROM items WHERE id = $1`, [life]))[0]!
      .overrides;

  it('moves the answers of an unchanged isolated pin to the item and removes the pin', async () => {
    const id = await pin({ lessonId }, 'typed_answer', meaning(['life', 'raw', 'fresh']));
    // An item-level one whose report still refers to it is archived instead.
    const referred = await pin({ itemId: life }, 'typed_answer', meaning(['life', 'living']));
    await sql(
      `INSERT INTO answer_reports (exercise_id, item_id, exercise_type, exercise_payload,
                                   given_answer, status, resolved_at)
       VALUES ($1, $2, 'typed_answer', '{}', 'living', 'accepted', now())`,
      [referred, life],
    );
    await sort();
    expect(await overrides()).toEqual({ alsoAccepted: { meaning: ['raw', 'fresh', 'living'] } });
    const rows = await state();
    expect(rows.map((r) => r.id)).toEqual([referred]);
    expect(rows[0]).toMatchObject({ needs_review: false, archived_at: expect.any(Date) });
    expect(log).toEqual(
      expect.arrayContaining([
        `#305 pin ${id} (typed_answer): answers [raw, fresh] in ja:word:生:せい alsoAccepted.meaning; removed`,
        // The taught answer is already accepted.
        `#305 pin ${id}: "life" not added (Already accepted)`,
      ]),
    );
  });

  it('keeps an isolated pin with other edits, its answers on the item, marked for review', async () => {
    const original = { prompt: 'What does 生 mean?', answerLanguage: 'base' };
    const edited = meaning(['life', 'raw'], 'What does 生 mean here?');
    const id = await pin({ lessonId }, 'typed_answer', edited, original);
    await sort();
    expect(await overrides()).toEqual({ alsoAccepted: { meaning: ['raw'] } });
    const [row] = await sql<{ payload: object; needs_review: boolean }>(
      `SELECT payload, needs_review FROM exercises WHERE id = $1`,
      [id],
    );
    // The author's edit is kept as it was.
    expect(row).toEqual({ payload: edited, needs_review: true });
  });

  it('re-keys a fill the blank pin by the sentence its text came from', async () => {
    const [sentence] = await sql(
      `INSERT INTO sentences (course_id, text, tokens, translation)
       SELECT course_id, '生は短い。', '[]', 'Life is short.' FROM items WHERE id = $1
       RETURNING id`,
      [life],
    );
    await sql(`INSERT INTO sentence_items (sentence_id, item_id) VALUES ($1, $2)`, [
      sentence!.id,
      life,
    ]);
    const keyed = await pin({ itemId: life }, 'fill_blank', blank(['生', 'なま']));
    // Another's sentence is gone: kept, marked for review.
    const lost = await pin({ lessonId }, 'fill_blank', { ...blank(['生']), after: 'が好き。' });
    await sort();
    const rows = await state();
    expect(rows).toEqual([
      expect.objectContaining({
        id: keyed,
        needs_review: false,
        archived_at: null,
        original_payload: {
          prompt: 'Life is short.',
          before: '',
          after: 'は短い。',
          sentenceId: sentence!.id,
          itemId: life,
        },
      }),
      expect.objectContaining({ id: lost, needs_review: true, archived_at: null }),
    ]);
    expect(await overrides()).toEqual({});
  });

  it('leaves a written-form pin as it is, and marks one whose item is unknown', async () => {
    const written = await pin({ lessonId }, 'typed_answer', {
      prompt: 'Which word means “life”?',
      answerLanguage: 'target',
      accept: [
        { text: '生', tiles: [{ ...tile, itemId: life }] },
        { text: 'いのち', tiles: [] },
      ],
    });
    const unknown = await pin({ lessonId }, 'typed_answer', meaning(['life', 'raw']));
    // A second item in the lesson: the English question names neither, and no report does.
    await sql(
      `WITH i AS (
         INSERT INTO items (course_id, key, type, level_code, data)
         SELECT course_id, 'ja:word:水:みず', 'word', 'N5', $2 FROM items WHERE id = $1
         RETURNING id
       )
       INSERT INTO lesson_items (lesson_id, item_id, position) SELECT $3, id, 1 FROM i`,
      [life, { ...LIFE, written: '水', reading: 'みず' }, lessonId],
    );
    await sort();
    expect((await state()).map((r) => [r.id, r.needs_review])).toEqual([
      [written, false],
      [unknown, true],
    ]);
  });

  it('changes nothing when run again', async () => {
    await pin({ lessonId }, 'typed_answer', meaning(['life', 'raw']));
    await pin({ lessonId }, 'typed_answer', meaning(['life', 'fresh'], 'Edited?'), {
      prompt: 'What does 生 mean?',
      answerLanguage: 'base',
    });
    await sort();
    const first = { pins: await state(), overrides: await overrides() };
    log = [];
    await sort();
    expect({ pins: await state(), overrides: await overrides() }).toEqual(first);
    expect(log).toEqual([]);
  });

  it('lists the pins to review in the authoring inbox until an admin keeps them', async () => {
    const id = await pin({ lessonId }, 'typed_answer', meaning(['life', 'raw'], 'Edited?'), {
      prompt: 'What does 生 mean?',
      answerLanguage: 'base',
    });
    await sort();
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
    const admin = {
      cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
      headers: { origin: 'http://localhost:3000' },
    };
    const listed = await app.inject({
      method: 'GET',
      url: '/api/v1/authoring/pins/review',
      ...admin,
    });
    expect(listed.json<PinsToReview>()).toEqual({
      items: [
        {
          id,
          type: 'typed_answer',
          payload: meaning(['life', 'raw'], 'Edited?'),
          itemId: null,
          itemKey: null,
          lessonId,
          lessonTitle: 'Lesson 1',
        },
      ],
    });
    const keep = () =>
      app.inject({
        method: 'POST',
        url: `/api/v1/authoring/pins/${id}/keep`,
        payload: {},
        ...admin,
      });
    const kept = await keep();
    expect(kept.statusCode).toBe(200);
    expect(kept.json<PinsToReview>()).toEqual({ items: [] });
    expect((await keep()).statusCode).toBe(404);
    // Kept pins stay sorted: a rerun does not mark them again.
    await sort();
    expect((await state()).map((r) => r.needs_review)).toEqual([false]);
  });
});
