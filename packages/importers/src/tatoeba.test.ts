import path from 'node:path';
import { spanish } from '@manabi/lang-es';
import { japanese } from '@manabi/lang-ja';
import { parseTatoeba } from './tatoeba';

const dir = path.join(__dirname, '../fixtures/tatoeba');
const levels = ['N5', 'N4', 'N3', 'N2', 'N1'];
// 先生 is missing, so 私は先生です。 has an unknown word.
const wanted = [
  { level: 'N5', written: '水', reading: 'みず' },
  { level: 'N5', written: '私', reading: 'わたくし' },
  { level: 'N5', written: '私', reading: 'わたし' },
  { level: 'N5', written: '学生', reading: 'がくせい' },
  { level: 'N5', written: '今日', reading: 'きょう' },
  { level: 'N4', written: '暑い', reading: 'あつい' },
  { level: 'N4', written: '下さる', reading: 'くださる' },
];

describe('parseTatoeba (FR-235, FR-238, DR-11)', () => {
  it('keeps only native-owned, short, Latin-free sentences whose counted words are all known', async () => {
    const parsed = await parseTatoeba(dir, japanese, wanted, levels, []);

    expect(parsed.datasetVersion).toBe('2026-11-11');
    expect(parsed.dropped).toEqual({
      noTranslation: 1, // 4715: no link
      tooLong: 1, // 4740
      notNative: 2, // 112085 has no owner; the owner of 354378 declares no Japanese
      unsuited: 1, // 2975959: Latin letters
      blocked: 0,
      unknownWords: 1, // 155469: 先生
      enough: 0,
    });
    expect(parsed.sentences.map((s) => s.sentence.sourceId)).toEqual([
      '143718',
      '157843',
      '171592',
    ]);
  });

  it('reports the words that block the most sentences, and what each filter alone drops (FR-234)', async () => {
    const words = wanted.filter((w) => w.written !== '学生');
    const parsed = await parseTatoeba(dir, japanese, words, levels, []);
    const example = { sentences: 1, alone: 1 };
    expect(parsed.blockingWords).toEqual([
      { base: '先生', reading: 'せんせい', ...example, example: '私は先生です。' },
      { base: '学生', reading: 'がくせい', ...example, example: '私は学生です。' },
    ]);
    // 猫 and 好き are on no list either, so the owner filter is not all that keeps 354378 out.
    expect(parsed.droppedAlone.notNative.alone).toBe(0);
    const more = [
      ...words,
      { level: 'N5', written: '猫', reading: 'ねこ' },
      { level: 'N5', written: '好き', reading: 'すき' },
    ];
    const known = await parseTatoeba(dir, japanese, more, levels, []);
    expect(known.dropped.notNative).toBe(2);
    expect(known.droppedAlone.notNative).toEqual({
      alone: 1,
      examples: [{ sourceId: '354378', text: '猫が好きです。' }],
    });
    // Two unknown words in one sentence: neither lets it in by itself.
    const both = await parseTatoeba(
      dir,
      japanese,
      words.filter((w) => w.written !== '私'),
      levels,
      [],
    );
    expect(both.blockingWords.find((w) => w.base === '私')).toMatchObject({
      sentences: 2,
      alone: 0,
    });
  });

  it('uses the lowest-id translation, keeps the others and matches words by base form', async () => {
    const [water, student] = (await parseTatoeba(dir, japanese, wanted, levels, [])).sentences;

    expect(water).toEqual({
      sentence: { sourceId: '143718', text: '水をください。', owner: 'bunbuku' },
      translation: { sourceId: '64352', text: 'Can I have some water, please?', owner: 'CK' },
      otherTranslationIds: ['250149', '250150', '270848', '2132096'],
      tiles: [
        { surface: '水', base: '水', reading: 'みず', word: 'ja:word:水:みず' },
        { surface: 'を', base: 'を', reading: 'を', word: null },
        // Matched through the word's reading; the sentence takes its level.
        {
          surface: 'ください',
          base: 'くださる',
          reading: 'ください',
          word: 'ja:word:下さる:くださる',
        },
      ],
      vocabLevel: 'N4',
      grammar: [],
      grammarLevel: null,
    });
    // Of the homographs 私, the one read as the tile is picked.
    expect(student!.tiles[0]!.word).toBe('ja:word:私:わたし');
    expect(student!.vocabLevel).toBe('N5');
  });

  // FR-236. 私は学生です。 has N5 words; the points match its は and です.
  const wa = { key: 'wa', detection: [[{ base: 'は' }]] };
  const desu = { key: 'desu', detection: [[{ base: 'です' }]] };
  it.each([
    ['no point', [], [], null, {}],
    ['one next-level point', [{ ...wa, level: 'N4' }], ['wa'], 'N4', { N4: 1 }],
    [
      'several next-level points',
      [
        { ...wa, level: 'N4' },
        { ...desu, level: 'N4' },
      ],
      ['wa', 'desu'],
      'N4',
      { N4: 1 },
    ],
    [
      'a point two levels up',
      [
        { ...wa, level: 'N3' },
        { ...desu, level: 'N5' },
      ],
      ['wa', 'desu'],
      'N3',
      { N3: 2 }, // 今日は暑いです。 has N4 words and は too
    ],
    ['a point at the vocabulary level', [{ ...wa, level: 'N5' }], ['wa'], 'N5', {}],
  ])(
    'with %s, keeps the sentence and stores the highest detected level',
    async (_label, points, grammar, grammarLevel, challenging) => {
      const parsed = await parseTatoeba(dir, japanese, wanted, levels, points);

      expect(parsed.sentences).toHaveLength(3);
      expect(parsed.sentences[1]).toMatchObject({ vocabLevel: 'N5', grammar, grammarLevel });
      expect(parsed.challenging).toEqual(challenging);
    },
  );

  it('drops a sentence whose conjugated verb is blocked by its base form (FR-237)', async () => {
    // 水をください。: the tile ください has the base form くださる.
    const parsed = await parseTatoeba(dir, japanese, wanted, levels, [], new Set(['くださる']));

    expect(parsed.dropped).toMatchObject({ blocked: 1, unknownWords: 1 });
    expect(parsed.blockedIds).toEqual(['143718']);
    expect(parsed.sentences.map((s) => s.sentence.sourceId)).toEqual(['157843', '171592']);
  });

  it('fails without a dataset version', async () => {
    await expect(parseTatoeba(__dirname, japanese, wanted, levels, [])).rejects.toThrow();
  });

  // FR-235 (#147): ご飯, 話せる and 他 are forms of the listed 御飯, 話す and ほか.
  it('matches spelling variants and potential verbs to the listed word', async () => {
    const variants = path.join(__dirname, '../fixtures/tatoeba-variants');
    const words = [
      { level: 'N5', written: '御飯', reading: 'ごはん' },
      { level: 'N5', written: 'ある', reading: 'ある' },
      { level: 'N5', written: '私', reading: 'わたし' },
      { level: 'N5', written: '英語', reading: 'えいご' },
      { level: 'N5', written: '話す', reading: 'はなす' },
      { level: 'N5', written: 'ほか', reading: 'ほか' },
      { level: 'N4', written: '仕事', reading: 'しごと' },
      { level: 'N4', written: '探す', reading: 'さがす' },
    ];
    const senses = [{ partsOfSpeech: ['n'], meanings: ['meal'] }];
    const data: Record<string, unknown> = {
      御飯: { written: '御飯', reading: 'ごはん', spellings: ['ご飯'], senses },
      ほか: { written: 'ほか', reading: 'ほか', spellings: ['他', '外'], senses },
    };
    const withData = words.map((w) => ({ ...w, data: data[w.written] }));

    const parsed = await parseTatoeba(variants, japanese, withData, levels, []);
    const wordsOf = (id: string) =>
      parsed.sentences.find((s) => s.sentence.sourceId === id)!.tiles.map((t) => t.word);
    expect(parsed.dropped.unknownWords).toBe(0);
    expect(wordsOf('10049463')).toEqual(['ja:word:御飯:ごはん', null, 'ja:word:ある:ある', null]);
    expect(wordsOf('158343')).toContain('ja:word:話す:はなす');
    expect(wordsOf('10565448')[0]).toBe('ja:word:ほか:ほか');

    // A word written as the tile beats an easier one the tile only spells, when neither is read
    // as the tile (kuromoji reads 他 as た); a listed potential beats its dictionary verb.
    const more = [
      ...withData,
      { level: 'N4', written: '他', reading: 'よそ' },
      { level: 'N4', written: '話せる', reading: 'はなせる' },
    ];
    const both = await parseTatoeba(variants, japanese, more, levels, []);
    const tilesOf = (id: string) =>
      both.sentences.find((s) => s.sentence.sourceId === id)!.tiles.map((t) => t.word);
    expect(tilesOf('10565448')[0]).toBe('ja:word:他:よそ');
    expect(tilesOf('158343')).toContain('ja:word:話せる:はなせる');

    // Without the item's spellings, ご飯 and 他 are unknown words.
    const bare = await parseTatoeba(variants, japanese, words, levels, []);
    expect(bare.dropped.unknownWords).toBe(2);
  });

  // #100: listing くださる at a harder level must not take the ～てください sentences there.
  it('keeps a ～てください sentence on ください when くださる is listed too', async () => {
    const parsed = await parseTatoeba(
      path.join(__dirname, '../fixtures/tatoeba'),
      japanese,
      [
        ...wanted,
        { level: 'N5', written: 'ください', reading: 'ください' },
        { level: 'N3', written: 'くださる', reading: 'くださる' },
      ],
      levels,
      [],
    );
    const words = parsed.sentences.flatMap((s) => s.tiles.map((t) => t.word));
    expect(words).toContain('ja:word:ください:ください');
    expect(words).not.toContain('ja:word:くださる:くださる');
  });
});

