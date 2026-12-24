import { execFile } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { query, queryOne } from '../../db/db';
import { describeWithDb, useTestDatabase } from '../../test/db';
import type { ContentPack } from '@manabi/core';
import { withStory } from '../../test/stories';
import { spanish } from '@manabi/lang-es/src/server';
import { russian } from '@manabi/lang-ru/src/server';
import { japanese } from '@manabi/lang-ja/src/server';
import { lintPack, lintWarnings } from './lint';
import { readPack, writePack } from './packFiles';
import { insertItem } from './queries';
import type { JsonObject } from './rows';
import { importPack } from './service';

// FR-228 content lint over small fixture packs: the clean fixture, edited one problem at a time.

const FIXTURE = join(__dirname, '../../test/fixtures/ja-en');
const CONTENT = join(__dirname, '../../../../../content');
const tmpDirs: string[] = [];

afterAll(async () => {
  for (const dir of tmpDirs) await rm(dir, { recursive: true, force: true });
});

/** A copy of the fixture with `edits` applied: each replaces `from` with `to` in a file. */
async function fixture(...edits: [file: string, from: string, to: string][]): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'manabi-lint-'));
  tmpDirs.push(dir);
  await cp(FIXTURE, dir, { recursive: true });
  for (const [file, from, to] of edits) {
    const text = await readFile(join(dir, file), 'utf8');
    if (!text.includes(from)) throw new Error(`${file} has no ${from}`);
    await writeFile(join(dir, file), text.replace(from, to));
  }
  return dir;
}

const UNKNOWN_LESSON_ITEM: [string, string, string] = [
  'units/01-hiragana.yaml',
  'items: [ja:kana:あ, ja:kana:い]',
  'items: [ja:kana:ん, ja:kana:い]',
];

// Reading or checking a whole course takes seconds, more with each level and on a busy machine.
const WHOLE_PACK = 120_000;
const read = new Map<string, Promise<ContentPack>>();
/** A course of this repository, read once for all the tests here. */
function course(name: string): Promise<ContentPack> {
  const pack = read.get(name) ?? readPack(join(CONTENT, name));
  read.set(name, pack);
  return pack;
}

/** Runs `fn` while the Japanese plugin voices only `types` (FR-240: the plugin names its voiced item types). */
async function withVoiced<T>(types: string[], fn: () => Promise<T>): Promise<T> {
  const original = japanese.voicedItemTypes;
  (japanese as { voicedItemTypes: readonly string[] }).voicedItemTypes = types;
  try {
    return await fn();
  } finally {
    (japanese as { voicedItemTypes: readonly string[] }).voicedItemTypes = original;
  }
}

