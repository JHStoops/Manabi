import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type { ContentPack, LibraryItemDetail } from '@manabi/core';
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
import { backfillReviewFacets } from './service';

// API tests for #282: edits to a word keep its review entries in step with the Japanese plugin's
// facets (FR-112), and a respelled word keeps its progress (FR-227, DR-02).

const PASSWORD = 'correct horse battery';
const FIXTURE = join(__dirname, '../../test/fixtures/ja-en');
const KEY = 'ja:word:水:みず';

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
    expect(await libraryFacets(session)).toEqual([['meaning', 5]]);
    // The review log is append-only: the reading answer stays.
    expect(await reviewLogCount()).toBe(1);

    await updateItemOverrides(pool(), itemId, { overrides: {} });
    expect(await libraryFacets(session)).toEqual([
      ['meaning', 5],
      ['reading', 5],
    ]);
  });

  it('follows the facets on a pack re-import, keeping the item and its progress when respelled (case 1, 2, 3)', async () => {
    const { pack, itemId, session } = await seed();

    await importPack(pool(), withWord(pack, 'みず', 'みず'));
    expect(await libraryFacets(session)).toEqual([['meaning', 5]]);
    expect(await reviewLogCount()).toBe(1);

    // Respelled with a different written form and reading under the same key: same item.
    await importPack(pool(), withWord(pack, 'お水', 'おみず'));
    expect(await libraryFacets(session)).toEqual([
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
      ['meaning', 5],
      ['reading', 5],
    ]);
    expect(await queryOne(pool(), `SELECT id FROM items WHERE key = $1`, [KEY])).toEqual({
      id: itemId,
    });
  });

  it('catches up at API start after a dataset-style change to the data (case 1)', async () => {
    const { itemId, session } = await seed();
    await query(pool(), `UPDATE items SET data = data || '{"written": "みず"}' WHERE id = $1`, [
      itemId,
    ]);
    await backfillReviewFacets(pool());
    expect(await libraryFacets(session)).toEqual([['meaning', 5]]);
  });
});
