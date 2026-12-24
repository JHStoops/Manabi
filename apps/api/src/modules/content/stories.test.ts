import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ContentPack } from '@manabi/core';
import { packStorySchema } from '@manabi/core';
import { query, queryOne } from '../../db/db';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { WATER_STORY, withStory } from '../../test/stories';
import { listChallengeSentences } from '../courses/queries';
import { listExampleSentences } from '../library/queries';
import { listSentences } from '../lessons/queries';
import { findItemSentence } from '../reports/queries';
import { readPack, writePack } from './packFiles';
import { exportPack, importPack, packProblems } from './service';

// FR-253 (#296): stories in content packs: files, problems, import and export. Raw SQL here
// seeds and inspects tables; application code keeps its SQL in queries.ts files.

const FIXTURE = join(__dirname, '../../test/fixtures/ja-en');

describe('story pack files', () => {
  it('writes a story to stories/<slug>.yaml and reads it back unchanged', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'manabi-story-'));
    try {
      const pack = withStory(await readPack(FIXTURE));
      await writePack(dir, pack);
      expect(await readFile(join(dir, 'stories', 'water.yaml'), 'utf8')).toContain(
        'recommendedFrom: ja-en:n5:ordering',
      );
      expect((await readPack(dir)).stories).toEqual([packStorySchema.parse(WATER_STORY)]);
      // A pack without stories reads as an empty list, and a rewrite removes a dropped story.
      await writePack(dir, { ...pack, stories: [] });
      expect((await readPack(dir)).stories).toEqual([]);
      await expect(readFile(join(dir, 'stories', 'water.yaml'))).rejects.toThrow();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('reads the fixture, which has no stories folder, as no stories', async () => {
    expect((await readPack(FIXTURE)).stories).toEqual([]);
  });
});

describe('story pack problems', () => {
  it('passes a story of a known unit', async () => {
    expect(packProblems(withStory(await readPack(FIXTURE)))).toEqual([]);
  });

  it('reports an unknown recommended unit, a duplicate story and a repeated sentence', async () => {
    const pack = await readPack(FIXTURE);
    expect(
      packProblems(withStory(pack, { recommendedFrom: 'ja-en:n5:nope' })).map((p) => p.message),
    ).toEqual(['story ja-en:story:water: unknown unit ja-en:n5:nope']);

    expect(
      packProblems({ ...pack, stories: [WATER_STORY, WATER_STORY] }).map((p) => p.message),
    ).toEqual(expect.arrayContaining(['duplicate story ja-en:story:water']));

    const [first] = WATER_STORY.paragraphs[0]!;
    const repeated = withStory(pack, { paragraphs: [[first!, first!]] });
    expect(packProblems(repeated).map((p) => p.message)).toEqual([
      'duplicate sentence in story ja-en:story:water 水です。',
    ]);
  });
});