describe('pack lint file checks', () => {
  it(
    'passes the fixture and content/ja-en',
    async () => {
      expect(await lintPack(FIXTURE, null)).toEqual([]);
      expect(await lintPack(join(CONTENT, 'ja-en'), null)).toEqual([]);
    },
    WHOLE_PACK,
  );

  it.each([
    { name: 'es-en', plugin: spanish, id: 'conjugation' },
    { name: 'ru-en', plugin: russian, id: 'conjugation' },
    { name: 'ru-en', plugin: russian, id: 'cases' },
  ])(
    'passes content/$name, which has the page its $id mode starts from (#528, #568)',
    async ({ name, plugin, id }) => {
      expect(await lintPack(join(CONTENT, name), null)).toEqual([]);
      const { items, units } = await course(name);
      const mode = plugin.practiceModes!.find((m) => m.id === id)!;
      const { teachingItemKey } = mode.options![0]!;
      expect(items.map((i) => i.key)).toContain(teachingItemKey);
      const unit = units.filter((u) => u.key.startsWith(`${name}:a1:`))[
        mode.recommendedFrom.unit - 1
      ]!;
      expect(unit.lessons.flatMap((l) => l.items ?? [])).toContain(teachingItemKey);
    },
    WHOLE_PACK,
  );

  // Tiles are compared exactly, so “es” and “Es” in one exercise would refuse a right answer.
  it.each(['es-en', 'ru-en'])(
    'content/%s has no two tiles that differ only in a capital letter (#528)',
    async (name) => {
      const { units } = await course(name);
      const clashes = units
        .flatMap((u) => u.lessons)
        .flatMap((l) => l.exercises ?? [])
        .filter((e) => {
          const { tiles = [] } = e.payload as { tiles?: { surface: string }[] };
          const surfaces = new Set(tiles.map((t) => t.surface));
          return new Set([...surfaces].map((x) => x.toLowerCase())).size < surfaces.size;
        });
      expect(clashes.map((e) => e.key)).toEqual([]);
    },
    WHOLE_PACK,
  );

  it(
    'content/ja-en has the grammar point each conjugation form names (#398)',
    async () => {
      const { items } = await course('ja-en');
      const keys = new Set(items.map((i) => i.key));
      const options = japanese.practiceModes!.find((m) => m.id === 'conjugation')!.options!;
      expect(options.filter((o) => !keys.has(o.teachingItemKey!))).toEqual([]);
    },
    WHOLE_PACK,
  );

  it("passes the small Spanish pack: a word's audio text comes from its plugin (FR-240, FR-242)", async () => {
    expect(await lintPack(join(__dirname, '../../../../web/e2e/fixtures/es-en'), null)).toEqual([]);
  });

  it('reports schema errors with file and line', async () => {
    const dir = await fixture(['units/02-ordering.yaml', 'type: vocabulary', 'type: boss']);
    expect(await lintPack(dir, null)).toEqual([
      expect.stringMatching(/^units\/02-ordering\.yaml:6: lessons\.0\.type: Invalid option/),
    ]);
  });

  it('reports invalid exercise payloads with file, line and path', async () => {
    const dir = await fixture(
      ['units/02-ordering.yaml', 'answerLanguage: target', 'answerLanguage: ja'],
      ['units/02-ordering.yaml', 'tiles: [{ surface: 水,', 'tiles: [{'],
    );
    const label = 'lesson ja-en:n5:ordering:words exercise';
    expect(await lintPack(dir, null)).toEqual([
      expect.stringMatching(
        new RegExp(
          `^units/02-ordering\\.yaml:16: ${label} build-water: payload\\.answer\\.tiles\\.0\\.surface: `,
        ),
      ),
      expect.stringMatching(
        new RegExp(`^units/02-ordering\\.yaml:23: ${label} type-water: payload\\.answerLanguage: `),
      ),
    ]);
  });

  it('reports YAML syntax errors with file and line', async () => {
    const dir = await fixture(['units/02-ordering.yaml', 'title: Ordering', 'title: [']);
    expect(await lintPack(dir, null)).toEqual([
      expect.stringMatching(/^units\/02-ordering\.yaml:4: /),
    ]);
  });

  it('reports the checks it shares with import, with file and line', async () => {
    const dir = await fixture(
      ['units/02-ordering.yaml', 'section: ja-en:n5', 'section: ja-en:n9'],
      ['items/kana.yaml', 'romaji: i', 'romaji: I'],
      ['lists/blocked-words.yaml', '- 殺す', '- 殺す\n- ばか'],
    );
    expect(await lintPack(dir, null)).toEqual([
      'lists/blocked-words.yaml:3: duplicate blocked word ばか',
      'units/02-ordering.yaml:2: unit ja-en:n5:ordering: unknown section ja-en:n9',
      expect.stringMatching(/^items\/kana\.yaml:8: item ja:kana:い: data\.romaji: /),
    ]);
  });

  it('reports an unknown or duplicate topic key (FR-245)', async () => {
    const unknown = await fixture(['items/word.yaml', 'topics: [water-things]', 'topics: [nope]']);
    expect(await lintPack(unknown, null)).toEqual([
      'items/word.yaml:6: item ja:word:水:みず: unknown topic nope',
    ]);

    const dup = await fixture(['course.yaml', '  - key: empty', '  - key: water-things']);
    expect(await lintPack(dup, null)).toEqual(['course.yaml:19: duplicate topic water-things']);

    // Schema: a repeated tag on one item.
    const twice = await fixture([
      'items/word.yaml',
      'topics: [water-things]',
      'topics: [water-things, water-things]',
    ]);
    expect(await lintPack(twice, null)).toEqual([
      expect.stringMatching(/^items\/word\.yaml:\d+: .*Each topic once/),
    ]);
  });

  it('reports a repeated topic in grammar front matter (FR-245)', async () => {
    const dir = await fixture([
      'grammar/te-kudasai.md',
      'topics: [water-things]',
      'topics: [water-things, water-things]',
    ]);
    expect(await lintPack(dir, null)).toEqual([
      expect.stringMatching(/^grammar\/te-kudasai\.md:\d+: .*Each topic once/),
    ]);
  });

  it("reports bad also-accepted answers in an item's data or overrides (#303)", async () => {
    const field = (alsoAccepted: string) =>
      fixture([
        'items/word.yaml',
        'meanings: [water, cold water] }] }',
        `meanings: [water, cold water] }], alsoAccepted: ${alsoAccepted} }`,
      ]);
    expect(await lintPack(await field('{ meaning: [H2O], reading: [すい] }'), null)).toEqual([]);
    for (const [bad, path] of [
      ['{ meaning: [""] }', 'alsoAccepted.meaning.0'],
      ['{ meaning: [H2O, h2o] }', 'alsoAccepted.meaning.1'],
      ['{ meaning: [Cold Water] }', 'alsoAccepted.meaning.0'],
      ['{ reading: [みず] }', 'alsoAccepted.reading.0'],
      ['{ usage: [x] }', 'alsoAccepted'],
      ['{ meaning: [" raw"] }', 'alsoAccepted.meaning.0'],
    ]) {
      expect(await lintPack(await field(bad!), null)).toEqual([
        expect.stringContaining(`items/word.yaml:4: item ja:word:水:みず: data.${path}: `),
      ]);
    }
  });

  it('reports grammar data problems at the front matter', async () => {
    const dir = await fixture(['grammar/wo-kudasai.md', 'pattern: 〜をください', 'pattern: 123']);
    expect(await lintPack(dir, null)).toEqual([
      expect.stringMatching(
        /^grammar\/wo-kudasai\.md:2: item ja:grammar:wo-kudasai: data\.pattern: /,
      ),
    ]);
  });

  it('reports a blocked word in an authored sentence, not in an imported one', async () => {
    // です is in the authored sentence 水です。; を only in the imported 水をください。.
    const dir = await fixture(['lists/blocked-words.yaml', '- 殺す', '- 殺す\n- です\n- を']);
    expect(await lintPack(dir, null)).toEqual([
      'sentences.yaml:29: sentence "水です。": blocked word です',
    ]);
  });

  it('reports an exercise item not taught in its lesson or an earlier published one (FR-048)', async () => {
    const exercise = (key: string, text: string, item: string) =>
      `\n    exercises:\n      - key: ${key}\n        type: typed_answer\n        payload:\n          prompt: answer\n          answerLanguage: target\n          accept: [{ text: ${text}, tiles: [{ surface: ${text}, base: ${text}, reading: ${text}, item: ${item} }] }]`;
    const inPlease = (text: string, item: string): [string, string, string] => [
      'units/02-ordering.yaml',
      'items: [ja:grammar:wo-kudasai]',
      `items: [ja:grammar:wo-kudasai]${exercise('recall', text, item)}`,
    ];
    const notTaught = (where: string, lesson: string, key: string, item: string) =>
      `${where}: lesson ${lesson} exercise ${key}: item ${item} is not taught in this lesson or an earlier published one`;

    // A later lesson's item.
    const later = await fixture([
      'units/01-hiragana.yaml',
      'items: [ja:kana:あ, ja:kana:い]',
      `items: [ja:kana:あ, ja:kana:い]${exercise('early', '水', 'ja:word:水:みず')}`,
    ]);
    expect(await lintPack(later, null)).toEqual([
      notTaught('units/01-hiragana.yaml:17', 'ja-en:kana:hiragana:a-i', 'early', 'ja:word:水:みず'),
    ]);
    // An earlier published lesson's item passes.
    expect(await lintPack(await fixture(inPlease('あ', 'ja:kana:あ')), null)).toEqual([]);
    // The ordering unit is a draft, so its first lesson teaches nothing to the next one.
    expect(await lintPack(await fixture(inPlease('水', 'ja:word:水:みず')), null)).toEqual([
      notTaught(
        'units/02-ordering.yaml:35',
        'ja-en:n5:ordering:please',
        'recall',
        'ja:word:水:みず',
      ),
    ]);
    // Path order follows the sections in course.yaml, not the unit file names.
    const n5First = await fixture(inPlease('あ', 'ja:kana:あ'), [
      'course.yaml',
      '  - key: ja-en:kana\n    title: Kana\n    level: kana\n  - key: ja-en:n5\n    title: N5\n    level: N5',
      '  - key: ja-en:n5\n    title: N5\n    level: N5\n  - key: ja-en:kana\n    title: Kana\n    level: kana',
    ]);
    expect(await lintPack(n5First, null)).toEqual([
      notTaught('units/02-ordering.yaml:35', 'ja-en:n5:ordering:please', 'recall', 'ja:kana:あ'),
    ]);
  });

  it('reports a refresher item not taught in an earlier published lesson (FR-041, #270)', async () => {
    // The fixture's review lesson refreshes い from the lesson before it, which passes.
    expect(await lintPack(FIXTURE, null)).toEqual([]);
    const own = await fixture([
      'units/01-hiragana.yaml',
      'items: [ja:kana:あ, ja:kana:い]',
      'items: [ja:kana:あ, ja:kana:い]\n    refresherItems: [ja:kana:あ, ja:word:水:みず]',
    ]);
    const message = (key: string) =>
      `lesson ja-en:kana:hiragana:a-i refresher ${key} is not taught in an earlier published lesson`;
    expect(await lintPack(own, null)).toEqual([
      `units/01-hiragana.yaml:11: ${message('ja:kana:あ')}`,
      `units/01-hiragana.yaml:11: ${message('ja:word:水:みず')}`,
    ]);
  });

  it('reports a blocked word in exercise tiles and text (FR-237)', async () => {
    const dir = await fixture(
      ['lists/blocked-words.yaml', '- 殺す', '- 殺す\n- 火'],
      ['units/02-ordering.yaml', 'prompt: water', 'prompt: 火'],
      ['units/02-ordering.yaml', 'accept: [{ text: 水 }]', 'accept: [{ text: 火 }]'],
    );
    const label = 'lesson ja-en:n5:ordering:words exercise';
    expect(await lintPack(dir, null)).toEqual([
      `units/02-ordering.yaml:17: ${label} build-water: blocked word 火`,
      `units/02-ordering.yaml:22: ${label} type-water: blocked word 火 in "火"`,
      `units/02-ordering.yaml:24: ${label} type-water: blocked word 火 in "火"`,
    ]);
  });

  it('checks the item types the plugin voices, not a fixed word type (FR-240)', async () => {
    const noReading = await fixture(['items/word.yaml', 'reading: みず, ', '']);
    const problems = await lintPack(noReading, null);
    expect(problems).toContain(
      'items/word.yaml:1: item ja:word:水:みず: no reading to generate audio from',
    );
    const unvoiced = await withVoiced(['vocab'], () => lintPack(noReading, null));
    expect(unvoiced.join('\n')).not.toContain('no reading to generate audio from');

    // Another voiced type is checked in its place: a kana item without its character has no reading.
    const noKana = await fixture(
      ['items/word.yaml', 'reading: みず, ', ''],
      ['items/kana.yaml', 'character: あ, ', ''],
    );
    const kanaOnly = await withVoiced(['kana'], () => lintPack(noKana, null));
    expect(kanaOnly).toContain(
      'items/kana.yaml:1: item ja:kana:あ: no reading to generate audio from',
    );
    expect(kanaOnly.join('\n')).not.toContain('ja:word:水:みず: no reading');
  });

  it('reports a sentence or authored word without a reading', async () => {
    const noTiles = await fixture([
      'sentences.yaml',
      '  tiles:\n    - { surface: 水, base: 水, reading: みず, item: ja:word:水:みず }\n    - { surface: です, base: です, reading: です }\n  challengeOverride',
      '  tiles: []\n  challengeOverride',
    ]);
    expect(await lintPack(noTiles, null)).toEqual([
      'sentences.yaml:28: sentence "水です。": no reading to generate audio from',
    ]);

    const noReading = await fixture(['items/word.yaml', 'reading: みず, ', '']);
    expect(await lintPack(noReading, null)).toEqual([
      expect.stringMatching(/^items\/word\.yaml:4: item ja:word:水:みず: data\.reading: /),
      'items/word.yaml:1: item ja:word:水:みず: no reading to generate audio from',
    ]);
  });

  it('leaves links to items the pack does not author to the database checks', async () => {
    expect(await lintPack(await fixture(UNKNOWN_LESSON_ITEM), null)).toEqual([]);
  });
});

