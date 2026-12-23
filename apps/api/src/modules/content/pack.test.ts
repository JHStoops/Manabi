import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Pool } from 'pg';
import { ContentPackError } from '@manabi/core';
import type { ContentPack, SentenceAttribution } from '@manabi/core';
import { query, queryOne } from '../../db/db';
import { describeWithDb, truncateAll, useTestDatabase } from '../../test/db';
import { insertSentence, seedUser } from '../../test/fixtures';
import { insertExercise } from '../authoring/lessonEditorQueries';
import { insertItem } from './queries';
import { readPack, writePack } from './packFiles';
import type { JsonObject } from './rows';
import { exportPack, importPack, wordsWithoutSentence } from './service';
import { importJmdict, importKanjidic2, importKanjiVg, importLevelLists } from '../imports/service';

// Integration tests for content pack import and export (FR-227, FR-232, DR-02, DR-03). Raw SQL
// here seeds progress and snapshots tables; application code keeps its SQL in queries.ts files.

const FIXTURE = join(__dirname, '../../test/fixtures/ja-en');
const DATASETS = join(__dirname, '../../../../../packages/importers/fixtures');

const CONTENT_TABLES: Record<string, string> = {
  courses: 'id',
  sections: 'id',
  units: 'id',
  lessons: 'id',
  items: 'id',
  item_links: 'from_item_id, to_item_id, kind',
  lesson_items: 'lesson_id, item_id',
  lesson_refresher_items: 'lesson_id, item_id',
  sentences: 'id',
  sentence_items: 'sentence_id, item_id',
  exercises: 'id',
  blocked_words: 'id',
  supplementary_words: 'id',
  topics: 'id',
  item_topics: 'item_id, topic_id',
};

const PROGRESS_TABLES: Record<string, string> = {
  enrollments: 'user_id, course_id',
  lesson_progress: 'user_id, lesson_id',
  item_progress: 'user_id, item_id, facet',
  review_log: 'id',
  xp_events: 'id',
  user_stats: 'user_id',
};

async function snapshot(pool: Pool, tables: Record<string, string>) {
  const out: Record<string, unknown[]> = {};
  for (const [table, order] of Object.entries(tables)) {
    // Table and column names are constants above, never input.
    const rows = await query(pool, `SELECT * FROM ${table} ORDER BY ${order}`);
    out[table] = rows.map(({ updated_at: _updated, ...row }) => row);
  }
  return out;
}

async function lessonId(pool: Pool, key: string): Promise<number> {
  const row = await queryOne<{ id: number }>(pool, 'SELECT id FROM lessons WHERE key = $1', [key]);
  return row!.id;
}

/** A learner who completed `lessonKeys`, with review, XP and streak rows. */
async function seedProgress(pool: Pool, lessonKeys: string[]): Promise<void> {
  const user = await seedUser(pool);
  const course = await queryOne<{ id: number }>(pool, `SELECT id FROM courses`);
  const item = await queryOne<{ id: number }>(
    pool,
    `SELECT id FROM items WHERE key = 'ja:kana:あ'`,
  );
  await query(
    pool,
    `INSERT INTO enrollments (user_id, course_id, total_xp, level) VALUES ($1, $2, 30, 2)`,
    [user.id, course!.id],
  );
  for (const key of lessonKeys) {
    await query(
      pool,
      `INSERT INTO lesson_progress (user_id, lesson_id, completed_at, best_accuracy)
       VALUES ($1, $2, now() - interval '1 day', 90)`,
      [user.id, await lessonId(pool, key)],
    );
  }
  await query(
    pool,
    `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
     VALUES ($1, $2, 'reading', 3, now() + interval '1 day')`,
    [user.id, item!.id],
  );
  await query(
    pool,
    `INSERT INTO review_log (user_id, item_id, facet, exercise_type, correct, stage_before, stage_after)
     VALUES ($1, $2, 'reading', 'choice', true, 2, 3)`,
    [user.id, item!.id],
  );
  await query(
    pool,
    `INSERT INTO xp_events (user_id, course_id, base_amount, amount, reason, local_date)
     VALUES ($1, $2, 30, 30, 'lesson_new', (now() AT TIME ZONE 'UTC')::date)`,
    [user.id, course!.id],
  );
  await query(
    pool,
    `INSERT INTO user_stats (user_id, current_streak, longest_streak, last_active_date)
     VALUES ($1, 4, 9, current_date)`,
    [user.id],
  );
}

const unit = (pack: ContentPack, key: string) => pack.units.find((u) => u.key === key)!;

/** The fixture as a second course 'ja-xx' with no items, keeping unit or lesson keys. */
function otherCourse(pack: ContentPack, keep: 'unit' | 'lesson'): ContentPack {
  const rekey = (key: string) => key.replace(/^ja-en:/, 'ja-xx:');
  return {
    course: {
      ...pack.course,
      key: 'ja-xx',
      topics: undefined,
      sections: pack.course.sections.map((s) => ({ ...s, key: rekey(s.key) })),
    },
    units: pack.units.map((u) => ({
      ...u,
      key: keep === 'unit' ? u.key : rekey(u.key),
      section: rekey(u.section),
      lessons: u.lessons.map((l) => ({
        ...l,
        key: keep === 'lesson' ? l.key : rekey(l.key),
        items: [],
        refresherItems: [],
        exercises: [],
      })),
    })),
    items: [],
    sentences: [],
    blockedWords: pack.blockedWords,
    supplementaryWords: [],
  };
}