describeWithDb('story import and export (FR-253, DR-12)', () => {
  const pool = useTestDatabase();
  const sql = <R extends object = { id: number }>(text: string, params: unknown[] = []) =>
    query<R>(pool(), text, params);

  const storySentences = () =>
    sql<{
      text: string;
      source: string | null;
      story_paragraph: number;
      story_position: number;
      tokens: { itemId?: number }[];
      archived: boolean;
      grammar: string[];
    }>(
      `SELECT text, source, story_paragraph, story_position, tokens, grammar,
              archived_at IS NOT NULL AS archived
         FROM sentences WHERE story_id IS NOT NULL ORDER BY story_position`,
    );

  it('stores story sentences as authored rows with tiles, place and links', async () => {
    await importPack(pool(), withStory(await readPack(FIXTURE)));
    const water = await queryOne<{ id: number; key: string }>(
      pool(),
      `SELECT id, key FROM items WHERE key = 'ja:word:水:みず'`,
    );
    expect(
      await sql(`SELECT key, title, icon, source, licence, url, archived_at FROM stories`),
    ).toEqual([
      {
        key: 'ja-en:story:water',
        title: 'Water',
        icon: '💧',
        source: 'Manabi',
        licence: 'CC0',
        url: 'https://example.com/water',
        archived_at: null,
      },
    ]);
    const rows = await storySentences();
    expect(rows.map((r) => [r.text, r.story_paragraph, r.story_position, r.source])).toEqual([
      ['水です。', 0, 0, null],
      ['水をください。', 0, 1, null],
      ['ありがとう。', 1, 2, null],
    ]);
    expect(rows[0]!.tokens[0]).toMatchObject({ surface: '水', itemId: water!.id });
    expect(rows[1]!.grammar).toEqual(['ja:grammar:wo-kudasai']);
    // The story's own 水です。 is a different row from the pack's authored one of that text.
    expect(await sql(`SELECT 1 FROM sentences WHERE text = '水です。'`)).toHaveLength(2);
    expect(
      await sql(
        `SELECT 1 FROM sentence_items si JOIN sentences s ON s.id = si.sentence_id
                  WHERE s.story_id IS NOT NULL AND si.item_id = $1`,
        [water!.id],
      ),
    ).toHaveLength(2);
  });

  it('round trips: import, export, import yields identical rows', async () => {
    await importPack(pool(), withStory(await readPack(FIXTURE)));
    const snapshot = async () => ({
      stories: await sql(`SELECT * FROM stories ORDER BY id`),
      sentences: await sql(`SELECT * FROM sentences ORDER BY id`),
      links: await sql(`SELECT * FROM sentence_items ORDER BY sentence_id, item_id`),
    });
    const strip = (rows: object[]) =>
      rows.map((row) =>
        Object.fromEntries(Object.entries(row).filter(([k]) => k !== 'updated_at')),
      );
    const before = await snapshot();
    const exported = await exportPack(pool(), 'ja-en');
    expect(exported.stories).toEqual([packStorySchema.parse(WATER_STORY)]);

    const dir = await mkdtemp(join(tmpdir(), 'manabi-story-'));
    try {
      await writePack(dir, exported);
      await importPack(pool(), await readPack(dir));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
    const after = await snapshot();
    expect(strip(after.stories)).toEqual(strip(before.stories));
    expect(strip(after.sentences)).toEqual(strip(before.sentences));
    expect(after.links).toEqual(before.links);
    expect(await exportPack(pool(), 'ja-en')).toEqual(exported);
  });

  it('keeps story sentences out of sentences.yaml and the exported sentences', async () => {
    await importPack(pool(), withStory(await readPack(FIXTURE)));
    const exported = await exportPack(pool(), 'ja-en');
    expect(exported.sentences.map((s) => s.text)).toEqual(['水をください。', '水です。']);
    expect(exported.sentences.some((s) => s.text === 'ありがとう。')).toBe(false);
    const dir = await mkdtemp(join(tmpdir(), 'manabi-story-'));
    try {
      await writePack(dir, exported);
      expect(await readFile(join(dir, 'sentences.yaml'), 'utf8')).not.toContain('ありがとう');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('does not archive story sentences when the pack lists no authored sentences, nor the reverse', async () => {
    const pack = withStory(await readPack(FIXTURE));
    await importPack(pool(), pack);
    await importPack(pool(), { ...pack, sentences: [] });
    expect((await storySentences()).map((s) => s.archived)).toEqual([false, false, false]);
    // The pack's own sentence of the same text is archived, the story's is not.
    expect(
      await sql(`SELECT archived_at IS NOT NULL AS archived FROM sentences
                  WHERE text = '水です。' ORDER BY story_id NULLS FIRST`),
    ).toEqual([{ archived: true }, { archived: false }]);
  });

  it('keeps story sentences out of lesson, challenge, example and pin sentence pools', async () => {
    await importPack(pool(), withStory(await readPack(FIXTURE)));
    const course = await queryOne<{ id: number }>(pool(), `SELECT id FROM courses`);
    const water = await queryOne<{ id: number; key: string }>(
      pool(),
      `SELECT id FROM items WHERE key = 'ja:word:水:みず'`,
    );
    // Challenging by override, so only the story filter can keep these out.
    await sql(`UPDATE sentences SET challenge_override = true, grammar_level_code = 'N5'`);
    const inStory = new Set(
      (await sql(`SELECT id FROM sentences WHERE story_id IS NOT NULL`)).map((r) => r.id),
    );
    expect(inStory.size).toBe(3);
    const challenge = (await listChallengeSentences(pool(), course!.id, ['N5'])).map((s) => s.id);
    expect(challenge).toHaveLength(2);
    expect(challenge.filter((id) => inStory.has(id))).toEqual([]);

    await sql(`UPDATE sentences SET challenge_override = NULL, grammar_level_code = NULL`);
    const ids = (rows: { id: number }[]) => rows.map((r) => r.id);
    const lesson = await listSentences(pool(), course!.id, 'N5', [water!], [water!.id]);
    const example = await listExampleSentences(pool(), {
      id: water!.id,
      key: 'ja:word:水:みず',
      course_id: course!.id,
    });
    for (const found of [ids(lesson), ids(example)]) {
      expect(found.length).toBeGreaterThan(0);
      expect(found.filter((id) => inStory.has(id))).toEqual([]);
    }
    // #305: a pin names the pack's 水です。, never the story's.
    const pinned = await findItemSentence(pool(), water!.id, '水です。');
    expect(pinned).not.toBeNull();
    expect(inStory.has(pinned!)).toBe(false);
  });

  it('keeps a reviewed story sentence reviewed on re-import, and inserts new ones unreviewed', async () => {
    const pack = withStory(await readPack(FIXTURE));
    await importPack(pool(), pack);
    const statuses = () =>
      sql<{ text: string; review_status: string }>(
        `SELECT text, review_status FROM sentences WHERE story_id IS NOT NULL ORDER BY story_position`,
      );
    expect((await statuses()).map((r) => r.review_status)).toEqual([
      'unreviewed',
      'unreviewed',
      'unreviewed',
    ]);
    await sql(`UPDATE sentences SET review_status = 'reviewed' WHERE text = '水をください。'`);
    // The pack also gains a sentence, which arrives unreviewed.
    const extra = { ...WATER_STORY.paragraphs[1]![0]!, text: '水です、ありがとう。' };
    await importPack(
      pool(),
      withStory(pack, {
        paragraphs: [WATER_STORY.paragraphs[0]!, [...WATER_STORY.paragraphs[1]!, extra]],
      }),
    );
    expect(await statuses()).toEqual([
      { text: '水です。', review_status: 'unreviewed' },
      { text: '水をください。', review_status: 'reviewed' },
      { text: 'ありがとう。', review_status: 'unreviewed' },
      { text: '水です、ありがとう。', review_status: 'unreviewed' },
    ]);
  });

  it("still applies the pack's reviewStatus to course sentences on re-import", async () => {
    const pack = await readPack(FIXTURE);
    await importPack(pool(), pack);
    const current = () =>
      sql<{ review_status: string }>(`SELECT review_status FROM sentences WHERE text = '水です。'`);
    const [before] = await current();
    const next = before!.review_status === 'reviewed' ? 'unreviewed' : 'reviewed';
    await importPack(pool(), {
      ...pack,
      sentences: pack.sentences.map((s) =>
        s.text === '水です。' ? { ...s, reviewStatus: next } : s,
      ),
    });
    expect((await current())[0]!.review_status).toBe(next);
  });

  it('archives a story dropped from the pack with its sentences, and brings it back', async () => {
    const pack = withStory(await readPack(FIXTURE));
    await importPack(pool(), pack);
    const [story] = await sql(`SELECT id FROM stories`);
    await importPack(pool(), { ...pack, stories: [] });
    expect(await sql(`SELECT archived_at IS NOT NULL AS archived FROM stories`)).toEqual([
      { archived: true },
    ]);
    expect((await storySentences()).map((s) => s.archived)).toEqual([true, true, true]);
    expect((await exportPack(pool(), 'ja-en')).stories).toEqual([]);

    await importPack(pool(), pack);
    expect(await sql(`SELECT id, archived_at IS NULL AS active FROM stories`)).toEqual([
      { id: story!.id, active: true },
    ]);
    expect((await storySentences()).map((s) => s.archived)).toEqual([false, false, false]);
    expect(await sql(`SELECT 1 FROM sentences WHERE story_id IS NOT NULL`)).toHaveLength(3);
  });

  it('archives a sentence cut from a story and reorders the rest', async () => {
    const pack = withStory(await readPack(FIXTURE));
    await importPack(pool(), pack);
    const [p0, p1] = WATER_STORY.paragraphs;
    await importPack(pool(), withStory(pack, { paragraphs: [p1!, [p0![1]!]] }));
    const rows = await storySentences();
    expect(rows.filter((s) => s.archived).map((s) => s.text)).toEqual(['水です。']);
    expect(
      rows.filter((s) => !s.archived).map((s) => [s.text, s.story_paragraph, s.story_position]),
    ).toEqual([
      ['ありがとう。', 0, 0],
      ['水をください。', 1, 1],
    ]);
    expect(
      (await exportPack(pool(), 'ja-en')).stories![0]!.paragraphs.map((p) => p.map((s) => s.text)),
    ).toEqual([['ありがとう。'], ['水をください。']]);
  });

  it('rejects a story tile naming an item the course lacks, and a story of another course', async () => {
    const pack = await readPack(FIXTURE);
    const bad = withStory(pack, {
      paragraphs: [
        [
          {
            ...WATER_STORY.paragraphs[0]![0]!,
            tiles: [{ surface: '火', base: '火', reading: 'ひ', item: 'ja:word:火:ひ' }],
          },
        ],
      ],
    });
    await expect(importPack(pool(), bad)).rejects.toThrow(/no active item ja:word:火:ひ/);

    await importPack(pool(), withStory(pack));
    const other = {
      ...pack,
      course: {
        ...pack.course,
        key: 'ja-xx',
        sections: [{ key: 'ja-xx:n5', title: 'N5', level: 'N5' }],
        topics: undefined,
      },
      units: [{ ...pack.units[1]!, key: 'ja-xx:u', section: 'ja-xx:n5', lessons: [] }],
      items: [],
      sentences: [],
      supplementaryWords: [],
      stories: [
        {
          ...WATER_STORY,
          recommendedFrom: 'ja-xx:u',
          paragraphs: [WATER_STORY.paragraphs[1]!],
        },
      ],
    } as ContentPack;
    await expect(importPack(pool(), other)).rejects.toThrow(
      'story ja-en:story:water belongs to another course',
    );
  });

  it('never writes progress tables when stories are imported, changed or dropped', async () => {
    const pack = withStory(await readPack(FIXTURE));
    await importPack(pool(), pack);
    const user = await seedUser(pool());
    const course = await queryOne<{ id: number }>(pool(), `SELECT id FROM courses`);
    const story = await queryOne<{ id: number }>(pool(), `SELECT id FROM stories`);
    const water = await queryOne<{ id: number }>(
      pool(),
      `SELECT id FROM items WHERE key = 'ja:word:水:みず'`,
    );
    await sql(`INSERT INTO enrollments (user_id, course_id, total_xp) VALUES ($1, $2, 30)`, [
      user.id,
      course!.id,
    ]);
    await sql(`INSERT INTO story_progress (user_id, story_id, position) VALUES ($1, $2, 2)`, [
      user.id,
      story!.id,
    ]);
    await sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       SELECT $1, $2, facet, 3, now() + interval '1 day'
         FROM unnest(ARRAY['meaning', 'reading', 'listening']) AS facet`,
      [user.id, water!.id],
    );
    const tables = [
      'story_progress',
      'item_progress',
      'enrollments',
      'review_log',
      'xp_events',
      'lesson_sessions',
    ];
    const snapshot = async () =>
      Promise.all(tables.map((t) => sql(`SELECT * FROM ${t} ORDER BY 1, 2`)));
    const before = await snapshot();

    await importPack(
      pool(),
      withStory(pack, { title: 'Water 2', paragraphs: [WATER_STORY.paragraphs[1]!] }),
    );
    await importPack(pool(), { ...pack, stories: [] });
    expect(await snapshot()).toEqual(before);
  });
});