describeWithDb('pack lint database checks', () => {
  const pool = useTestDatabase();

  /** Imports the fixture and gives its kana stroke data, so the fixture lints clean. */
  async function importFixture(): Promise<number> {
    await importPack(pool(), await readPack(FIXTURE));
    await query(
      pool(),
      `INSERT INTO stroke_data (item_id, strokes)
       SELECT id, '{"strokes": [], "medians": []}' FROM items WHERE key LIKE 'ja:kana:%'`,
    );
    return (await queryOne<{ id: number }>(pool(), 'SELECT id FROM courses'))!.id;
  }

  /** An item a dataset importer would have created. */
  const importItem = (courseId: number, key: string, type: string, data: JsonObject) =>
    insertItem(pool(), {
      courseId,
      key,
      type,
      levelCode: 'N5',
      data,
      source: 'test',
      datasetVersion: '1',
    });

  const kanji = {
    character: '水',
    meanings: ['water'],
    onReadings: ['スイ'],
    kunReadings: ['みず'],
    strokeCount: 4,
  };

  it('passes the imported fixture with stroke data', async () => {
    await importFixture();
    expect(await lintPack(FIXTURE, pool())).toEqual([]);
  });

  it('reports a course that is not in the database', async () => {
    expect(await lintPack(FIXTURE, pool())).toEqual([
      'course.yaml:2: course ja-en is not in the database: import the pack and the datasets first',
    ]);
  });

  it('reports character items without stroke data, authored or imported', async () => {
    const courseId = await importFixture();
    await query(pool(), 'DELETE FROM stroke_data');
    await importItem(courseId, 'ja:kanji:水', 'kanji', kanji);
    const dir = await fixture([
      'units/02-ordering.yaml',
      'items: [ja:word:水:みず]',
      'items: [ja:word:水:みず, ja:kanji:水]',
    ]);
    expect(await lintPack(dir, pool())).toEqual([
      `items/kana.yaml:1: item ja:kana:あ: no stroke data for あ (import the pack, then the course's stroke data)`,
      `items/kana.yaml:5: item ja:kana:い: no stroke data for い (import the pack, then the course's stroke data)`,
      `units/02-ordering.yaml:8: item ja:kanji:水: no stroke data for 水 (import the pack, then the course's stroke data)`,
    ]);
  });

  it('reports links to items the course does not have, in lessons, tiles and related', async () => {
    await importFixture();
    const dir = await fixture(
      UNKNOWN_LESSON_ITEM,
      [
        'sentences.yaml',
        '{ surface: です, base: です, reading: です }',
        '{ surface: です, base: です, reading: です, item: ja:word:x }',
      ],
      ['grammar/wo-kudasai.md', 'related: [ja:grammar:te-kudasai]', 'related: [ja:grammar:nai]'],
    );
    expect(await lintPack(dir, pool())).toEqual([
      'units/01-hiragana.yaml:10: lesson ja-en:kana:hiragana:a-i: no item ja:kana:ん in the course',
      'sentences.yaml:30: sentence "水です。" tile: no item ja:word:x in the course',
      'grammar/wo-kudasai.md:4: item ja:grammar:wo-kudasai related: no item ja:grammar:nai in the course',
    ]);
  });

  it('reports overrides for items no importer created, or that the plugin rejects', async () => {
    const courseId = await importFixture();
    await importItem(courseId, 'ja:kanji:水', 'kanji', kanji);
    await query(
      pool(),
      `INSERT INTO stroke_data (item_id, strokes) SELECT id, '{}' FROM items WHERE key = 'ja:kanji:水'`,
    );
    const dir = await fixture([
      'items/word.yaml',
      '- key: ja:word:水:みず',
      '- key: ja:kanji:火\n  type: kanji\n- key: ja:kanji:水\n  type: kanji\n  overrides: { strokeCount: 0 }\n- key: ja:word:水:みず',
    ]);
    expect(await lintPack(dir, pool())).toEqual([
      'items/word.yaml:1: item ja:kanji:火: no imported kanji item with this key',
      expect.stringMatching(/^items\/word\.yaml:5: item ja:kanji:水: data\.strokeCount: /),
    ]);
  });

  it('reports overrides for an item the pack authored before, as import does', async () => {
    await importFixture();
    const dir = await fixture([
      'items/kana.yaml',
      '  level: kana\n  data: { character: あ, script: hiragana, romaji: a }\n',
      '',
    ]);
    expect(await lintPack(dir, pool())).toEqual([
      'items/kana.yaml:1: item ja:kana:あ: no imported kana item with this key',
    ]);
  });

  it('checks the item types the plugin voices, not a fixed word type (FR-240)', async () => {
    const courseId = await importFixture();
    await importItem(courseId, 'ja:vocab:火:ひ', 'vocab', { written: '火' });
    const dir = await fixture([
      'units/02-ordering.yaml',
      'items: [ja:word:水:みず]',
      'items: [ja:word:水:みず, ja:vocab:火:ひ]',
    ]);
    expect(await lintPack(dir, pool())).toEqual([]);
    expect(await withVoiced(['vocab'], () => lintPack(dir, pool()))).toEqual([
      'units/02-ordering.yaml:8: item ja:vocab:火:ひ: no reading to generate audio from',
    ]);
  });

  it('reports an imported word without a reading', async () => {
    const courseId = await importFixture();
    // Imported data is validated at import, so only a broken row lacks its reading.
    await importItem(courseId, 'ja:word:火:ひ', 'word', {
      written: '火',
      senses: [{ meanings: ['fire'] }],
    });
    const dir = await fixture([
      'units/02-ordering.yaml',
      'items: [ja:word:水:みず]',
      'items: [ja:word:水:みず, ja:word:火:ひ]',
    ]);
    expect(await lintPack(dir, pool())).toEqual([
      'units/02-ordering.yaml:8: item ja:word:火:ひ: no reading to generate audio from',
    ]);
  });

  it('counts an uploaded clip as a way to voice a word or sentence without a reading (#170)', async () => {
    const courseId = await importFixture();
    await importItem(courseId, 'ja:word:火:ひ', 'word', {
      written: '火',
      senses: [{ meanings: ['fire'] }],
    });
    const dir = await fixture(
      [
        'units/02-ordering.yaml',
        'items: [ja:word:水:みず]',
        'items: [ja:word:水:みず, ja:word:火:ひ]',
      ],
      [
        'sentences.yaml',
        '  tiles:\n    - { surface: 水, base: 水, reading: みず, item: ja:word:水:みず }\n    - { surface: です, base: です, reading: です }\n  challengeOverride',
        '  tiles: []\n  challengeOverride',
      ],
    );
    const missing = [
      'sentences.yaml:28: sentence "水です。": no reading to generate audio from',
      'units/02-ordering.yaml:8: item ja:word:火:ひ: no reading to generate audio from',
    ];
    expect(await lintPack(dir, pool())).toEqual(missing);

    // A clip for another owner changes nothing; an uploaded one for each of these passes them.
    const upload = (type: string, table: string, where: string) =>
      query(
        pool(),
        `INSERT INTO audio_assets (owner_type, owner_id, voice, path, origin, text_hash)
         SELECT $1, id, NULL, 'audio/' || $1 || '/' || id || '.opus', 'uploaded', 'x'
         FROM ${table} WHERE ${where}`,
        [type],
      );
    await upload('item', 'items', `key = 'ja:word:水:みず'`);
    expect(await lintPack(dir, pool())).toEqual(missing);
    // A generated clip is no recording.
    await query(
      pool(),
      `INSERT INTO audio_assets (owner_type, owner_id, voice, path, origin, text_hash)
       SELECT 'sentence', id, 'jf_alpha', 'audio/sentence/g.opus', 'generated', 'x'
       FROM sentences WHERE text = '水です。'`,
    );
    expect(await lintPack(dir, pool())).toEqual(missing);
    await upload('sentence', 'sentences', `text = '水です。'`);
    await upload('item', 'items', `key = 'ja:word:火:ひ'`);
    expect(await lintPack(dir, pool())).toEqual([]);
    // Without a database the file-only rule still applies.
    expect(await lintPack(dir, null)).toEqual([missing[0]]);
  });
});