describeWithDb('content packs', () => {
  const pool = useTestDatabase();
  const tmpDirs: string[] = [];
  const tmp = async () => {
    const dir = await mkdtemp(join(tmpdir(), 'manabi-pack-'));
    tmpDirs.push(dir);
    return dir;
  };
  afterAll(async () => {
    for (const dir of tmpDirs) await rm(dir, { recursive: true, force: true });
  });

  it('gives lessons their rounds, and exports only a count of its own (FR-257)', async () => {
    const pack = await readPack(FIXTURE);
    const lesson = pack.units.flatMap((u) => u.lessons).find((l) => l.type === 'vocabulary')!;
    await importPack(pool(), pack);
    const rounds = () =>
      query<{ type: string; rounds: number }>(
        pool(),
        'SELECT DISTINCT type, rounds FROM lessons ORDER BY type',
      );
    for (const l of await rounds()) {
      expect(l.rounds).toBe(['vocabulary', 'kanji', 'grammar'].includes(l.type) ? 3 : 1);
    }
    const exported = async () =>
      (await exportPack(pool(), 'ja-en')).units
        .flatMap((u) => u.lessons)
        .filter((l) => l.rounds !== undefined)
        .map((l) => [l.key, l.rounds]);
    expect(await exported()).toEqual([]);
    lesson.rounds = 5;
    await importPack(pool(), pack);
    expect(await exported()).toEqual([[lesson.key, 5]]);
  });

  it('imports the minimal fixture pack', async () => {
    await importPack(pool(), await readPack(FIXTURE));

    const lessons = await query<{ key: string; position: number; status: string }>(
      pool(),
      'SELECT key, position, status FROM lessons ORDER BY unit_id, position',
    );
    expect(lessons).toEqual([
      { key: 'ja-en:kana:hiragana:a-i', position: 0, status: 'published' },
      { key: 'ja-en:kana:hiragana:review', position: 1, status: 'published' },
      { key: 'ja-en:n5:ordering:words', position: 0, status: 'draft' },
      { key: 'ja-en:n5:ordering:please', position: 1, status: 'draft' },
    ]);
    const sections = await query(
      pool(),
      'SELECT key, position, level_code FROM sections ORDER BY position',
    );
    expect(sections).toEqual([
      { key: 'ja-en:kana', position: 0, level_code: 'kana' },
      { key: 'ja-en:n5', position: 1, level_code: 'N5' },
    ]);
    const grammar = await queryOne<{ data: Record<string, unknown> }>(
      pool(),
      `SELECT data FROM items WHERE key = 'ja:grammar:wo-kudasai'`,
    );
    expect(grammar!.data).toEqual({
      pattern: '〜をください',
      meaning: 'please give me ~',
      explanation: 'Put **を** after the thing you want, then **ください**.',
    });
    const related = await query(
      pool(),
      `SELECT f.key AS "from", t.key AS "to" FROM item_links l
       JOIN items f ON f.id = l.from_item_id JOIN items t ON t.id = l.to_item_id`,
    );
    expect(related).toEqual([{ from: 'ja:grammar:wo-kudasai', to: 'ja:grammar:te-kudasai' }]);

    const water = await queryOne<{ id: number; overrides: unknown; search_text: string }>(
      pool(),
      `SELECT id, overrides, search_text FROM items WHERE key = 'ja:word:水:みず'`,
    );
    // #54: the library search terms come from the data with the pack's overrides applied.
    expect(water!.search_text).toContain('cold water');
    expect(water!.overrides).toEqual({
      senses: [{ partsOfSpeech: ['n'], meanings: ['water', 'cold water'] }],
    });
    const sentences = await query<{ tokens: { itemId?: number }[]; attribution: unknown }>(
      pool(),
      'SELECT tokens, attribution, challenge_override FROM sentences ORDER BY id',
    );
    expect(sentences[0]!.tokens[0]!.itemId).toBe(water!.id);
    expect(sentences[1]).toMatchObject({ attribution: null, challenge_override: false });
    const links = await query(pool(), 'SELECT item_id FROM sentence_items');
    expect(links).toEqual([{ item_id: water!.id }, { item_id: water!.id }]);
    // #270: the review lesson's refresher, kept apart from the items lessons teach.
    const refreshers = await query(
      pool(),
      `SELECT l.key AS lesson, i.key AS item, r.position FROM lesson_refresher_items r
       JOIN lessons l ON l.id = r.lesson_id JOIN items i ON i.id = r.item_id`,
    );
    expect(refreshers).toEqual([
      { lesson: 'ja-en:kana:hiragana:review', item: 'ja:kana:い', position: 0 },
    ]);
    const taught = await query(
      pool(),
      `SELECT i.key FROM lesson_items li JOIN items i ON i.id = li.item_id
       WHERE i.key = 'ja:kana:い'`,
    );
    expect(taught).toHaveLength(1);
  });

  it('round trips: import, export, import yields identical rows', async () => {
    await importPack(pool(), await readPack(FIXTURE));
    const before = await snapshot(pool(), CONTENT_TABLES);
    const exported = await exportPack(pool(), 'ja-en');

    const dir = await tmp();
    await writePack(dir, exported);
    await importPack(pool(), await readPack(dir));

    expect(await snapshot(pool(), CONTENT_TABLES)).toEqual(before);
    expect(await exportPack(pool(), 'ja-en')).toEqual(exported);
    // FR-234: the supplementary-words list comes back unchanged, byte for byte.
    const list = 'lists/supplementary-words.yaml';
    expect(before.supplementary_words).toHaveLength(3);
    expect(await readFile(join(dir, list), 'utf8')).toBe(
      await readFile(join(FIXTURE, list), 'utf8'),
    );
  });

  it('imports, exports and re-reads topics and their tags (FR-245)', async () => {
    await importPack(pool(), await readPack(FIXTURE));
    expect(
      await query(pool(), `SELECT key, position, title, icon FROM topics ORDER BY position`),
    ).toEqual([
      { key: 'water-things', position: 0, title: 'Water things', icon: '💧' },
      { key: 'empty', position: 1, title: 'Empty topic', icon: '🫙' },
    ]);
    expect(
      await query(
        pool(),
        `SELECT i.key AS item, t.key AS topic FROM item_topics it
           JOIN items i ON i.id = it.item_id JOIN topics t ON t.id = it.topic_id ORDER BY i.key`,
      ),
    ).toEqual([
      { item: 'ja:grammar:te-kudasai', topic: 'water-things' },
      { item: 'ja:word:水:みず', topic: 'water-things' },
    ]);

    const exported = await exportPack(pool(), 'ja-en');
    expect(exported.course.topics).toEqual([
      { key: 'water-things', title: 'Water things', icon: '💧' },
      { key: 'empty', title: 'Empty topic', icon: '🫙' },
    ]);
    expect(exported.items.filter((i) => i.topics).map((i) => [i.key, i.topics])).toEqual([
      ['ja:grammar:te-kudasai', ['water-things']],
      ['ja:word:水:みず', ['water-things']],
    ]);
    // Items without tags carry no `topics` key at all.
    expect(exported.items.find((i) => i.key === 'ja:kana:あ')).not.toHaveProperty('topics');

    const dir = await tmp();
    await writePack(dir, exported);
    expect(await readFile(join(dir, 'items/word.yaml'), 'utf8')).toContain('water-things');
    expect(await readFile(join(dir, 'grammar/te-kudasai.md'), 'utf8')).toContain('water-things');
    const reread = await readPack(dir);
    expect(reread.course.topics).toEqual(exported.course.topics);
    expect(
      reread.items
        .filter((i) => i.topics)
        .map((i) => i.key)
        .sort(),
    ).toEqual(['ja:grammar:te-kudasai', 'ja:word:水:みず']);
  });

  it('archives a topic dropped from the pack and clears the tags of the items it lists (FR-245)', async () => {
    const pack = await readPack(FIXTURE);
    await importPack(pool(), pack);
    const [water] = await query<{ id: number }>(
      pool(),
      `SELECT id FROM topics WHERE key = 'water-things'`,
    );

    // Dropped topic: archived, not deleted, and gone from the export; the word listed without it
    // loses the tag, the grammar point that still names no topic loses it too.
    pack.course.topics = [pack.course.topics![1]!];
    for (const item of pack.items) delete item.topics;
    await importPack(pool(), pack);
    expect(
      await query(
        pool(),
        `SELECT key, archived_at IS NOT NULL AS archived FROM topics ORDER BY id`,
      ),
    ).toEqual([
      { key: 'water-things', archived: true },
      { key: 'empty', archived: false },
    ]);
    expect(
      await query(pool(), `SELECT 1 FROM item_topics WHERE topic_id = $1`, [water!.id]),
    ).toEqual([]);
    expect((await exportPack(pool(), 'ja-en')).course.topics).toEqual([
      { key: 'empty', title: 'Empty topic', icon: '🫙' },
    ]);

    // Listing the topic again brings it back (same row) and re-tags.
    await importPack(pool(), await readPack(FIXTURE));
    expect(
      await query(pool(), `SELECT archived_at IS NULL AS active FROM topics WHERE id = $1`, [
        water!.id,
      ]),
    ).toEqual([{ active: true }]);
  });

  it('does not export an imported item tagged only with an archived topic (FR-245)', async () => {
    await importPack(pool(), await readPack(FIXTURE));
    // An imported item (it has a source) with no overrides, tagged in the editor.
    await query(pool(), `UPDATE items SET source = 'kanjidic2' WHERE key = 'ja:kana:あ'`);
    await query(
      pool(),
      `INSERT INTO item_topics (item_id, topic_id)
       SELECT i.id, t.id FROM items i, topics t WHERE i.key = 'ja:kana:あ' AND t.key = 'empty'`,
    );
    const keys = async () => (await exportPack(pool(), 'ja-en')).items.map((i) => i.key);
    expect(await keys()).toContain('ja:kana:あ');
    await query(pool(), `UPDATE topics SET archived_at = now() WHERE key = 'empty'`);
    expect(await keys()).not.toContain('ja:kana:あ');
  });

  it('leaves the tags of items the pack does not list alone (FR-245, FR-221)', async () => {
    const pack = await readPack(FIXTURE);
    await importPack(pool(), pack);
    // The editor tags a kana item the pack lists without topics; the next import resets that
    // one (the pack decides for items it lists)...
    const tag = (key: string) =>
      query(
        pool(),
        `INSERT INTO item_topics (item_id, topic_id)
         SELECT i.id, t.id FROM items i, topics t WHERE i.key = $1 AND t.key = 'empty'`,
        [key],
      );
    await tag('ja:kana:あ');
    await importPack(pool(), pack);
    expect(
      await query(
        pool(),
        `SELECT 1 FROM item_topics it JOIN topics t ON t.id = it.topic_id WHERE t.key = 'empty'`,
      ),
    ).toEqual([]);

    // ...but an item the pack leaves out keeps its tags.
    await tag('ja:kana:あ');
    pack.items = pack.items.filter((i) => i.key !== 'ja:kana:あ');
    pack.units.forEach((u) =>
      u.lessons.forEach((l) => (l.items = l.items.filter((k) => k !== 'ja:kana:あ'))),
    );
    await importPack(pool(), pack);
    expect(
      await query(
        pool(),
        `SELECT 1 FROM item_topics it JOIN topics t ON t.id = it.topic_id WHERE t.key = 'empty'`,
      ),
    ).toHaveLength(1);
  });

  it('rejects unknown and duplicate topics, and a topic key of another course (FR-245)', async () => {
    const unknown = await readPack(FIXTURE);
    unknown.items[0]!.topics = ['nope'];
    await expect(importPack(pool(), unknown)).rejects.toMatchObject({
      problems: [`item ${unknown.items[0]!.key}: unknown topic nope`],
    });

    const dup = await readPack(FIXTURE);
    dup.course.topics!.push(dup.course.topics![0]!);
    await expect(importPack(pool(), dup)).rejects.toMatchObject({
      problems: ['duplicate topic water-things'],
    });

    // Topic keys are global: a second course cannot take a key another course owns.
    await importPack(pool(), await readPack(FIXTURE));
    const other = otherCourse(await readPack(FIXTURE), 'unit');
    other.course.topics = [{ key: 'water-things', title: 'Mine', icon: 'x' }];
    other.units = [];
    await expect(importPack(pool(), other)).rejects.toMatchObject({
      problems: ['topic water-things belongs to another course'],
    });
  });

  describe('authored exercises (DR-12, FR-238)', () => {
    const exercises = (pack: ContentPack) => pack.units[1]!.lessons[0]!.exercises;
    const typeWater = () =>
      queryOne<{
        id: number;
        payload: { accept: { text: string; tiles: unknown[]; source?: string }[] };
      }>(pool(), `SELECT id, payload FROM exercises WHERE key = 'type-water'`);

    it('resolves item keys, segments answer text without tiles and exports both back', async () => {
      const pack = await readPack(FIXTURE);
      await importPack(pool(), pack);
      const water = await queryOne<{ id: number }>(
        pool(),
        `SELECT id FROM items WHERE key = 'ja:word:水:みず'`,
      );
      const rows = await query(
        pool(),
        `SELECT key, position, origin, payload->'answer'->'tiles' AS tiles FROM exercises
         ORDER BY position`,
      );
      expect(rows).toEqual([
        {
          key: 'build-water',
          position: 0,
          origin: 'authored',
          tiles: [{ surface: '水', base: '水', reading: 'みず', itemId: water!.id }],
        },
        { key: 'type-water', position: 1, origin: 'authored', tiles: null },
      ]);
      const segmented = [{ surface: '水', base: '水', reading: 'みず' }];
      expect((await typeWater())!.payload.accept).toEqual([{ text: '水', tiles: segmented }]);

      const [built, typed] = exercises(pack);
      const exported = exercises(await exportPack(pool(), 'ja-en'));
      expect(exported).toEqual([
        built,
        { ...typed, payload: { ...typed!.payload, accept: [{ text: '水', tiles: segmented }] } },
      ]);
    });

    it('keeps author-edited answer tiles on re-import and segments changed text', async () => {
      const pack = await readPack(FIXTURE);
      await importPack(pool(), pack);
      const edited = [{ surface: '水', base: '水', reading: 'すい' }];
      await query(
        pool(),
        `UPDATE exercises SET payload = jsonb_set(payload, '{accept,0,tiles}', $1)
         WHERE key = 'type-water'`,
        [JSON.stringify(edited)],
      );
      await importPack(pool(), pack);
      expect((await typeWater())!.payload.accept[0]!.tiles).toEqual(edited);

      exercises(pack)[1]!.payload.accept = [{ text: 'お水' }];
      await importPack(pool(), pack);
      expect((await typeWater())!.payload.accept[0]!.tiles).not.toEqual(edited);
    });

    it('keeps report-accepted answers the pack lacks on re-import, without duplicates (FR-229)', async () => {
      const pack = await readPack(FIXTURE);
      expect(await importPack(pool(), pack)).toEqual({ acceptedAnswersKept: [] });
      // What accepting an answer report does to an authored exercise (#251: marked).
      const accepted = {
        text: 'みず',
        tiles: [{ surface: 'みず', base: 'みず', reading: 'みず' }],
        source: 'report',
      };
      await query(
        pool(),
        `UPDATE exercises SET payload = jsonb_set(payload, '{accept}', payload->'accept' || $1::jsonb)
         WHERE key = 'type-water'`,
        [JSON.stringify([accepted])],
      );

      const kept = [{ lesson: 'ja-en:n5:ordering:words', exercise: 'type-water', text: 'みず' }];
      expect(await importPack(pool(), pack)).toEqual({ acceptedAnswersKept: kept });
      const texts = async () => (await typeWater())!.payload.accept.map((a) => a.text);
      expect(await texts()).toEqual(['水', 'みず']);
      expect((await typeWater())!.payload.accept[1]).toEqual(accepted);
      // A second import keeps it again and adds no copy.
      expect(await importPack(pool(), pack)).toEqual({ acceptedAnswersKept: kept });
      expect(await texts()).toEqual(['水', 'みず']);

      // Export keeps the marker, so the answer survives a move to another server.
      const exported = await exportPack(pool(), 'ja-en');
      expect((exercises(exported)[1]!.payload.accept as unknown[])[1]).toEqual(accepted);

      // A pack that now lists the answer itself takes over: nothing is kept or duplicated, and
      // the pack's entry (here without the marker) is what is stored.
      exercises(pack)[1]!.payload.accept = [{ text: '水' }, { text: 'みず' }];
      expect(await importPack(pool(), pack)).toEqual({ acceptedAnswersKept: [] });
      expect(await texts()).toEqual(['水', 'みず']);
      expect((await typeWater())!.payload.accept[1]!.source).toBeUndefined();
      // Now the pack owns it, so deleting it from the pack removes it.
      exercises(pack)[1]!.payload.accept = [{ text: '水' }];
      expect(await importPack(pool(), pack)).toEqual({ acceptedAnswersKept: [] });
      expect(await texts()).toEqual(['水']);
    });

    it('drops a stored answer the pack no longer lists, unless a report accepted it (#251)', async () => {
      const pack = await readPack(FIXTURE);
      exercises(pack)[1]!.payload.accept = [{ text: '水' }, { text: 'みす' }];
      await importPack(pool(), pack);
      const texts = async () => (await typeWater())!.payload.accept.map((a) => a.text);
      expect(await texts()).toEqual(['水', 'みす']);
      const reported = { text: 'お水', tiles: [], source: 'report' };
      await query(
        pool(),
        `UPDATE exercises SET payload = jsonb_set(payload, '{accept}', payload->'accept' || $1::jsonb)
         WHERE key = 'type-water'`,
        [JSON.stringify([reported])],
      );

      // The author corrects みす to みず in the pack: the old entry goes, the reported one stays.
      exercises(pack)[1]!.payload.accept = [{ text: '水' }, { text: 'みず' }];
      expect(await importPack(pool(), pack)).toEqual({
        acceptedAnswersKept: [
          { lesson: 'ja-en:n5:ordering:words', exercise: 'type-water', text: 'お水' },
        ],
      });
      expect(await texts()).toEqual(['水', 'みず', 'お水']);
    });

    it('drops stored accepted answers when the exercise changes type, and skips malformed ones', async () => {
      const pack = await readPack(FIXTURE);
      await importPack(pool(), pack);
      const stored = [
        { text: 'みず', tiles: [], source: 'report' },
        { tiles: [], source: 'report' },
        'みず',
      ];
      await query(
        pool(),
        `UPDATE exercises SET payload = jsonb_set(payload, '{accept}', payload->'accept' || $1::jsonb)
         WHERE key = 'type-water'`,
        [JSON.stringify(stored)],
      );
      expect((await importPack(pool(), pack)).acceptedAnswersKept).toHaveLength(1);
      expect((await typeWater())!.payload.accept.map((a) => a.text)).toEqual(['水', 'みず']);

      await query(pool(), `UPDATE exercises SET type = 'other' WHERE key = 'type-water'`);
      expect(await importPack(pool(), pack)).toEqual({ acceptedAnswersKept: [] });
      expect((await typeWater())!.payload.accept.map((a) => a.text)).toEqual(['水']);
    });

    describe('pinned exercises (#355)', () => {
      const reported = {
        text: 'みず',
        tiles: [{ surface: 'みず', base: 'みず', reading: 'みず' }],
        source: 'report',
      };
      const pinPayload = {
        prompt: 'water',
        before: '',
        after: 'を飲む',
        sentenceId: 1,
        accept: [{ text: '水' }, { text: '御水' }],
      };
      const listenPayload = {
        prompt: 'water',
        options: [{ text: '水' }, { text: '火' }, { text: '木' }, { text: '土' }],
        correct: 0,
        audio: { text: '水', reading: 'みず', sentenceId: 1 },
      };
      // Imports the fixture, then pins an exercise in its second unit's lesson.
      const pin = async (type = 'fill_blank', payload: JsonObject = pinPayload) => {
        await importPack(pool(), await readPack(FIXTURE));
        const row = await insertExercise(pool(), {
          lessonId: await lessonId(pool(), 'ja-en:n5:ordering:words'),
          type,
          origin: 'pinned',
          payload,
        });
        return row.key!;
      };
      const pinRow = (key: string) =>
        queryOne<{ origin: string; original_payload: unknown; payload: { accept: unknown[] } }>(
          pool(),
          'SELECT origin, original_payload, payload FROM exercises WHERE key = $1',
          [key],
        );

      it.each<[string, JsonObject]>([
        ['fill_blank', pinPayload],
        ['listen_choose', listenPayload],
      ])(
        'round trips a %s pin into an empty database without any sentenceId',
        async (type, payload) => {
          const key = await pin(type, payload);
          const exported = await exportPack(pool(), 'ja-en');
          const out = exercises(exported).find((e) => e.key === key)!;
          expect(JSON.stringify(exported)).not.toContain('sentenceId');
          expect(out.payload).toMatchObject({ prompt: 'water' });

          await truncateAll(pool());
          await importPack(pool(), exported);
          const row = await pinRow(key);
          expect(row!.origin).toBe('authored');
          expect(JSON.stringify(row!.payload)).not.toContain('sentenceId');
          expect(row!.payload).toMatchObject({ prompt: 'water' });
          if (type === 'fill_blank') expect(row!.payload.accept).toHaveLength(2);
          else expect(row!.payload).toMatchObject({ correct: 0, audio: { reading: 'みず' } });
        },
      );

      it('keeps the pin, its original and a report-accepted answer on same-database re-import', async () => {
        const key = await pin();
        await query(
          pool(),
          `UPDATE exercises SET payload = jsonb_set(payload, '{accept}', payload->'accept' || $1::jsonb)
           WHERE key = $2`,
          [JSON.stringify([reported]), key],
        );
        const before = await pinRow(key);
        const exported = await exportPack(pool(), 'ja-en');
        const exp = exercises(exported).find((e) => e.key === key)!;
        // The pack lacks the report-accepted answer.
        exp.payload.accept = (exp.payload.accept as { source?: string }[]).filter(
          (a) => a.source !== 'report',
        );

        const result = await importPack(pool(), exported);
        expect(result.acceptedAnswersKept).toEqual([
          { lesson: 'ja-en:n5:ordering:words', exercise: key, text: 'みず' },
        ]);
        const after = await pinRow(key);
        expect(after!.origin).toBe('pinned');
        expect(after!.original_payload).toEqual(before!.original_payload);
        expect(after!.payload.accept).toContainEqual(reported);
      });

      it('does not export an item-level pin', async () => {
        await importPack(pool(), await readPack(FIXTURE));
        const item = await queryOne<{ id: number }>(pool(), 'SELECT id FROM items LIMIT 1');
        await query(
          pool(),
          `INSERT INTO exercises (key, item_id, type, origin, payload, original_payload)
           VALUES ('item-pin', $1, 'fill_blank', 'pinned', $2, $2)`,
          [item!.id, pinPayload],
        );
        const keys = exercises(await exportPack(pool(), 'ja-en')).map((e) => e.key);
        expect(keys).toEqual(['build-water', 'type-water']);
      });
    });

    it('archives an exercise dropped from the pack and restores it in place', async () => {
      const pack = await readPack(FIXTURE);
      await importPack(pool(), pack);
      const before = await typeWater();
      const dropped = exercises(pack).pop()!;
      await importPack(pool(), pack);
      const archived = () =>
        query(pool(), 'SELECT key, archived_at IS NOT NULL AS archived FROM exercises ORDER BY id');
      expect(await archived()).toEqual([
        { key: 'build-water', archived: false },
        { key: 'type-water', archived: true },
      ]);
      expect(exercises(await exportPack(pool(), 'ja-en'))).toHaveLength(1);

      exercises(pack).push(dropped);
      await importPack(pool(), pack);
      expect((await typeWater())!.id).toBe(before!.id);
      expect(await archived()).toEqual([
        { key: 'build-water', archived: false },
        { key: 'type-water', archived: false },
      ]);
    });
  });

  it('replaces the supplementary words with the pack list (FR-234)', async () => {
    const pack = await readPack(FIXTURE);
    await importPack(pool(), pack);
    pack.supplementaryWords = [
      { level: 'N5', written: '父', reading: 'ちち' },
      { level: 'N5', written: 'どんな', reading: 'どんな' },
    ];
    await importPack(pool(), pack);
    expect((await exportPack(pool(), 'ja-en')).supplementaryWords).toEqual([
      { level: 'N5', written: 'どんな', reading: 'どんな' },
      { level: 'N5', written: '父', reading: 'ちち' },
    ]);
  });

  it('round trips the blocklist unchanged and drops words removed from the pack (FR-237)', async () => {
    const pack = await readPack(FIXTURE);
    expect(pack.blockedWords).toEqual(['ばか', '殺す']);
    await importPack(pool(), pack);
    const dir = await tmp();
    await writePack(dir, await exportPack(pool(), 'ja-en'));
    expect((await readPack(dir)).blockedWords).toEqual(['ばか', '殺す']);

    await importPack(pool(), { ...pack, blockedWords: ['殺す'] });
    expect(await query(pool(), 'SELECT lang, word FROM blocked_words')).toEqual([
      { lang: 'ja', word: '殺す' },
    ]);
  });

  it('archives a lesson removed from the pack and leaves progress unchanged', async () => {
    const pack = await readPack(FIXTURE);
    await importPack(pool(), pack);
    await seedProgress(pool(), ['ja-en:kana:hiragana:a-i']);
    const progress = await snapshot(pool(), PROGRESS_TABLES);
    const removedId = await lessonId(pool(), 'ja-en:kana:hiragana:a-i');

    unit(pack, 'ja-en:kana:hiragana').lessons.shift();
    await importPack(pool(), pack);

    const lessons = await query(
      pool(),
      `SELECT id, key, position, archived_at IS NOT NULL AS archived FROM lessons
       WHERE unit_id = (SELECT unit_id FROM lessons WHERE id = $1) ORDER BY position`,
      [removedId],
    );
    // The archived lesson keeps its id and moves after the active one.
    expect(lessons).toEqual([
      expect.objectContaining({ key: 'ja-en:kana:hiragana:review', position: 0, archived: false }),
      { id: removedId, key: 'ja-en:kana:hiragana:a-i', position: 1, archived: true },
    ]);
    expect(await snapshot(pool(), PROGRESS_TABLES)).toEqual(progress);
  });

  it('adds an N2 section by importing content alone, without touching progress (FR-244)', async () => {
    await importPack(pool(), await readPack(FIXTURE));
    await seedProgress(pool(), ['ja-en:kana:hiragana:a-i']);
    const progress = await snapshot(pool(), PROGRESS_TABLES);
    const sectionsBefore = await query(pool(), 'SELECT id, key FROM sections ORDER BY position');

    // The N2 fixture is the same course plus a section, unit, lesson and word: files only.
    const dir = await tmp();
    await cp(FIXTURE, dir, { recursive: true });
    await cp(join(__dirname, '../../test/fixtures/ja-en-n2'), dir, { recursive: true });
    await importPack(pool(), await readPack(dir));

    const sections = await query(
      pool(),
      'SELECT id, key, level_code FROM sections ORDER BY position',
    );
    expect(sections.slice(0, -1)).toEqual(sectionsBefore.map((s) => expect.objectContaining(s)));
    expect(sections.at(-1)).toEqual(expect.objectContaining({ key: 'ja-en:n2', level_code: 'N2' }));
    const lesson = await queryOne(
      pool(),
      `SELECT l.key, i.key AS item, i.level_code FROM lessons l
         JOIN units u ON u.id = l.unit_id JOIN sections s ON s.id = u.section_id
         JOIN lesson_items li ON li.lesson_id = l.id JOIN items i ON i.id = li.item_id
        WHERE s.key = 'ja-en:n2'`,
    );
    expect(lesson).toEqual({
      key: 'ja-en:n2:abstract:vague',
      item: 'ja:word:曖昧:あいまい',
      level_code: 'N2',
    });
    expect(await snapshot(pool(), PROGRESS_TABLES)).toEqual(progress);
  });

  it('adding a lesson to a completed unit keeps the unit and its completions', async () => {
    const pack = await readPack(FIXTURE);
    await importPack(pool(), pack);
    const hiragana = unit(pack, 'ja-en:kana:hiragana');
    await seedProgress(
      pool(),
      hiragana.lessons.map((l) => l.key),
    );
    const progress = await snapshot(pool(), PROGRESS_TABLES);
    const before = await query(pool(), 'SELECT * FROM units ORDER BY id');
    const lessonsBefore = await query(pool(), 'SELECT id, key, status FROM lessons ORDER BY id');

    hiragana.lessons.splice(1, 0, {
      key: 'ja-en:kana:hiragana:u-e',
      type: 'kana',
      title: 'う and え',
      status: 'published',
      items: [],
      exercises: [],
    });
    await importPack(pool(), pack);

    // The unit and every lesson the learner completed keep their ids, status and completion, and
    // nothing is archived, so the path's unlock rule (#24) still sees a completed unit followed
    // by an unlocked one. The new lesson is simply not completed yet.
    const after = await query(pool(), 'SELECT * FROM units ORDER BY id');
    expect(after.map(({ updated_at: _u, ...u }) => u)).toEqual(
      before.map(({ updated_at: _u, ...u }) => u),
    );
    const lessonsAfter = await query<{ id: number; key: string }>(
      pool(),
      'SELECT id, key, status FROM lessons WHERE archived_at IS NULL ORDER BY id',
    );
    expect(lessonsAfter.slice(0, lessonsBefore.length)).toEqual(lessonsBefore);
    expect(lessonsAfter.at(-1)!.key).toBe('ja-en:kana:hiragana:u-e');
    expect(await snapshot(pool(), PROGRESS_TABLES)).toEqual(progress);
  });

  it('re-importing an edited pack never changes progress tables', async () => {
    const pack = await readPack(FIXTURE);
    await importPack(pool(), pack);
    await seedProgress(pool(), ['ja-en:kana:hiragana:a-i', 'ja-en:n5:ordering:words']);
    const progress = await snapshot(pool(), PROGRESS_TABLES);

    // Retitle, move a lesson to another unit, drop a section, unit, item and sentence.
    const hiragana = unit(pack, 'ja-en:kana:hiragana');
    hiragana.title = 'Hiragana basics';
    hiragana.lessons.push(unit(pack, 'ja-en:n5:ordering').lessons[0]!);
    hiragana.lessons[2]!.items = [];
    hiragana.lessons[2]!.exercises = [];
    pack.units = [hiragana];
    pack.course.sections = pack.course.sections.slice(0, 1);
    pack.items = pack.items.filter((i) => i.key !== 'ja:word:水:みず' && i.type !== 'grammar');
    pack.sentences = [];
    pack.supplementaryWords = [];
    await importPack(pool(), pack);

    expect(await snapshot(pool(), PROGRESS_TABLES)).toEqual(progress);
    const archived = await query(
      pool(),
      `SELECT 'item' AS kind, key FROM items WHERE archived_at IS NOT NULL
       UNION ALL SELECT 'unit', key FROM units WHERE archived_at IS NOT NULL
       UNION ALL SELECT 'section', key FROM sections WHERE archived_at IS NOT NULL
       UNION ALL SELECT 'lesson', key FROM lessons WHERE archived_at IS NOT NULL
       ORDER BY 1, 2`,
    );
    expect(archived).toEqual([
      { kind: 'item', key: 'ja:grammar:te-kudasai' },
      { kind: 'item', key: 'ja:grammar:wo-kudasai' },
      { kind: 'item', key: 'ja:word:水:みず' },
      { kind: 'lesson', key: 'ja-en:n5:ordering:please' },
      { kind: 'section', key: 'ja-en:n5' },
      { kind: 'unit', key: 'ja-en:n5:ordering' },
    ]);
    // Only the authored sentence is archived; the imported one belongs to its importer.
    const sentences = await query(
      pool(),
      'SELECT source, archived_at IS NOT NULL AS archived FROM sentences ORDER BY id',
    );
    expect(sentences).toEqual([
      { source: 'tatoeba', archived: false },
      { source: null, archived: true },
    ]);
    // Nothing was deleted, and a re-added row comes back with its id.
    await importPack(pool(), await readPack(FIXTURE));
    expect(await query(pool(), 'SELECT key FROM lessons WHERE archived_at IS NOT NULL')).toEqual(
      [],
    );
    expect(await snapshot(pool(), PROGRESS_TABLES)).toEqual(progress);
  });

  it('never overwrites tiles an author has edited or reviewed', async () => {
    const pack = await readPack(FIXTURE);
    await importPack(pool(), pack);
    const tiles = () =>
      query<{ tokens: unknown[] }>(pool(), 'SELECT tokens FROM sentences ORDER BY id');
    const original = await tiles();

    const oneTile = [{ surface: '水です', base: '水です', reading: 'みずです' }];
    for (const s of pack.sentences) s.tiles = oneTile;
    await importPack(pool(), pack);
    // The first sentence is reviewed, so it keeps its tiles; the second takes the pack's.
    expect((await tiles()).map((r) => r.tokens)).toEqual([original[0]!.tokens, oneTile]);
    expect(await query(pool(), 'SELECT count(*)::int AS n FROM sentence_items')).toEqual([
      { n: 1 },
    ]);

    await query(pool(), 'UPDATE sentences SET tokens_edited = true WHERE source IS NULL');
    for (const s of pack.sentences) s.tiles = [{ surface: '水', base: '水', reading: 'みず' }];
    pack.sentences[1]!.tokensEdited = false;
    await importPack(pool(), pack);
    expect((await tiles())[1]!.tokens).toEqual(oneTile);
    const flags = await queryOne(
      pool(),
      'SELECT tokens_edited FROM sentences WHERE source IS NULL',
    );
    expect(flags).toEqual({ tokens_edited: true });
  });

  it('exports only the imported sentences an author has touched', async () => {
    await importPack(pool(), await readPack(FIXTURE));
    const course = await queryOne<{ id: number }>(pool(), 'SELECT id FROM courses');
    const reviewed = await queryOne<{ attribution: SentenceAttribution }>(
      pool(),
      `SELECT attribution FROM sentences WHERE source = 'tatoeba'`,
    );
    await insertSentence(pool(), {
      courseId: course!.id,
      text: '火です。',
      tokens: [],
      translation: 'It is fire.',
      source: 'tatoeba',
      sourceId: '9999',
      attribution: reviewed!.attribution,
      grammar: [],
      vocabLevelCode: 'N5',
      grammarLevelCode: null,
    });

    const exported = await exportPack(pool(), 'ja-en');
    // The reviewed imported sentence and the authored one; the untouched import is left out.
    expect(exported.sentences.map((s) => s.text)).toEqual(['水をください。', '水です。']);
  });

  it('turns on the edited flags when a pack changes an imported sentence (DR-11)', async () => {
    const pack = await readPack(FIXTURE);
    await importPack(pool(), pack);
    const imported = pack.sentences[0]!;
    imported.translation = 'Some water, please.';
    imported.text = '水をください！';
    pack.sentences[1]!.text = '水だ。';
    await importPack(pool(), pack);

    const flags = await query(
      pool(),
      `SELECT source, edited, translation_edited, tokens_edited FROM sentences
       WHERE archived_at IS NULL ORDER BY id`,
    );
    // The reviewed sentence keeps its tiles, so tokens_edited stays off; authored ones get no flags.
    expect(flags).toEqual([
      { source: 'tatoeba', edited: true, translation_edited: true, tokens_edited: false },
      { source: null, edited: false, translation_edited: false, tokens_edited: false },
    ]);

    await query(
      pool(),
      `UPDATE sentences SET review_status = 'unreviewed' WHERE source IS NOT NULL`,
    );
    imported.tiles = [{ surface: '水', base: '水', reading: 'みず' }];
    await importPack(pool(), pack);
    const tiles = await queryOne(
      pool(),
      `SELECT tokens_edited FROM sentences WHERE source IS NOT NULL`,
    );
    expect(tiles).toEqual({ tokens_edited: true });
  });

  it('lists the words that no sentence uses, by level (#504)', async () => {
    const pack = await readPack(FIXTURE);
    await importPack(pool(), pack);
    const course = await queryOne<{ id: number }>(pool(), 'SELECT id FROM courses');
    const listed = async () => (await wordsWithoutSentence(pool(), 'ja-en')).split('\n');
    const before = await listed();
    expect(before.at(-1)).toBe(`${before.length - 1} word(s) without a sentence`);

    const word = (key: string, levelCode: string | null) =>
      insertItem(pool(), {
        courseId: course!.id,
        key,
        type: 'word',
        levelCode,
        data: {},
        source: 'jmdict',
        datasetVersion: '2026-10-01',
      });
    const used = await word('ja:word:犬:いぬ', 'N5');
    await word('ja:word:猫:ねこ', 'N5');
    await word('ja:word:鳥:とり', null); // on no list, so never taught
    const sentence = await queryOne<{ id: number }>(
      pool(),
      `UPDATE sentences SET archived_at = NULL
        WHERE id = (SELECT min(id) FROM sentences) RETURNING id`,
    );
    await query(pool(), 'INSERT INTO sentence_items (sentence_id, item_id) VALUES ($1, $2)', [
      sentence!.id,
      used.id,
    ]);
    const added = async () => (await listed()).filter((l) => !before.includes(l)).slice(0, -1);
    expect(await added()).toEqual(['N5 ja:word:猫:ねこ']);

    // An archived sentence does not count.
    await query(pool(), 'UPDATE sentences SET archived_at = now() WHERE id = $1', [sentence!.id]);
    expect(await added()).toContain('N5 ja:word:犬:いぬ');
    await expect(wordsWithoutSentence(pool(), 'xx-en')).rejects.toThrow('no course xx-en');
  });

  it('applies overrides to dataset-imported items', async () => {
    const pack = await readPack(FIXTURE);
    await importPack(pool(), pack);
    const course = await queryOne<{ id: number }>(pool(), 'SELECT id FROM courses');
    await insertItem(pool(), {
      courseId: course!.id,
      key: 'ja:kanji:水',
      type: 'kanji',
      levelCode: 'N5',
      data: {
        character: '水',
        meanings: ['water'],
        onReadings: ['スイ'],
        kunReadings: ['みず'],
        strokeCount: 4,
      },
      source: 'kanjidic2',
      datasetVersion: '2026-10-01',
    });
    pack.items.push({
      key: 'ja:kanji:水',
      type: 'kanji',
      level: null,
      overrides: { meanings: ['water', 'aqua'] },
    });
    await importPack(pool(), pack);

    const kanji = await queryOne(
      pool(),
      `SELECT data, overrides, archived_at FROM items WHERE key = 'ja:kanji:水'`,
    );
    expect(kanji).toMatchObject({ overrides: { meanings: ['water', 'aqua'] }, archived_at: null });
    const exported = await exportPack(pool(), 'ja-en');
    expect(exported.items).toContainEqual({
      key: 'ja:kanji:水',
      type: 'kanji',
      level: null,
      overrides: { meanings: ['water', 'aqua'] },
    });

    // Dropping the entry leaves the imported item alone: it belongs to its importer.
    pack.items.pop();
    await importPack(pool(), pack);
    expect(
      await queryOne(pool(), `SELECT archived_at FROM items WHERE key = 'ja:kanji:水'`),
    ).toEqual({
      archived_at: null,
    });
  });

  it("keeps an item's report-accepted answers when a re-import changes its glosses (#303)", async () => {
    const pack = await readPack(FIXTURE);
    await importPack(pool(), pack);
    const course = await queryOne<{ id: number }>(pool(), 'SELECT id FROM courses');
    await insertItem(pool(), {
      courseId: course!.id,
      key: 'ja:kanji:生',
      type: 'kanji',
      levelCode: 'N5',
      data: {
        character: '生',
        meanings: ['life'],
        onReadings: ['セイ'],
        kunReadings: ['い.きる'],
        strokeCount: 5,
      },
      source: 'kanjidic2',
      datasetVersion: '2026-10-01',
    });
    // As accepting a report from "What does the kanji 生 mean?" stores it (FR-229).
    await query(
      pool(),
      `UPDATE items SET overrides = '{"alsoAccepted": {"meaning": ["raw", "fresh"]}}'
        WHERE key = 'ja:kanji:生'`,
    );
    // The pack changes the glosses, now teaching "fresh" (so that entry is dropped).
    pack.items.push({
      key: 'ja:kanji:生',
      type: 'kanji',
      level: null,
      overrides: { meanings: ['life', 'birth', 'fresh'] },
    });
    await importPack(pool(), pack);
    const stored = async () =>
      (await queryOne<{ overrides: object }>(
        pool(),
        `SELECT overrides FROM items WHERE key = 'ja:kanji:生'`,
      ))!.overrides;
    expect(await stored()).toEqual({
      meanings: ['life', 'birth', 'fresh'],
      alsoAccepted: { meaning: ['raw'] },
    });
    // Export writes the kept answer, so a round trip keeps it without duplicating it.
    const exported = await exportPack(pool(), 'ja-en');
    expect(exported.items).toContainEqual({
      key: 'ja:kanji:生',
      type: 'kanji',
      level: null,
      overrides: { meanings: ['life', 'birth', 'fresh'], alsoAccepted: { meaning: ['raw'] } },
    });
    await importPack(pool(), exported);
    expect(await stored()).toEqual({
      meanings: ['life', 'birth', 'fresh'],
      alsoAccepted: { meaning: ['raw'] },
    });
  });

  it('lets an also-accepted answer the last pack listed follow the pack (#303)', async () => {
    const pack = await readPack(FIXTURE);
    const water = pack.items.find((i) => i.key === 'ja:word:水:みず')!;
    water.data = { ...water.data, alsoAccepted: { reading: ['すい'] } };
    await importPack(pool(), pack);
    // Accepting "H2O" copied the merged list, the pack's すい with it, into the overrides.
    await query(
      pool(),
      `UPDATE items SET overrides = overrides ||
         '{"alsoAccepted": {"reading": ["すい"], "meaning": ["H2O"]}}'::jsonb
        WHERE key = 'ja:word:水:みず'`,
    );
    delete water.data!.alsoAccepted;
    await importPack(pool(), pack);
    const row = await queryOne<{ overrides: { alsoAccepted?: object } }>(
      pool(),
      `SELECT overrides FROM items WHERE key = 'ja:word:水:みず'`,
    );
    expect(row!.overrides.alsoAccepted).toEqual({ meaning: ['H2O'] });
  });

  it('imports a pack linking dataset items on an empty database in the documented order', async () => {
    // FR-227, FR-234: the lesson links KanjiVG kana and a kana-level supplementary JMdict word,
    // and 水 is an override of the JMdict item, so none of them exist before the dataset imports.
    const fixture = await readPack(FIXTURE);
    const pack: ContentPack = {
      ...fixture,
      items: fixture.items
        .filter((i) => !i.key.startsWith('ja:kana:'))
        .map((i) => (i.key === 'ja:word:水:みず' ? { ...i, level: null, data: undefined } : i)),
      units: fixture.units.map((u) => ({
        ...u,
        lessons: u.lessons.map((l) =>
          l.key === 'ja-en:kana:hiragana:a-i'
            ? { ...l, items: [...l.items, 'ja:word:人:ひと'] }
            : l,
        ),
      })),
      supplementaryWords: [
        ...fixture.supplementaryWords,
        { level: 'kana', written: '人', reading: 'ひと' },
      ],
    };
    await expect(importPack(pool(), pack)).rejects.toThrow(
      /item ja:word:水:みず: no imported word/,
    );
    const withoutOverride = {
      ...pack,
      items: pack.items.filter((i) => i.key !== 'ja:word:水:みず'),
    };
    await expect(importPack(pool(), withoutOverride)).rejects.toThrow(/no active item ja:kana:あ/);

    await importPack(pool(), pack, true);
    expect(await query(pool(), 'SELECT key FROM units')).toEqual([]);
    const datasets = { courseKey: 'ja-en' };
    await importKanjidic2(pool(), { ...datasets, file: join(DATASETS, 'kanjidic2.xml') });
    await importLevelLists(pool(), { ...datasets, ceiling: 'N3', dir: join(DATASETS, 'tanos') });
    await importJmdict(pool(), { ...datasets, file: join(DATASETS, 'jmdict.xml') });
    await importKanjiVg(pool(), { ...datasets, file: join(DATASETS, 'kanjivg.xml') });
    await importPack(pool(), pack);

    const linked = await query(
      pool(),
      `SELECT i.key FROM lesson_items li JOIN items i ON i.id = li.item_id
       WHERE li.lesson_id = $1 ORDER BY li.position`,
      [await lessonId(pool(), 'ja-en:kana:hiragana:a-i')],
    );
    expect(linked).toEqual([
      { key: 'ja:kana:あ' },
      { key: 'ja:kana:い' },
      { key: 'ja:word:人:ひと' },
    ]);
    const word = await queryOne(
      pool(),
      `SELECT level_code FROM items WHERE key = 'ja:word:人:ひと'`,
    );
    expect(word).toEqual({ level_code: 'kana' });
  });

  it('reports schema errors with file, line and path', async () => {
    const dir = await tmp();
    await cp(FIXTURE, dir, { recursive: true });
    await writeFile(
      join(dir, 'units/02-ordering.yaml'),
      'key: u\nsection: ja-en:n5\ntitle: U\nlessons:\n  - { key: l, type: boss, title: L }\n',
    );
    await writeFile(join(dir, 'grammar/broken.md'), 'no front matter');
    await writeFile(join(dir, 'items/word.yaml'), '- key: [unclosed');

    const err = await readPack(dir).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ContentPackError);
    const problems = (err as ContentPackError).problems;
    expect(problems).toEqual([
      expect.stringMatching(/^units\/02-ordering\.yaml:5: lessons\.0\.type: Invalid option/),
      expect.stringMatching(/^items\/word\.yaml:1: Flow sequence/),
      'grammar/broken.md: (root): expected YAML front matter between --- lines',
    ]);
  });

  it.each<[string, (pack: ContentPack) => void, string, ('unit' | 'lesson')?]>([
    [
      'an unknown item key in a lesson',
      (p) => p.units[0]!.lessons[0]!.items.push('ja:kana:ん'),
      'lesson ja-en:kana:hiragana:a-i: no active item ja:kana:ん in the course',
    ],
    [
      'an unknown item key in a tile',
      (p) => (p.sentences[1]!.tiles[0]!.item = 'ja:word:x'),
      'sentence "水です。" tile: no active item ja:word:x in the course',
    ],
    [
      'an unknown item key in an exercise',
      (p) =>
        (p.units[1]!.lessons[0]!.exercises[0]!.payload.distractors = [
          { surface: '火', base: '火', reading: 'ひ', item: 'ja:word:x' },
        ]),
      'lesson ja-en:n5:ordering:words exercise build-water: no active item ja:word:x in the course',
    ],
    [
      'an exercise payload its type rejects',
      (p) => (p.units[1]!.lessons[0]!.exercises[0]!.payload.acceptedOrders = [[1]]),
      'lesson ja-en:n5:ordering:words exercise build-water: payload.acceptedOrders: Each accepted order lists distinct answer tile indexes',
    ],
    [
      'word bank answer text without tiles',
      (p) =>
        delete (p.units[1]!.lessons[0]!.exercises[0]!.payload.answer as { tiles?: unknown }).tiles,
      'lesson ja-en:n5:ordering:words exercise build-water: payload.answer.tiles: write the tiles: only accept-list answers are segmented at import, and acceptedOrders index the tiles',
    ],
    [
      'reorder answer text without tiles',
      (p) =>
        (p.units[1]!.lessons[0]!.exercises[0] = {
          key: 'order-water',
          type: 'reorder',
          payload: {
            prompt: 'I drink water',
            answer: { text: '水を飲む' },
            acceptedOrders: [[0, 1, 2]],
          },
        }),
      'lesson ja-en:n5:ordering:words exercise order-water: payload.answer.tiles: write the tiles: only accept-list answers are segmented at import, and acceptedOrders index the tiles',
    ],
    [
      'an item named by id in an exercise',
      (p) =>
        (p.units[1]!.lessons[0]!.exercises[1]!.payload.accept = [
          { text: '水', tiles: [{ surface: '水', base: '水', reading: 'みず', itemId: 1 }] },
        ]),
      'lesson ja-en:n5:ordering:words exercise type-water: name the item by key (item: <key>), not itemId',
    ],
    [
      'an unknown exercise type',
      (p) => (p.units[1]!.lessons[0]!.exercises[0]!.type = 'boss'),
      'lesson ja-en:n5:ordering:words exercise build-water: Unknown exercise type "boss"',
    ],
    [
      'a duplicate exercise key in a lesson',
      (p) => p.units[1]!.lessons[0]!.exercises.push(p.units[1]!.lessons[0]!.exercises[0]!),
      'duplicate exercise build-water in lesson ja-en:n5:ordering:words',
    ],
    [
      'item data the plugin rejects',
      (p) => (p.items[0]!.data = { character: 'あ', script: 'hiragana' }),
      'item ja:kana:あ: data.romaji: Invalid input: expected string, received undefined',
    ],
    [
      'an item type the plugin lacks',
      (p) => (p.items[0]!.type = 'radical'),
      'item ja:kana:あ: Language plugin "ja" has no item type "radical"',
    ],
    [
      'an override for an item no importer created',
      (p) => p.items.push({ key: 'ja:kanji:火', type: 'kanji', level: null, overrides: {} }),
      'item ja:kanji:火: no imported kanji item with this key',
    ],
    [
      'an unknown section',
      (p) => (p.units[0]!.section = 'ja-en:n9'),
      'unit ja-en:kana:hiragana: unknown section ja-en:n9',
    ],
    [
      'a duplicate lesson key',
      (p) => p.units[1]!.lessons.push(p.units[0]!.lessons[0]!),
      'duplicate lesson ja-en:kana:hiragana:a-i',
    ],
    [
      'a duplicate authored sentence',
      (p) => p.sentences.push({ ...p.sentences[1]!, translation: 'Water.' }),
      'duplicate sentence 水です。',
    ],
    [
      'a duplicate imported sentence',
      (p) => p.sentences.push({ ...p.sentences[0]!, text: '水を。' }),
      'duplicate sentence tatoeba:4702',
    ],
    ['a duplicate blocked word', (p) => p.blockedWords.push('ばか'), 'duplicate blocked word ばか'],
    [
      'a supplementary word at a level no section has',
      (p) => p.supplementaryWords.push({ level: 'n4', written: '母', reading: 'はは' }),
      'supplementary word 母:はは: no section has level n4',
    ],
    [
      'a unit key that belongs to another course',
      () => {},
      'unit ja-en:kana:hiragana belongs to another course',
      'unit',
    ],
    [
      'a lesson key that belongs to another course',
      () => {},
      'lesson ja-en:kana:hiragana:a-i belongs to another course',
      'lesson',
    ],
    [
      'an unknown plugin',
      (p) => (p.course.plugin = 'xx'),
      'course.yaml: plugin: unknown plugin xx',
    ],
  ])('rejects %s and writes nothing', async (...[, edit, problem, other]) => {
    // Rest parameters: a fourth named parameter would make Jest wait for a done callback.
    const pack = await readPack(FIXTURE);
    if (other) await importPack(pool(), otherCourse(pack, other));
    const before = await snapshot(pool(), CONTENT_TABLES);
    edit(pack);
    await expect(importPack(pool(), pack)).rejects.toMatchObject({ problems: [problem] });
    expect(await snapshot(pool(), CONTENT_TABLES)).toEqual(before);
  });

  it('reports a missing course.yaml by name', async () => {
    const dir = await tmp();
    await expect(readPack(dir)).rejects.toMatchObject({
      problems: ['course.yaml: (root): file not found'],
    });
  });

  it('fails a pack that still has an audio/ folder; packs carry no recordings (#274)', async () => {
    const dir = await tmp();
    await cp(FIXTURE, dir, { recursive: true });
    await mkdir(join(dir, 'audio'));
    await writeFile(join(dir, 'audio/clips.yaml'), '[]');
    await expect(readPack(dir)).rejects.toMatchObject({
      problems: [
        'audio/: (root): packs carry no recordings; remove the audio/ folder and upload them in the app instead',
      ],
    });
  });

  it('import and export leave uploaded recordings alone and write no audio (#274)', async () => {
    await importPack(pool(), await readPack(FIXTURE));
    const item = await queryOne<{ id: number }>(pool(), 'SELECT id FROM items ORDER BY id LIMIT 1');
    await query(
      pool(),
      `INSERT INTO audio_assets (owner_type, owner_id, voice, path, origin, text_hash)
       VALUES ('item', $1, NULL, 'audio/item/up.opus', 'uploaded', 'x')`,
      [item!.id],
    );
    const before = await snapshot(pool(), { audio_assets: 'id' });
    await importPack(pool(), await readPack(FIXTURE));
    const exported = await exportPack(pool(), 'ja-en');
    expect(exported).not.toHaveProperty('audio');
    expect(await snapshot(pool(), { audio_assets: 'id' })).toEqual(before);
    const dir = await tmp();
    await writePack(dir, exported);
    expect(await readPack(dir)).toBeDefined();
  });

  it('rejects an export of an unknown course', async () => {
    await expect(exportPack(pool(), 'xx-en')).rejects.toMatchObject({
      problems: ['no course xx-en'],
    });
  });
});
