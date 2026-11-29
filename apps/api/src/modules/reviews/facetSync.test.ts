import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type { ContentPack, LibraryItemDetail, ReviewSession } from '@manabi/core';
import { query, queryOne } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';
import { updateItemOverrides } from '../authoring/itemsService';
import { readPack } from '../content/packFiles';
import { importPack } from '../content/service';
import { importKanjidic2 } from '../imports/service';
import { backfillReviewFacets } from './service';

// API tests for #282: edits to a word keep its review entries in step with the Japanese plugin's
// facets (FR-112), and a respelled word keeps its progress (FR-227, DR-02).

const PASSWORD = 'correct horse battery';
const FIXTURE = join(__dirname, '../../test/fixtures/ja-en');
const KEY = 'ja:word:水:みず';
const KANJIDIC2 = join(__dirname, '../../../../../packages/importers/fixtures/kanjidic2.xml');

describeWithDb('review entries after item edits', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;
  let app: FastifyInstance;

  beforeEach(async () => {
    current = await testApp({ pool: pool() });
    app = current.app;
  });

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  /** The fixture pack imported, and a learner reviewing 水 on meaning and reading at stage 5. */
  async function seed() {
    const pack = await readPack(FIXTURE);
    await importPack(pool(), pack);
    const item = await queryOne<{ id: number }>(pool(), `SELECT id FROM items WHERE key = $1`, [
      KEY,
    ]);
    const user = await seedUser(pool(), {
      username: 'ann',
      passwordHash: await hashPassword(PASSWORD),
    });
    await query(
      pool(),
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       SELECT $1, $2, f, 5, now() + interval '1 day' FROM unnest(ARRAY['meaning', 'reading']) AS f`,
      [user.id, item!.id],
    );
    await query(
      pool(),
      `INSERT INTO review_log (user_id, item_id, facet, exercise_type, correct, stage_before, stage_after)
       VALUES ($1, $2, 'reading', 'typed_answer', true, 4, 5)`,
      [user.id, item!.id],
    );
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: 'ann', password: PASSWORD },
    });
    const session = {
      cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
      headers: { origin: 'http://localhost:3000' },
    };
    return { pack, itemId: item!.id, session };
  }

  /** The item's facets as the library shows them to the learner. */
  async function libraryFacets(session: object) {
    const response = await app.inject({
      method: 'GET',
      url: `/api/v1/items/${encodeURIComponent(KEY)}`,
      ...session,
    });
    expect(response.statusCode).toBe(200);
    return response.json<LibraryItemDetail>().facets.map((f) => [f.facet, f.stage]);
  }

  /** The pack with the word's data changed. */
  function withWord(pack: ContentPack, written: string, reading: string): ContentPack {
    return {
      ...pack,
      items: pack.items.map((i) =>
        i.key === KEY ? { ...i, data: { ...i.data, written, reading }, overrides: {} } : i,
      ),
    };
  }

  const reviewLogCount = async () =>
    (await queryOne<{ n: number }>(pool(), `SELECT count(*)::int AS n FROM review_log`))!.n;

  it('removes the reading entry when an override makes the word kana-only and restores it at the stage when kanji return (case 1, 2)', async () => {
    const { itemId, session } = await seed();

    await updateItemOverrides(pool(), itemId, { overrides: { written: 'みず' } });
    expect(await libraryFacets(session)).toEqual([
      ['listening', 5],
      ['meaning', 5],
    ]);
    // The review log is append-only: the reading answer stays.
    expect(await reviewLogCount()).toBe(1);

    // Reviewed on its meaning meanwhile: the reading rejoins at the item's stage now.
    await query(pool(), `UPDATE item_progress SET stage = 6 WHERE item_id = $1`, [itemId]);
    await updateItemOverrides(pool(), itemId, { overrides: {} });
    expect(await libraryFacets(session)).toEqual([
      ['listening', 6],
      ['meaning', 6],
      ['reading', 6],
    ]);
  });

  it('follows the facets on a pack re-import, keeping the item and its progress when respelled (case 1, 2, 3)', async () => {
    const { pack, itemId, session } = await seed();

    await importPack(pool(), withWord(pack, 'みず', 'みず'));
    expect(await libraryFacets(session)).toEqual([
      ['listening', 5],
      ['meaning', 5],
    ]);
    expect(await reviewLogCount()).toBe(1);

    // Respelled with a different written form and reading under the same key: same item.
    await importPack(pool(), withWord(pack, 'お水', 'おみず'));
    expect(await libraryFacets(session)).toEqual([
      ['listening', 5],
      ['meaning', 5],
      ['reading', 5],
    ]);
    expect(
      await query(pool(), `SELECT id, archived_at FROM items WHERE type = 'word' ORDER BY id`),
    ).toEqual([{ id: itemId, archived_at: null }]);
  });

  it('keeps the item and its progress when an override respells it (case 3)', async () => {
    const { itemId, session } = await seed();

    await updateItemOverrides(pool(), itemId, {
      overrides: { written: '冷水', reading: 'れいすい' },
    });
    expect(await libraryFacets(session)).toEqual([
      ['listening', 5],
      ['meaning', 5],
      ['reading', 5],
    ]);
    expect(await queryOne(pool(), `SELECT id FROM items WHERE key = $1`, [KEY])).toEqual({
      id: itemId,
    });
  });

  it('never deletes an entry at API start, so a release rollback keeps progress', async () => {
    const { itemId, session } = await seed();
    await query(pool(), `UPDATE items SET data = data || '{"written": "みず"}' WHERE id = $1`, [
      itemId,
    ]);
    await backfillReviewFacets(pool());
    expect(await libraryFacets(session)).toEqual([
      ['listening', 5],
      ['meaning', 5],
      ['reading', 5],
    ]);
  });

  it('follows the facets on a dataset re-import', async () => {
    await seed();
    await importKanjidic2(pool(), { courseKey: 'ja-en', file: KANJIDIC2 });
    const kanji = await queryOne<{ id: number }>(
      pool(),
      `SELECT id FROM items WHERE key = 'ja:kanji:水'`,
    );
    const user = await queryOne<{ id: number }>(pool(), `SELECT id FROM users`);
    // A reading entry from before kanji had a meaning facet, and one the plugin never returns.
    await query(
      pool(),
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       SELECT $1, $2, f, 3, now() + interval '1 day' FROM unnest(ARRAY['reading', 'listening']) AS f`,
      [user!.id, kanji!.id],
    );
    await importKanjidic2(pool(), { courseKey: 'ja-en', file: KANJIDIC2 });
    expect(
      await query(
        pool(),
        `SELECT facet, stage FROM item_progress WHERE item_id = $1 ORDER BY facet`,
        [kanji!.id],
      ),
    ).toEqual([
      { facet: 'meaning', stage: 3 },
      { facet: 'reading', stage: 3 },
    ]);
  });

  it('lets an open review session finish after an edit removes one of its facets', async () => {
    const { itemId, session } = await seed();
    await query(pool(), `UPDATE item_progress SET due_at = now() - interval '1 hour'`);
    const started = await app.inject({
      method: 'POST',
      url: '/api/v1/reviews/sessions',
      ...session,
    });
    expect(started.statusCode).toBe(200);
    const { id, exercises } = started.json<ReviewSession>();
    expect(exercises.map((e) => e.facet).sort()).toEqual(['meaning', 'reading']);

    await updateItemOverrides(pool(), itemId, { overrides: { written: 'みず' } });
    const answer = (index: number) =>
      app.inject({
        method: 'POST',
        url: `/api/v1/review-sessions/${id}/answers`,
        ...session,
        payload: { index, response: { attempts: ['wrong'] } },
      });
    const reading = exercises.findIndex((e) => e.facet === 'reading');
    const removed = await answer(reading);
    expect(removed.statusCode).toBe(200);
    expect(removed.json()).toMatchObject({ stage: null, xpEarned: 0, retryIndex: null });
    // The meaning answer completes the item: it moves down a stage, and the session ends.
    const meaning = await answer(1 - reading);
    expect(meaning.statusCode).toBe(200);
    expect(meaning.json<{ stage: number }>().stage).toBeLessThan(5);
    expect(await reviewLogCount()).toBe(2);
  });
});