// FR-253: stories in pack lint. Problems fail the lint; level warnings only print.
describe('pack lint of stories', () => {
  const STORY_FILE = 'stories/water.yaml';

  /** The fixture with the water story; `edit` changes the pack before it is written. */
  async function storyPack(edit: (pack: ContentPack) => void = () => {}): Promise<string> {
    const dir = await fixture();
    const pack = withStory(await readPack(dir));
    edit(pack);
    await writePack(dir, pack);
    return dir;
  }
  const publishOrdering = (pack: ContentPack) => {
    const ordering = pack.units.find((u) => u.key === 'ja-en:n5:ordering')!;
    ordering.status = 'published';
    for (const lesson of ordering.lessons) lesson.status = 'published';
  };

  it('passes a story whose items and grammar are taught by its recommended unit', async () => {
    const dir = await storyPack(publishOrdering);
    expect(await lintPack(dir, null)).toEqual([]);
    expect(await lintWarnings(dir)).toEqual([]);
  });

  it('warns, without a problem, about items and grammar a published path does not teach yet', async () => {
    // The ordering unit is a draft, so nothing teaches the story's items by its unit.
    const dir = await storyPack();
    expect(await lintPack(dir, null)).toEqual([]);
    const warnings = await lintWarnings(dir);
    const missing = (key: string, text: string) =>
      expect.stringMatching(
        new RegExp(
          `^warning: ${STORY_FILE}:\\d+: story ja-en:story:water sentence "${text}": ${key} is not taught by ja-en:n5:ordering$`,
        ),
      );
    expect(warnings).toEqual([
      missing('ja:word:水:みず', '水です。'),
      missing('ja:word:水:みず', '水をください。'),
      missing('ja:grammar:wo-kudasai', '水をください。'),
    ]);
  });

  it('warns only about what is missing: a lesson after the recommended unit does not count', async () => {
    const dir = await storyPack((pack) => {
      publishOrdering(pack);
      // Grammar comes from a lesson of the same, published unit; drop it from the path order by
      // putting the recommendation on the first unit.
      pack.stories![0]!.recommendedFrom = 'ja-en:kana:hiragana';
    });
    expect(await lintWarnings(dir)).toHaveLength(3);
    const draftLesson = await storyPack((pack) => {
      publishOrdering(pack);
      pack.units.find((u) => u.key === 'ja-en:n5:ordering')!.lessons[1]!.status = 'draft';
    });
    expect(await lintWarnings(draftLesson)).toEqual([
      expect.stringContaining('ja:grammar:wo-kudasai is not taught by'),
    ]);
  });

  it('reports story problems with the story file and line', async () => {
    const unknownUnit = await storyPack((pack) => {
      pack.stories![0]!.recommendedFrom = 'ja-en:n5:nope';
    });
    expect(await lintPack(unknownUnit, null)).toEqual([
      `${STORY_FILE}:4: story ja-en:story:water: unknown unit ja-en:n5:nope`,
    ]);
    // lintPack reports the unit; the warning check has nothing to compare it with.
    expect(await lintWarnings(unknownUnit)).toEqual([]);

    const schema = await storyPack();
    const file = join(schema, STORY_FILE);
    await writeFile(
      file,
      (await readFile(file, 'utf8')).replace('key: ja-en:story:water', 'key: Bad Key'),
    );
    expect(await lintPack(schema, null)).toEqual([
      expect.stringMatching(new RegExp(`^${STORY_FILE}:\\d+: key: `)),
    ]);
  });

  it('reports a blocked word in a story sentence like an authored one (FR-237)', async () => {
    const dir = await storyPack((pack) => {
      pack.blockedWords = [...pack.blockedWords, 'ありがとう'];
    });
    expect(await lintPack(dir, null)).toEqual([
      expect.stringMatching(
        new RegExp(`^${STORY_FILE}:\\d+: sentence "ありがとう。": blocked word ありがとう$`),
      ),
    ]);
  });

  it('reports a story file that cannot be read as no warnings', async () => {
    const dir = await storyPack();
    await writeFile(join(dir, STORY_FILE), 'key: [');
    expect(await lintWarnings(dir)).toEqual([]);
    expect(await lintPack(dir, null)).toEqual([expect.stringMatching(/^stories\/water\.yaml:/)]);
  });

  it('gives no warnings for a pack directory that cannot be read', async () => {
    await expect(lintWarnings(join(tmpdir(), 'manabi-no-such-pack-dir'))).resolves.toEqual([]);
  });
});

