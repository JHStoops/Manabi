import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type { DictionaryPage } from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedCourse, seedUser } from '../../test/fixtures';
import { sessionOf } from '../../test/session';
import { hashPassword } from '../auth/passwords';
import { importJmdict } from '../imports/service';

// API tests for the full dictionary (#517): FR-263, FR-264, on the JMdict fixture.

const PASSWORD = 'correct horse battery';
const file = join(__dirname, '../../../../../packages/importers/fixtures/jmdict.xml');

describeWithDb('dictionary API (FR-263, FR-264)', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;
  let courseId: number;
  let cookies: Record<string, string>;

  beforeEach(async () => {
    current = await testApp({ pool: pool() });
    app = current.app;
    courseId = await seedCourse(pool());
    await query(pool(), `UPDATE courses SET status = 'published' WHERE id = $1`, [courseId]);
    // 水 is a word of the course at N5; 会う is only common; 上手 and 日 are neither.
    await query(
      pool(),
      `INSERT INTO level_list_words (course_id, level_code, written, reading)
       VALUES ($1, 'N5', '水', 'みず')`,
      [courseId],
    );
    await importJmdict(pool(), { courseKey: 'ja-en', file });
    await seedUser(pool(), { username: 'reader', passwordHash: await hashPassword(PASSWORD) });
    ({ cookies } = await sessionOf(app, 'reader', PASSWORD));
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  const get = (params: Record<string, string>) =>
    app.inject({
      url: `/api/v1/dictionary?${new URLSearchParams({ courseId: String(courseId), ...params })}`,
      cookies,
    });
  async function words(params: Record<string, string>) {
    const res = await get(params);
    expect(res.statusCode).toBe(200);
    return res.json<DictionaryPage>().items.map((e) => e.written);
  }

  it('puts a course word before another word read the same, however it is typed (FR-263)', async () => {
    await query(
      pool(),
      `WITH entry AS (
         INSERT INTO dictionary_entries (course_id, source_id, written, reading, data, common, crude,
                                         characters, meanings, meaning_words)
         SELECT course_id, 'kana', 'みず', 'みず', data, false, false, '{}', meanings, meaning_words
           FROM dictionary_entries WHERE written = '水' RETURNING id)
       INSERT INTO dictionary_forms (entry_id, form)
       SELECT entry.id, f.form FROM entry, dictionary_forms f
         JOIN dictionary_entries e ON e.id = f.entry_id WHERE e.written = '水'`,
    );
    for (const q of ['みず', 'ミズ', 'mizu'])
      expect((await words({ q, words: 'all' })).slice(0, 2)).toEqual(['水', 'みず']);
  });

  it('finds a word by English, kana, kanji and romaji, with its course word and level', async () => {
    for (const q of ['water', 'みず', 'ミズ', '水', 'mizu']) {
      const [first] = (await get({ q })).json<DictionaryPage>().items;
      expect(first).toMatchObject({
        written: '水',
        reading: 'みず',
        senses: [{ meanings: ['water', 'cold water'] }],
        item: { id: expect.any(Number), key: 'ja:word:水:みず', levelCode: 'N5' },
      });
    }
    // An exact meaning, without its "to", and an unfinished word.
    expect(await words({ q: 'meet' })).toEqual(['会う']);
    expect(await words({ q: 'encoun' })).toEqual(['会う']);
    expect(await words({ q: '%' })).toEqual([]);
  });

  it('shows common and course words, or the full dictionary', async () => {
    expect(await words({ q: 'みず' })).toEqual(['水']);
    expect(await words({ q: 'みず', words: 'all' })).toEqual(['水', '水着']);
    expect(await words({ q: 'day' })).toEqual([]);
    expect(await words({ q: 'day', words: 'all' })).toEqual(['日']);
  });

  it('lists the words written with a character, course words first, in pages', async () => {
    expect(await words({ character: '水' })).toEqual(['水']);
    const first = (await get({ character: '水', words: 'all', limit: '1' })).json<DictionaryPage>();
    expect(first.items.map((e) => e.written)).toEqual(['水']);
    const next = { character: '水', words: 'all', limit: '1', cursor: first.nextCursor! };
    const second = (await get(next)).json<DictionaryPage>();
    expect(second.items.map((e) => e.written)).toEqual(['水着']);
    expect(second.nextCursor).toBeNull();
  });

  it("leaves out the course words linked to the character's item", async () => {
    await query(
      pool(),
      `WITH k AS (INSERT INTO items (course_id, type, key, data)
         VALUES ($1, 'kanji', 'ja:kanji:水', '{"character": "水"}') RETURNING id)
       INSERT INTO item_links (from_item_id, to_item_id, kind)
       SELECT i.id, k.id, 'contains' FROM items i, k WHERE i.key = 'ja:word:水:みず'`,
      [courseId],
    );
    expect(await words({ character: '水', words: 'all' })).toEqual(['水着']);
    expect(await words({ q: '水', words: 'all' })).toEqual(['水', '水着']);
  });

  it('shows a crude word or sense only when its exact form is searched', async () => {
    expect(await words({ q: 'shit', words: 'all' })).toEqual([]);
    expect(await words({ character: '糞', words: 'all' })).toEqual([]);
    expect(await words({ q: 'くそ', words: 'all' })).toEqual(['糞']);
    const senses = async (q: string) =>
      (await get({ q, words: 'all' })).json<DictionaryPage>().items.map((e) => e.senses.length);
    expect(await senses('swimsuit')).toEqual([1]);
    expect(await senses('水着')).toEqual([2]);
  });

  it('refuses a request without a search, with both kinds, or without a session', async () => {
    expect((await get({})).statusCode).toBe(400);
    expect((await get({ q: '水', character: '水' })).statusCode).toBe(400);
    cookies = {};
    expect((await get({ q: '水' })).statusCode).toBe(401);
  });

  it('follows the dataset on a new import: changed, dropped and unchanged entries', async () => {
    const again = await importJmdict(pool(), { courseKey: 'ja-en', file });
    expect(again.dictionary).toEqual({ added: 0, updated: 0, removed: 0 });
    await query(pool(), `UPDATE dictionary_entries SET reading = 'x' WHERE written = '水'`);
    await query(pool(), `UPDATE dictionary_entries SET source_id = 'gone' WHERE written = '日'`);
    const third = await importJmdict(pool(), { courseKey: 'ja-en', file });
    expect(third.dictionary).toEqual({ added: 1, updated: 1, removed: 1 });
    expect(await words({ q: 'day', words: 'all' })).toEqual(['日']);
    expect(await words({ q: 'mizu' })).toEqual(['水']);
  });

  it("deletes a dropped entry's clip rows and leaves the kept entry's and other owners' rows (FR-263)", async () => {
    await query(pool(), `UPDATE dictionary_entries SET source_id = 'gone' WHERE written = '日'`);
    const ids = async (written: string) =>
      (
        await query<{ id: string }>(
          pool(),
          `SELECT id FROM dictionary_entries WHERE written = $1`,
          [written],
        )
      )[0]!.id;
    const dropped = await ids('日');
    const kept = await ids('水');
    for (const [type, id] of [
      ['entry', dropped],
      ['entry', kept],
      ['item', dropped],
      ['sentence', dropped],
    ]) {
      await query(
        pool(),
        `INSERT INTO audio_assets (owner_type, owner_id, voice, path, origin, text_hash)
         VALUES ($1, $2, 'v', $3, 'generated', 'h')`,
        [type, id, `${type}-${id}.mp3`],
      );
    }
    await importJmdict(pool(), { courseKey: 'ja-en', file });
    const left = await query<{ owner_type: string; owner_id: string }>(
      pool(),
      `SELECT owner_type, owner_id FROM audio_assets ORDER BY owner_type`,
    );
    expect(left).toEqual([
      { owner_type: 'entry', owner_id: kept },
      { owner_type: 'item', owner_id: dropped },
      { owner_type: 'sentence', owner_id: dropped },
    ]);
  });
});
