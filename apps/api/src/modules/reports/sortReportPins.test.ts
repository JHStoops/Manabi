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

  /**
   * A pin as it was before #286: unsorted, its original recorded without the accept list. With
   * `generated`, the report it was pinned from, whose exercise had that accept list.
   */
  async function pin(
    owner: { lessonId: number } | { itemId: number },
    type: string,
    payload: { accept: unknown[]; [key: string]: unknown },
    opts: { original?: object; generated?: string[] } = {},
  ) {
    const [row] = await sql(
      `INSERT INTO exercises (lesson_id, item_id, type, origin, payload, original_payload,
                              pin_review)
       VALUES ($1, $2, $3, 'pinned', $4, coalesce($5, $4::jsonb - 'accept'), NULL) RETURNING id`,
      [
        'lessonId' in owner ? owner.lessonId : null,
        'itemId' in owner ? owner.itemId : null,
        type,
        payload,
        opts.original ?? null,
      ],
    );
    if (opts.generated) {
      const played = {
        ...(opts.original ?? payload),
        accept: opts.generated.map((text) => ({ text })),
      };
      await sql(
        `INSERT INTO answer_reports (exercise_id, exercise_type, exercise_payload, given_answer,
                                     status, resolved_at)
         VALUES ($1, $2, $3, 'x', 'accepted', now())`,
        [row!.id, type, played],
      );
    }
    return row!.id;
  }

  const meaning = (accept: string[], prompt = 'What does 生 mean?') => ({
    prompt,
    answerLanguage: 'base',
    accept: accept.map((text, i) => ({ text, tiles: [], ...(i > 0 ? { source: 'report' } : {}) })),
  });
  const ORIGINAL = { prompt: 'What does 生 mean?', answerLanguage: 'base' };
  const tile = { surface: '生', base: '生', reading: 'せい', itemId: 0 };
  const blank = (accept: string[]) => ({
    prompt: 'Life is short.',
    before: '',
    after: 'は短い。',
    accept: accept.map((text) => ({ text, tiles: [{ ...tile, itemId: life }] })),
  });
  const state = () =>
    sql<{
      id: number;
      pin_review: string | null;
      archived_at: Date | null;
      original_payload: object;
    }>(`SELECT id, pin_review, archived_at, original_payload FROM exercises ORDER BY id`);
  const reviews = async () => (await state()).map((r) => [r.id, r.pin_review, !!r.archived_at]);
  const overrides = async () =>
    (await sql<{ overrides: object }>(`SELECT overrides FROM items WHERE id = $1`, [life]))[0]!
      .overrides;

  it('moves the added answers of unchanged isolated pins to the item, and takes the pins away', async () => {
    const id = await pin({ lessonId }, 'typed_answer', meaning(['life', 'raw', 'fresh']), {
      generated: ['life'],
    });
    // A word's kana reading, at item level (reviews).
    const kana = (text: string) => ({
      text,
      tiles: [{ surface: text, base: '生', reading: text, itemId: life }],
    });
    const reading = await pin(
      { itemId: life },
      'typed_answer',
      {
        prompt: 'How do you read 生?',
        answerLanguage: 'target',
        accept: [kana('せい'), kana('しょう')],
      },
      { generated: ['せい'] },
    );
    await sort();
    expect(await overrides()).toEqual({
      alsoAccepted: { meaning: ['raw', 'fresh'], reading: ['しょう'] },
    });
    // Archived, since their reports refer to them.
    expect(await reviews()).toEqual([
      [id, 'none', true],
      [reading, 'none', true],
    ]);
    expect(log).toContain(
      `#305 pin ${id}: typed_answer, answers [raw, fresh] in ja:word:生:せい alsoAccepted.meaning; pin removed`,
    );
  });

  it('keeps an isolated pin an author edited, its added answers on the item, for review', async () => {
    const edited = meaning(['life', 'raw'], 'What does 生 mean here?');
    const prompt = await pin({ lessonId }, 'typed_answer', edited, {
      original: ORIGINAL,
      generated: ['life'],
    });
    // "birth" was generated, and an author took it out of the accept list.
    const removed = await pin({ lessonId }, 'typed_answer', meaning(['life', 'fresh']), {
      generated: ['life', 'birth'],
    });
    // No report: nothing to compare its accept list with.
    const unknown = await pin({ lessonId }, 'typed_answer', meaning(['life', 'living']));
    await sort();
    expect(await overrides()).toEqual({ alsoAccepted: { meaning: ['raw', 'fresh', 'living'] } });
    expect(await reviews()).toEqual([
      [prompt, 'edited', false],
      [removed, 'edited', false],
      [unknown, 'edited', false],
    ]);
    // The author's edits are kept as they were.
    const [row] = await sql<{ payload: object }>(`SELECT payload FROM exercises WHERE id = $1`, [
      prompt,
    ]);
    expect(row!.payload).toEqual(edited);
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
    // Another's sentence is gone: kept, for review.
    const lost = await pin({ lessonId }, 'fill_blank', { ...blank(['生']), after: 'が好き。' });
    // One keyed since #286 stays as it is.
    const already = { ...blank(['生']), sentenceId: sentence!.id, itemId: life };
    const kept = await pin({ lessonId }, 'fill_blank', already);
    await sort();
    expect(await state()).toEqual([
      expect.objectContaining({
        id: keyed,
        pin_review: 'none',
        archived_at: null,
        original_payload: {
          prompt: 'Life is short.',
          before: '',
          after: 'は短い。',
          sentenceId: sentence!.id,
          itemId: life,
        },
      }),
      expect.objectContaining({ id: lost, pin_review: 'no_sentence', archived_at: null }),
      expect.objectContaining({ id: kept, pin_review: 'none', archived_at: null }),
    ]);
    expect(await overrides()).toEqual({});
  });

  it('leaves a written-form pin as it is, and lists one whose item is unknown', async () => {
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
    expect(await reviews()).toEqual([
      [written, 'none', false],
      [unknown, 'no_item', false],
    ]);
  });

  it('waits on pins of archived lessons, and a pin it cannot read does not stop the rest', async () => {
    const [other] = await sql(
      `WITH c AS (
         INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
         VALUES ('xx-en', 'xx', 'en', 'xx', 'Unknown', 'published') RETURNING id
       )
       INSERT INTO items (course_id, key, type, level_code, data)
       SELECT id, 'xx:word:a', 'word', 'N5', '{}' FROM c RETURNING id`,
    );
    const unreadable = await pin({ itemId: other!.id }, 'typed_answer', meaning(['a', 'b']));
    const archived = await pin({ lessonId }, 'typed_answer', meaning(['life', 'raw']));
    const fine = await pin({ itemId: life }, 'typed_answer', meaning(['life', 'raw']));
    await sql(`UPDATE lessons SET archived_at = now() WHERE id = $1`, [lessonId]);
    await sort();
    expect(await reviews()).toEqual([
      [unreadable, null, false],
      [archived, null, false],
      [fine, 'edited', false],
    ]);
    expect(log[0]).toMatch(new RegExp(`^#305 pin ${unreadable}: not sorted \\(`));
  });

  it('changes nothing when run again', async () => {
    await pin({ lessonId }, 'typed_answer', meaning(['life', 'raw']), { generated: ['life'] });
    await pin({ lessonId }, 'typed_answer', meaning(['life', 'fresh'], 'Edited?'), {
      original: ORIGINAL,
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
      original: ORIGINAL,
    });
    const lost = await pin({ itemId: life }, 'fill_blank', blank(['生']));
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
          reason: 'edited',
        },
        expect.objectContaining({ id: lost, itemKey: 'ja:word:生:せい', reason: 'no_sentence' }),
      ],
    });
    const keep = (pinId: number) =>
      app.inject({
        method: 'POST',
        url: `/api/v1/authoring/pins/${pinId}/keep`,
        payload: {},
        ...admin,
      });
    const kept = await keep(id);
    expect(kept.statusCode).toBe(200);
    expect(kept.json<PinsToReview>().items.map((p) => p.id)).toEqual([lost]);
    expect((await keep(id)).statusCode).toBe(404);
    // A pin whose sentence is gone can only be removed.
    expect((await keep(lost)).statusCode).toBe(404);
    // Kept pins stay sorted: a rerun does not list them again.
    await sort();
    expect((await reviews()).map(([, review]) => review)).toEqual(['none', 'no_sentence']);
  });
});
