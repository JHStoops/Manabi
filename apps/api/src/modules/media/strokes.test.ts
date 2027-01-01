import type { FastifyInstance } from 'fastify';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { sessionOf } from '../../test/session';
import { hashPassword } from '../auth/passwords';

// API test for GET /media/strokes/:itemKey (issue #51): FR-071, FR-077.

const PASSWORD = 'correct horse battery';
const WATER = {
  strokes: ['M 0 0 L 1 1 Z'],
  medians: [
    [
      [0, 0],
      [10, 10],
    ],
  ],
};

describeWithDb('media API', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;

  beforeEach(async () => {
    current = await testApp({ pool: pool() });
    app = current.app;
    await query(
      pool(),
      `WITH c AS (
         INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
         VALUES ('ja-en', 'ja', 'en', 'ja', 'Japanese', 'published') RETURNING id
       ), i AS (
         INSERT INTO items (course_id, key, type)
         SELECT id, v.key, 'kanji' FROM c, (VALUES ('ja:kanji:水'), ('ja:kanji:火')) AS v (key)
         RETURNING id, key
       )
       INSERT INTO stroke_data (item_id, strokes) SELECT id, $1 FROM i WHERE key = 'ja:kanji:水'`,
      [WATER],
    );
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  async function signedIn() {
    await seedUser(pool(), { username: 'learner', passwordHash: await hashPassword(PASSWORD) });
    return (await sessionOf(app, 'learner', PASSWORD)).cookies;
  }

  const strokes = (key: string) => `/api/v1/media/strokes/${encodeURIComponent(key)}`;

  it("serves an item's stroke data by its key", async () => {
    const response = await app.inject({ url: strokes('ja:kanji:水'), cookies: await signedIn() });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(WATER);
    expect(response.headers['cache-control']).toBe('private, max-age=86400');
  });

  it('answers 404 for an item without stroke data or an unknown key', async () => {
    const cookies = await signedIn();
    for (const key of ['ja:kanji:火', 'ja:kanji:木']) {
      const response = await app.inject({ url: strokes(key), cookies });
      expect(response.statusCode).toBe(404);
      expect(response.headers['cache-control']).toBeUndefined();
      expect(response.json().error.code).toBe('not_found');
    }
  });

  it("serves a Russian letter's stroke data from the plugin, with no database row (FR-273)", async () => {
    const cookies = await signedIn();
    const response = await app.inject({ url: strokes('ru:letter:К'), cookies });
    expect(response.statusCode).toBe(200);
    const { strokes: paths, medians } = response.json();
    expect(paths.length).toBeGreaterThan(0);
    expect(medians).toHaveLength(paths.length);
    // The converted data is cached: a second request gets the same.
    const again = await app.inject({ url: strokes('ru:letter:К'), cookies });
    expect(again.json()).toEqual(response.json());
  });

  it("serves a Russian cursive letter's stroke data from the plugin (FR-273)", async () => {
    const response = await app.inject({ url: strokes('ru:cursive:ж'), cookies: await signedIn() });
    expect(response.statusCode).toBe(200);
    const { strokes: paths, medians } = response.json();
    expect(paths.length).toBeGreaterThan(0);
    expect(medians).toHaveLength(paths.length);
  });

  it('answers 404 for a letter the plugin does not draw or a language it does not know', async () => {
    const cookies = await signedIn();
    for (const key of ['ru:letter:x', 'ru:word:мама', 'xx:letter:К']) {
      expect((await app.inject({ url: strokes(key), cookies })).statusCode).toBe(404);
    }
  });

  it('prefers a stored row over the plugin for the same key', async () => {
    await query(
      pool(),
      `WITH c AS (
         INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
         VALUES ('ru-en', 'ru', 'en', 'ru', 'Russian', 'published') RETURNING id
       ), i AS (
         INSERT INTO items (course_id, key, type) SELECT id, 'ru:letter:К', 'letter' FROM c RETURNING id
       )
       INSERT INTO stroke_data (item_id, strokes) SELECT id, $1 FROM i`,
      [WATER],
    );
    const response = await app.inject({ url: strokes('ru:letter:К'), cookies: await signedIn() });
    expect(response.json()).toEqual(WATER);
  });

  it('requires a signed-in user', async () => {
    const response = await app.inject({ url: strokes('ja:kanji:水') });
    expect(response.statusCode).toBe(401);
  });
});