describeWithDb('pack lint of stories against the database', () => {
  const pool = useTestDatabase();

  it('reports a story tile that names an item the course lacks', async () => {
    const dir = await fixture();
    await importPack(pool(), await readPack(dir));
    const pack = withStory(await readPack(dir));
    await writePack(dir, pack);
    const forStory = async () =>
      (await lintPack(dir, pool())).filter((p) => p.startsWith('stories/'));
    expect(await forStory()).toEqual([]);

    pack.stories![0]!.paragraphs[0]![0]!.tiles[0]!.item = 'ja:word:火:ひ';
    await writePack(dir, pack);
    expect(await forStory()).toEqual([
      expect.stringMatching(
        /^stories\/water\.yaml:\d+: sentence "水です。" tile: no item ja:word:火:ひ in the course$/,
      ),
    ]);
  });
});

// FR-228, FR-253: `manabi pack lint` exit code counts problems, not warnings.
describe('manabi pack lint command', () => {
  const run = (dir: string) =>
    new Promise<{ code: number | null; stdout: string }>((resolve) => {
      const env = { ...process.env };
      delete env.DATABASE_URL;
      execFile(
        join(__dirname, '../../../../../node_modules/.bin/tsx'),
        [join(__dirname, '../../cli.ts'), 'pack', 'lint', dir],
        { env },
        (error, stdout) => resolve({ code: error ? (error.code as number) : 0, stdout }),
      );
    });

  async function storyDir(edit: (pack: ContentPack) => void = () => {}): Promise<string> {
    const dir = await fixture();
    const pack = withStory(await readPack(dir));
    edit(pack);
    await writePack(dir, pack);
    return dir;
  }

  it('prints warnings and exits 0 when there are no problems', async () => {
    const { code, stdout } = await run(await storyDir());
    expect(code).toBe(0);
    expect(stdout.match(/^warning: stories\/water\.yaml:/gm)).toHaveLength(3);
  }, 30_000);

  it('exits 1 on a problem, and still prints the warnings', async () => {
    const dir = await storyDir((pack) => {
      pack.stories![0]!.recommendedFrom = 'ja-en:n5:nope';
      pack.stories![0]!.paragraphs[0]![0]!.tiles[0]!.item = 'ja:word:火:ひ';
    });
    const { code, stdout } = await run(dir);
    expect(code).toBe(1);
    expect(stdout).toContain('unknown unit ja-en:n5:nope');
  }, 30_000);
});