describe('parseTatoeba for Spanish (#526)', () => {
  const spanishLevels = ['A1', 'A2'];
  const words = ['beber', 'agua', 'café', 'yo', 'ella', 'el', 'estar', 'frío', 'no', 'memoria'].map(
    (written) => ({ level: written === 'frío' ? 'A2' : 'A1', written, reading: written }),
  );

  it("reads the language's own files and counts length in words", async () => {
    const parsed = await parseTatoeba(dir, spanish, words, spanishLevels, []);
    expect(parsed.dropped).toEqual({
      noTranslation: 0,
      tooLong: 1, // 1279598
      notNative: 1, // 436516
      unsuited: 1, // tenés: a form of Argentina
      blocked: 0,
      unknownWords: 0,
      enough: 0,
    });
    const cold = parsed.sentences.find((s) => s.sentence.sourceId === '1987699')!;
    expect(cold.vocabLevel).toBe('A2');
    expect(cold.tiles.map((t) => t.word)).toEqual([
      'es:word:el',
      'es:word:agua',
      'es:word:estar',
      'es:word:frío',
    ]);
    expect(parsed.sentences.map((s) => s.sentence.text)).toContain('Bebo café.');
  });

  it('stops at enough sentences for every word in them', async () => {
    const plugin = {
      ...spanish,
      exampleSentences: { ...spanish.exampleSentences!, enoughPerWord: 1 },
    };
    const parsed = await parseTatoeba(dir, plugin, words, spanishLevels, []);
    // Yo bebo agua and ella bebe agua each bring a new word, bebo café does not.
    expect(parsed.sentences.map((s) => s.sentence.sourceId)).toEqual([
      '1134161',
      '1987699',
      '2725136',
      '8786484',
    ]);
    expect(parsed.dropped.enough).toBe(1);
  });

  it('refuses a plugin that says nothing about sentences', async () => {
    const plugin = { ...spanish, exampleSentences: undefined };
    await expect(parseTatoeba(dir, plugin, words, spanishLevels, [])).rejects.toThrow(
      'no exampleSentences',
    );
  });
});
