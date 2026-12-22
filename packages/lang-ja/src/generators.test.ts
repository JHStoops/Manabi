import type { Exercise, GeneratorContext, GeneratorSentence, Item } from '@manabi/core';
import { getExerciseType, gradeResponse, payloadItemIds } from '@manabi/core';
import {
  drawDistinct,
  generators,
  KANA_SECTION_LEVEL,
  questionKey,
  readingInWord,
} from './generators';
import type { KanjiData } from './itemSchemas';
import japanese from './index';
import { courseKana } from './kana';
import { kanaToRomaji } from './romaji';

// FR-049, FR-048, FR-141: kana, vocabulary and kanji exercise generators.

let nextId = 1;
const item = (type: string, levelCode: string, data: object): Item => ({
  id: nextId++,
  courseId: 1,
  key: `k${nextId}`,
  type,
  levelCode,
  data: data as Item['data'],
  overrides: {},
  source: null,
  datasetVersion: null,
  archivedAt: null,
});
const kanaItem = (character: string) =>
  item(
    'kana',
    'kana',
    courseKana.find((k) => k.character === character)!,
  );
const word = (written: string, reading: string, ...meanings: string[]) =>
  item('word', 'N5', { written, reading, senses: [{ partsOfSpeech: ['n'], meanings }] });

const kana = [...'あいうえおかきくけこ'].map(kanaItem);
const words = [
  word('犬', 'いぬ', 'dog'),
  word('猫', 'ねこ', 'cat'),
  word('水', 'みず', 'water'),
  word('山', 'やま', 'mountain'),
  word('川', 'かわ', 'river'),
  word('食べる', 'たべる', 'to eat', 'to dine'),
];
const verb = (written: string, reading: string, pos: string) =>
  item('word', 'N5', { written, reading, senses: [{ partsOfSpeech: [pos], meanings: ['m'] }] });
const conjugable = [
  verb('食べる', 'たべる', 'v1'),
  verb('行く', 'いく', 'v5k-s'),
  verb('来る', 'くる', 'vk'),
  verb('高い', 'たかい', 'adj-i'),
  verb('静か', 'しずか', 'adj-na'),
];
const sentence: GeneratorSentence = {
  id: 9,
  text: '犬を見る。',
  tokens: [
    { surface: '犬', base: '犬', reading: 'いぬ', itemId: words[0]!.id },
    { surface: 'を', base: 'を', reading: 'を' },
    { surface: '見る', base: '見る', reading: 'みる' },
  ],
  translation: 'I see a dog.',
  grammar: [],
};
const context = (sectionLevel: string, taughtItems: Item[]): GeneratorContext => ({
  sectionLevel,
  taughtItems,
  sentences: [sentence],
});
const kanjiData = (character: string, onReadings: string[], kunReadings: string[]): KanjiData => ({
  character,
  meanings: ['m'],
  onReadings,
  kunReadings,
  strokeCount: 1,
  components: [],
});
const study = kanjiData('学', ['ガク'], ['まな.ぶ']);
const eat = kanjiData('食', ['ショク', 'ジキ'], ['く.う', 'た.べる']);
const kanji = [study, eat, kanjiData('火', ['カ'], ['ひ'])].map((k) => item('kanji', 'N5', k));
const kanjiWords = [word('学生', 'がくせい', 'student'), word('学校', 'がっこう', 'school')];
const kanjiContext = context('N5', [...words, ...kanji, ...kanjiWords]);
const conjugateContext = context('N5', [...words, ...conjugable]);
// Kanji with distinct meanings for meaning exercises (#53); 休 looks like 体, 木 and 本.
const kanjiItem = (
  character: string,
  meaning: string,
  strokeCount: number,
  components: string[],
  levelCode = 'N5',
) =>
  item('kanji', levelCode, {
    character,
    meanings: [meaning],
    onReadings: [],
    kunReadings: [],
    strokeCount,
    components,
  });
const rest = item('kanji', 'N5', {
  character: '休',
  meanings: ['rest', 'day off'],
  onReadings: ['キュウ'],
  kunReadings: ['やす.む'],
  strokeCount: 6,
  components: ['亻', '木'],
});
const meaningKanji = [
  rest,
  kanjiItem('体', 'body', 7, ['亻', '本']),
  kanjiItem('木', 'tree', 4, ['木']),
  kanjiItem('本', 'book', 5, ['木']),
  kanjiItem('雨', 'rain', 8, ['雨']),
  kanjiItem('電', 'electricity', 13, ['雨', '田']),
];
const n4Kanji = kanjiItem('作', 'make', 7, ['亻'], 'N4');
const holiday = word('休み', 'やすみ', 'holiday');
const meaningContext = context('N5', [...meaningKanji, n4Kanji, holiday, ...words]);
const kanaContext = context(KANA_SECTION_LEVEL, [...kana, ...words]);
const n5Context = context('N5', [...kana, ...words]);

/** Each generator run many times, since direction and distractors are random. */
const runs = (type: string, target: Item, ctx: GeneratorContext): Exercise[] =>
  Array.from({ length: 40 }, () => generators[type]!(target, ctx)).flat();

/** The answer each exercise type grades as correct. */
const rightAnswer = (e: Exercise): unknown => {
  const p = e.payload as Record<string, unknown>;
  if (['choice', 'reading_in_context', 'listen_choose'].includes(e.type)) return p.correct;
  if (e.type === 'match_pairs') return [0, 1, 2, 3, 4];
  if (e.type === 'word_bank' || e.type === 'reorder') return (p.acceptedOrders as number[][])[0];
  if (e.type === 'stroke_trace' || e.type === 'draw_memory') return { mistakes: 0 };
  return (p.accept as { text: string }[])[0]!.text;
};

describe.each<[string, Item, GeneratorContext]>([
  ['choice', kana[5]!, kanaContext],
  ['choice', words[0]!, kanaContext],
  ['choice', words[5]!, n5Context],
  ['match_pairs', kana[0]!, kanaContext],
  ['match_pairs', words[1]!, n5Context],
  ['typed_answer', kana[2]!, kanaContext],
  ['typed_answer', words[5]!, n5Context],
  ['typed_answer', words[2]!, { ...n5Context, facet: 'reading' }],
  ['word_bank', words[0]!, n5Context],
  ['fill_blank', words[0]!, n5Context],
  ['reorder', words[0]!, n5Context],
  ['choice', rest, meaningContext],
  ['match_pairs', rest, meaningContext],
  ['typed_answer', rest, meaningContext],
  ['typed_answer', rest, { ...meaningContext, facet: 'reading' }],
  ['stroke_trace', rest, meaningContext],
  ['stroke_trace', kana[0]!, kanaContext],
  ['draw_memory', rest, meaningContext],
  ['reading_in_context', kanji[0]!, kanjiContext],
  ['reading_in_context', kanji[1]!, kanjiContext],
  ...conjugable.map((w): [string, Item, GeneratorContext] => ['conjugate', w, conjugateContext]),
  ['listen_choose', words[0]!, n5Context],
  ['listen_choose', words[5]!, n5Context],
  ['dictation', words[0]!, n5Context],
  ['dictation', words[5]!, n5Context],
])('%s generator for %j', (type, target, ctx) => {
  const exercises = runs(type, target, ctx);

  it('builds payloads valid per the registry schema that grade correct with the right answer', () => {
    expect(exercises.length).toBeGreaterThan(0);
    for (const e of exercises) {
      expect(e.type).toBe(type);
      getExerciseType(type).payloadSchema.parse(e.payload);
      expect(gradeResponse(e, { attempts: [rightAnswer(e)] }, japanese)).toEqual({
        result: 'correct',
      });
    }
  });

  it('uses only taught items and names the target item', () => {
    const taught = new Set(ctx.taughtItems.map((i) => i.id));
    for (const e of exercises) {
      const ids = payloadItemIds(e.payload);
      expect(ids.every((id) => taught.has(id))).toBe(true);
      // Typed answers name no options; drawing exercises name their character by item key.
      if (type === 'stroke_trace' || type === 'draw_memory') {
        expect(e.payload).toMatchObject({ itemKey: target.key });
      } else if (type !== 'typed_answer') expect(ids).toContain(target.id);
    }
  });
});

describe('EX-04 word reading (#225)', () => {
  const reading = { ...n5Context, facet: 'reading' };

  it('asks how a word is read and accepts its kana reading, not the shown kanji', () => {
    const [e] = generators.typed_answer!(words[2]!, reading);
    expect(e!.payload).toEqual({
      prompt: 'How do you read 水?',
      answerLanguage: 'target',
      accept: [
        {
          text: 'みず',
          tiles: [{ surface: 'みず', base: '水', reading: 'みず', itemId: words[2]!.id }],
        },
      ],
    });
    // FR-130 (#276): the word's clip says the answer.
    expect(e!.answerClip).toEqual({ type: 'item', id: words[2]!.id });
    for (const answer of ['みず', 'mizu']) {
      expect(gradeResponse(e!, { attempts: [answer] }, japanese)).toEqual({ result: 'correct' });
    }
    expect(gradeResponse(e!, { attempts: ['水'] }, japanese).result).toBe('wrong');
  });

  it("gives a word typed from its meaning the word's clip, and an English answer none (#276)", () => {
    const made = runs('typed_answer', words[2]!, n5Context);
    const clipOf = (language: string) =>
      made
        .filter((e) => (e.payload as { answerLanguage: string }).answerLanguage === language)
        .map((e) => e.answerClip);
    const target = clipOf('target');
    expect(target.length).toBeGreaterThan(0);
    expect(target).toEqual(target.map(() => ({ type: 'item', id: words[2]!.id })));
    expect(new Set(clipOf('base'))).toEqual(new Set([undefined]));
  });

  it('always asks for the reading for the reading facet, and never shows romaji', () => {
    const prompts = runs('typed_answer', words[0]!, { ...kanaContext, facet: 'reading' }).map(
      (e) => (e.payload as { prompt: string }).prompt,
    );
    expect(new Set(prompts)).toEqual(new Set(['How do you read 犬?']));
  });

  it('makes no reading exercise for a word written only in kana (it has no reading facet)', () => {
    expect(generators.typed_answer!(word('コーヒー', 'コーヒー', 'coffee'), reading)).toEqual([]);
    expect(generators.typed_answer!(word('これ', 'これ', 'this'), reading)).toEqual([]);
  });

  it('accepts a katakana reading in hiragana too', () => {
    const [e] = generators.typed_answer!(word('珈琲', 'コーヒー', 'coffee'), reading);
    expect(e!.payload).toMatchObject({ accept: [{ text: 'コーヒー' }, { text: 'こーひー' }] });
    for (const answer of ['コーヒー', 'こーひー', 'ko-hi-']) {
      expect(gradeResponse(e!, { attempts: [answer] }, japanese)).toEqual({ result: 'correct' });
    }
  });

  it('applies author overrides of the reading (DR-09)', () => {
    const edited = { ...words[3]!, overrides: { reading: 'さん' } };
    const [e] = generators.typed_answer!(edited, reading);
    expect(e!.payload).toMatchObject({ prompt: 'How do you read 山?', accept: [{ text: 'さん' }] });
  });
});

describe('EX-10 conjugate', () => {
  it('accepts the kanji and the kana spelling of the form', () => {
    const [e] = runs('conjugate', conjugable[1]!, conjugateContext).filter(
      (x) => (x.payload as { prompt: string }).prompt === 'Te-form',
    );
    expect(e!.payload).toMatchObject({
      word: '行く',
      accept: [{ text: '行って' }, { text: 'いって' }],
    });
    const tiles = (e!.payload as { accept: { tiles: unknown[] }[] }).accept.map((a) => a.tiles);
    expect(tiles).toEqual([
      [{ surface: '行って', base: '行く', reading: 'いって', itemId: conjugable[1]!.id }],
      [{ surface: 'いって', base: '行く', reading: 'いって', itemId: conjugable[1]!.id }],
    ]);
    expect(gradeResponse(e!, { attempts: ['いって'] }, japanese)).toEqual({ result: 'correct' });
    expect(gradeResponse(e!, { attempts: ['いいて'] }, japanese).result).toBe('wrong');
  });

  it('builds no exercise for words without a supported part-of-speech code', () => {
    const odd = [
      word('犬', 'いぬ', 'dog'),
      verb('今', 'いま', 'adv'),
      verb('勉強', 'べんきょう', 'vs'),
    ];
    for (const w of odd) expect(generators.conjugate!(w, conjugateContext)).toEqual([]);
    expect(generators.conjugate!(kana[0]!, conjugateContext)).toEqual([]);
  });
});

describe('EX-09 reading in context', () => {
  it.each([
    ['学生', 'がくせい', study, 'がく'],
    ['学校', 'がっこう', study, 'がっ'],
    ['大学', 'だいがく', study, 'がく'],
    ['学ぶ', 'まなぶ', study, 'まな'],
    ['食べ物', 'たべもの', eat, 'た'],
    ['お茶', 'おちゃ', kanjiData('茶', ['チャ', 'サ'], []), 'ちゃ'],
    ['日曜日', 'にちようび', kanjiData('日', ['ニチ'], ['ひ']), undefined],
    ['大学生', 'だいがくせい', study, undefined],
    ['水', 'みず', study, undefined],
  ])('reads the kanji in %s (%s)', (written, reading, data, expected) => {
    expect(readingInWord(data, written, reading)).toBe(expected);
  });

  it("asks about a taught word using the kanji, with the kanji's other readings as options", () => {
    for (const e of runs('reading_in_context', kanji[0]!, kanjiContext)) {
      const p = e.payload as {
        word: { text: string };
        options: { text: string }[];
        correct: number;
      };
      expect(['学生', '学校']).toContain(p.word.text);
      expect(p.options[p.correct]!.text).toBe(p.word.text === '学生' ? 'がく' : 'がっ');
      expect(p.options.map((o) => o.text)).toContain(p.word.text === '学生' ? 'まな' : 'がく');
    }
  });

  it('is left out when no taught word gives a sure reading', () => {
    expect(generators.reading_in_context!(kanji[2]!, kanjiContext)).toEqual([]);
    expect(generators.reading_in_context!(words[2]!, kanjiContext)).toEqual([]);
  });
});

describe('kanji exercises (Product Spec section 5)', () => {
  it('ask for the meaning by default, in EX-01 and EX-04', () => {
    const typed = runs('typed_answer', rest, meaningContext);
    expect(typed[0]!.payload).toEqual({
      prompt: 'What does the kanji 休 mean?',
      answerLanguage: 'base',
      accept: [
        { text: 'rest', tiles: [] },
        { text: 'day off', tiles: [] },
      ],
      // #286: no tile names the item, so the payload does.
      itemId: rest.id,
      // FR-138: a kanji has no clip, so no itemId here.
      promptWord: {
        text: '休',
        reading: 'キュウ、やす.む',
        meaning: 'rest, day off',
        spoken: 'やすむ',
      },
    });
    const prompts = runs('choice', rest, meaningContext).map(
      (e) => (e.payload as { prompt: string }).prompt,
    );
    expect(new Set(prompts)).toEqual(
      new Set(['What does the kanji 休 mean?', 'Which kanji means “rest”?']),
    );
  });

  it("ask for the kanji's reading in a taught word for the reading facet (EX-04)", () => {
    const [e] = generators.typed_answer!(rest, { ...meaningContext, facet: 'reading' });
    expect(e!.payload).toMatchObject({
      prompt: 'Type the reading of 休 in 休み.',
      answerLanguage: 'target',
      accept: [{ text: 'やす' }, { text: 'ヤス' }],
    });
    const noWord = context('N5', meaningKanji);
    expect(generators.typed_answer!(rest, { ...noWord, facet: 'reading' })).toEqual([]);
  });

  it('accept a typed reading in katakana, as teaching cards show on readings', () => {
    const dayOff = word('休日', 'きゅうじつ', 'day off');
    const [e] = generators.typed_answer!(rest, {
      ...context('N5', [rest, dayOff]),
      facet: 'reading',
    });
    expect(e!.payload).toMatchObject({ prompt: 'Type the reading of 休 in 休日.' });
    for (const answer of ['きゅう', 'キュウ']) {
      expect(gradeResponse(e!, { attempts: [answer] }, japanese)).toEqual({ result: 'correct' });
    }
  });

  it('prefer look-alike kanji of the same level as distractors', () => {
    const lookAlikes = new Set([rest, ...meaningKanji.slice(1, 4)].map((k) => k.id));
    for (const e of runs('choice', rest, meaningContext)) {
      expect(new Set(payloadItemIds(e.payload))).toEqual(lookAlikes);
    }
    const all = runs('match_pairs', rest, meaningContext).flatMap((e) => payloadItemIds(e.payload));
    expect(all).not.toContain(n4Kanji.id);
  });

  it('trace the kanji and draw it from its meaning, without showing it in the prompt', () => {
    expect(generators.stroke_trace!(rest, meaningContext)).toEqual([
      { type: 'stroke_trace', payload: { itemKey: rest.key, character: '休' } },
    ]);
    const [draw] = generators.draw_memory!(rest, meaningContext);
    expect(draw!.payload).toEqual({
      itemKey: rest.key,
      character: '休',
      prompt: 'Draw the kanji that means “rest”.',
    });
  });

  it('are not drawn for words, and kana are traced but not drawn from memory', () => {
    expect(generators.stroke_trace!(holiday, meaningContext)).toEqual([]);
    expect(generators.draw_memory!(holiday, meaningContext)).toEqual([]);
    expect(generators.draw_memory!(kana[0]!, kanaContext)).toEqual([]);
  });
});

describe('distractors', () => {
  it('are taught items of the same type and level, with the correct option present', () => {
    const sameKind = new Set(kana.map((i) => i.id));
    for (const e of runs('choice', kana[5]!, kanaContext)) {
      const { options, correct } = e.payload as { options: { itemId: number }[]; correct: number };
      expect(options[correct]!.itemId).toBe(kana[5]!.id);
      expect(options.every((o) => sameKind.has(o.itemId))).toBe(true);
    }
  });

  it('prefer look-alike kana', () => {
    const [nu, me] = [kanaItem('ぬ'), kanaItem('め')];
    const ctx = context(KANA_SECTION_LEVEL, [...kana, nu, me]);
    for (const e of runs('choice', nu, ctx)) {
      expect(payloadItemIds(e.payload)).toContain(me.id);
    }
  });

  it('ignore level in the kana section only', () => {
    const mixed = [word('あか', 'あか', 'red'), ...words.slice(0, 3)].map((w, i) => ({
      ...w,
      levelCode: ['kana', 'N5', 'N4', 'kana'][i]!,
    }));
    const kanaCtx = context(KANA_SECTION_LEVEL, mixed);
    for (const e of runs('choice', mixed[0]!, kanaCtx)) {
      const { options } = e.payload as { options: { itemId: number }[] };
      expect(options.map((o) => o.itemId).sort()).toEqual(mixed.map((i) => i.id).sort());
    }
    expect(generators.choice!(mixed[0]!, context('N5', mixed))).toEqual([]);
  });

  it('are left out when too few taught items differ, so nothing is generated', () => {
    const ctx = context('N5', words.slice(0, 3));
    expect(generators.choice!(words[0]!, ctx)).toEqual([]);
    expect(generators.match_pairs!(words[0]!, ctx)).toEqual([]);
  });

  it('prefer the script of the target kana', () => {
    const katakana = [...'カキクケ'].map(kanaItem);
    const ctx = context(KANA_SECTION_LEVEL, [...kana, ...katakana]);
    for (const e of runs('choice', katakana[0]!, ctx)) {
      expect(payloadItemIds(e.payload).sort()).toEqual(katakana.map((i) => i.id).sort());
    }
  });

  it('never share any meaning with the target or each other', () => {
    // 分かる's second meaning is 知る's first.
    const know = word('知る', 'しる', 'to know');
    const understand = word('分かる', 'わかる', 'to understand', 'to know');
    const ctx = context('N5', [...words, know, understand]);
    for (const type of ['choice', 'match_pairs']) {
      for (const target of [know, understand]) {
        for (const e of runs(type, target, ctx)) {
          const ids = payloadItemIds(e.payload);
          expect(ids.includes(know.id) && ids.includes(understand.id)).toBe(false);
        }
      }
      for (const e of runs(type, words[0]!, ctx)) {
        const ids = payloadItemIds(e.payload);
        expect(ids.includes(know.id) && ids.includes(understand.id)).toBe(false);
      }
    }
  });

  it('never share a meaning with the target', () => {
    const eat = word('食う', 'くう', 'to eat');
    const ctx = context('N5', [...words, eat]);
    for (const e of runs('choice', words[5]!, ctx)) {
      expect(payloadItemIds(e.payload)).not.toContain(eat.id);
    }
  });
});

describe('author overrides (DR-09)', () => {
  it('replace the imported fields they name', () => {
    const rain = {
      ...word('あめ', 'あめ', 'candy'),
      overrides: { senses: [{ meanings: ['rain'] }] },
    };
    const ctx = context('N5', [...words, rain]);
    const accepted = runs('typed_answer', rain, ctx).flatMap((e) =>
      (e.payload as { accept: { text: string }[] }).accept.map((a) => a.text),
    );
    expect(accepted).toContain('rain');
    expect(accepted).not.toContain('candy');
  });
});

describe('romaji (FR-141)', () => {
  it('is shown for kana-section lessons', () => {
    const json = JSON.stringify(runs('choice', kana[5]!, kanaContext));
    expect(json).toContain('"ka"');
    // FR-138 (#453): beside the prompt, never in it.
    for (const type of ['choice', 'typed_answer']) {
      const asked = runs(type, words[0]!, kanaContext).map(
        (e) => e.payload as { prompt: string; promptWord?: object },
      );
      const fromTerm = asked.filter((p) => p.prompt === 'What does 犬 mean?');
      expect(fromTerm.length).toBeGreaterThan(0);
      for (const { promptWord } of fromTerm) {
        expect(promptWord).toEqual({
          text: '犬',
          reading: 'いぬ · inu',
          meaning: 'dog',
          spoken: 'いぬ',
          itemId: words[0]!.id,
        });
      }
      for (const p of asked) expect(p.prompt).not.toContain('inu');
      // A prompt that asks for the word says nothing about it.
      for (const p of asked) if (!fromTerm.includes(p)) expect(p.promptWord).toBeUndefined();
    }
  });

  it("leaves a kana's sound out of its own question (FR-138)", () => {
    for (const e of runs('choice', kana[5]!, kanaContext)) {
      expect(e.payload).not.toHaveProperty('promptWord');
    }
  });

  it('is absent otherwise', () => {
    for (const type of ['choice', 'match_pairs', 'typed_answer']) {
      expect(generators[type]!(kana[5]!, n5Context)).toEqual([]);
      const json = JSON.stringify(runs(type, words[0]!, n5Context));
      expect(json).not.toContain('inu');
    }
  });
});

describe('kanaToRomaji', () => {
  it.each([
    ['いぬ', 'inu'],
    ['きって', 'kitte'],
    ['きょう', 'kyou'],
    ['しゃしん', 'shashin'],
    ['じゅう', 'juu'],
    ['まっちゃ', 'matcha'],
    ['コーヒー', 'koohii'],
  ])('%s is %s', (text, romaji) => {
    expect(kanaToRomaji(text)).toBe(romaji);
  });
});

describe('EX-05 and EX-06 from a sentence (FR-057)', () => {
  it('blanks the word in its sentence, punctuation kept', () => {
    expect(generators.fill_blank!(words[0]!, n5Context)).toEqual([
      {
        type: 'fill_blank',
        payload: {
          prompt: 'I see a dog.',
          before: '',
          after: 'を見る。',
          accept: [{ text: '犬', tiles: [sentence.tokens[0]] }],
          // #286: a pin of it is keyed by its sentence and item.
          sentenceId: 9,
          itemId: words[0]!.id,
        },
        answerClip: { type: 'item', id: words[0]!.id },
      },
    ]);
  });

  it('orders the tiles of the word’s sentence, and makes nothing for a word without one', () => {
    const [e] = generators.reorder!(words[0]!, n5Context);
    expect(e!.payload).toMatchObject({ prompt: 'I see a dog.', acceptedOrders: [[0, 1, 2]] });
    expect(e!.answerClip).toEqual({ type: 'sentence', id: 9 });
    expect(generators.reorder!(words[1]!, n5Context)).toEqual([]);
    expect(generators.fill_blank!(words[1]!, n5Context)).toEqual([]);
  });

  it("gives a blank in another form no clip, as the word's clip says its reading (#276)", () => {
    const seen = { ...sentence, tokens: [{ ...sentence.tokens[0]!, reading: 'いぬたち' }] };
    const [e] = generators.fill_blank!(words[0]!, { ...n5Context, sentences: [seen] });
    expect(e).not.toHaveProperty('answerClip');
  });

  it("gives a word bank's answer its sentence's clip (#276)", () => {
    const [e] = generators.word_bank!(words[0]!, n5Context);
    expect(e!.answerClip).toEqual({ type: 'sentence', id: 9 });
  });
});

describe('EX-07 and EX-08 listening (FR-045)', () => {
  const heard = (e: Exercise) => (e.payload as { audio: Record<string, unknown> }).audio;
  const grade = (e: Exercise, answer: unknown) =>
    gradeResponse(e, { attempts: [answer] }, japanese).result;

  it('hears the word and offers only taught words that sound different', () => {
    const [bridge, chopsticks] = [word('橋', 'はし', 'bridge'), word('箸', 'はし', 'chopsticks')];
    const ctx = context('N5', [...words, bridge, chopsticks]);
    const made = runs('listen_choose', bridge, ctx);
    for (const e of made) {
      expect(heard(e)).toEqual({ text: '橋', reading: 'はし', itemId: bridge.id });
      expect(payloadItemIds(e.payload)).not.toContain(chopsticks.id);
    }
    const prompts = new Set(made.map((e) => (e.payload as { prompt: string }).prompt));
    expect(prompts).toEqual(new Set(['What did you hear?', 'What does it mean?']));
  });

  it('hears a sentence of the word and picks its translation among other sentences', () => {
    const others = ['A', 'B', 'C'].map((t, i) => ({
      ...sentence,
      id: 20 + i,
      translation: t,
      tokens: [],
    }));
    const made = runs('listen_choose', words[0]!, {
      ...n5Context,
      sentences: [sentence, ...others],
    });
    const e = made.find((m) => heard(m).sentenceId === 9)!;
    expect(heard(e)).toEqual({
      text: '犬を見る。',
      reading: 'いぬをみる',
      itemId: words[0]!.id,
      sentenceId: 9,
    });
    expect(e.payload).toMatchObject({ prompt: 'What does it mean?' });
    expect(grade(e, (e.payload as { correct: number }).correct)).toBe('correct');
  });

  it('types the word or its sentence in kana; the written form is accepted too', () => {
    const made = runs('dictation', words[0]!, n5Context);
    const ofWord = made.find((m) => heard(m).sentenceId === undefined)!;
    expect(ofWord.payload).toMatchObject({ audio: { text: '犬', reading: 'いぬ' } });
    // FR-130 (#276): the answer is said by the clip that was heard.
    expect((ofWord.payload as { accept: { text: string }[] }).accept[0]!.text).toBe('いぬ');
    expect(ofWord.answerClip).toEqual({ type: 'item', id: words[0]!.id });
    expect([grade(ofWord, 'いぬ'), grade(ofWord, '犬'), grade(ofWord, 'ねこ')]).toEqual([
      'correct',
      'correct',
      'wrong',
    ]);
    const ofSentence = made.find((m) => heard(m).sentenceId === 9)!;
    expect(ofSentence.answerClip).toEqual({ type: 'sentence', id: 9 });
    expect(grade(ofSentence, 'いぬをみる')).toBe('correct');
    expect(grade(ofSentence, '犬を見る')).toBe('correct');
    expect(grade(ofSentence, 'いぬをみた')).toBe('wrong');
  });

  it('takes a katakana word typed in hiragana, and makes nothing for items that are not words', () => {
    const [e] = generators.dictation!(word('カメラ', 'カメラ', 'camera'), context('N5', []));
    expect([grade(e!, 'かめら'), grade(e!, 'カメラ')]).toEqual(['correct', 'correct']);
    expect(generators.dictation!(kana[0]!, kanaContext)).toEqual([]);
    expect(generators.listen_choose!(rest, meaningContext)).toEqual([]);
  });
});

describe('also-accepted answers (FR-229, #303)', () => {
  // 生 is taught as "life, birth"; "raw" was accepted from a report on an isolated question.
  const life = {
    ...item('kanji', 'N5', {
      character: '生',
      meanings: ['life', 'birth'],
      onReadings: ['セイ'],
      kunReadings: ['い.きる'],
      strokeCount: 5,
      components: ['生'],
    }),
    overrides: { alsoAccepted: { meaning: ['raw'] } },
  };
  const lifeWord = {
    ...word('生', 'せい', 'life'),
    overrides: { alsoAccepted: { meaning: ['raw'], reading: ['なま'] } },
  };
  const lifeSentence: GeneratorSentence = {
    id: 10,
    text: '生を見る。',
    tokens: [
      { surface: '生', base: '生', reading: 'せい', itemId: lifeWord.id },
      { surface: 'を', base: 'を', reading: 'を' },
      { surface: '見る', base: '見る', reading: 'みる' },
    ],
    translation: 'I see life.',
    grammar: [],
  };
  const ctx = {
    ...context('N5', [...meaningKanji, life, lifeWord, ...words]),
    sentences: [lifeSentence],
  };
  const grade = (e: Exercise, answer: string) =>
    gradeResponse(e, { attempts: [answer] }, japanese).result;

  it('are accepted, tagged, by an isolated typed question about the meaning', () => {
    for (const target of [life, lifeWord]) {
      const typed = runs('typed_answer', target, ctx).filter(
        (e) => (e.payload as { answerLanguage: string }).answerLanguage === 'base',
      );
      expect(typed.length).toBeGreaterThan(0);
      for (const e of typed) {
        expect((e.payload as { accept: unknown[] }).accept).toContainEqual({
          text: 'raw',
          tiles: [],
          source: 'also',
        });
        expect(grade(e, 'raw')).toBe('correct');
        expect(japanese.alsoAcceptedFacet!(e, target.type)).toBe('meaning');
      }
    }
  });

  it('never become a choice option, a prompt or the written-form answer', () => {
    const exercises = [life, lifeWord, ...meaningKanji].flatMap((target) => [
      ...runs('choice', target, ctx),
      ...runs('match_pairs', target, ctx),
      ...runs('typed_answer', target, ctx),
    ]);
    expect(exercises.some((e) => e.type === 'choice')).toBe(true);
    for (const e of exercises.filter((e) => e.type !== 'typed_answer')) {
      expect(JSON.stringify(e.payload)).not.toContain('raw');
    }
    for (const e of exercises.filter((e) => e.type === 'typed_answer')) {
      const p = e.payload as { prompt: string; answerLanguage: string };
      expect(p.prompt).not.toContain('raw');
      if (p.answerLanguage === 'target') expect(grade(e, 'raw')).toBe('wrong');
    }
  });

  it('are not accepted by a sentence-based question', () => {
    const [blank] = generators.fill_blank!(lifeWord, ctx);
    expect(blank).toBeDefined();
    expect(grade(blank!, 'raw')).toBe('wrong');
    expect(grade(blank!, 'なま')).toBe('wrong');
    expect(japanese.alsoAcceptedFacet!(blank!, 'word')).toBeNull();
  });

  it('count for the facet they are listed under only', () => {
    const [reading] = generators.typed_answer!(lifeWord, { ...ctx, facet: 'reading' });
    expect(grade(reading!, 'なま')).toBe('correct');
    expect(grade(reading!, 'raw')).toBe('wrong');
    expect(japanese.alsoAcceptedFacet!(reading!, 'word')).toBe('reading');
    // The original answer stays first, so the exercise still reviews the reading facet.
    expect(japanese.testsFacet!(reading!, 'word', 'reading')).toBe(true);
    for (const e of runs('typed_answer', lifeWord, ctx))
      expect(grade(e, 'なま')).not.toBe('correct');
  });
});

describe('particle grammar points (FR-091, #291)', () => {
  const tile = (surface: string, itemId?: number) => ({
    surface,
    base: surface,
    reading: surface,
    ...(itemId !== undefined && { itemId }),
  });
  const point = (particles?: object) =>
    item('grammar', 'N5', { pattern: 'を', ...(particles && { particles }) });
  const wo = point({
    blank: ['を', 'が'],
    distractors: ['に', 'で', 'へ'],
    ambiguous: ['犬が来る。'],
  });
  const tagged = (id: number, text: string, tokens: object[], grammar: string[]) =>
    ({ id, text, tokens, translation: `en ${id}`, grammar }) as GeneratorSentence;
  const sentences = [
    // The を after a particle-less tile is blanked; 犬 (an item) is not.
    tagged(1, '犬を見る。', [tile('犬', words[0]!.id), tile('を'), tile('見る')], [wo.key]),
    // An item-linked tile with the same surface as the particle is never blanked.
    tagged(2, 'をを見る。', [tile('を', 77), tile('を'), tile('見る')], [wo.key]),
    // Ambiguous text: skipped. Not tagged with the point: skipped.
    tagged(3, '犬が来る。', [tile('犬', words[0]!.id), tile('が'), tile('来る')], [wo.key]),
    tagged(4, '犬を見る。', [tile('犬', words[0]!.id), tile('を'), tile('見る')], []),
    // Another particle (に) is not in `blank`.
    tagged(5, '犬に会う。', [tile('犬', words[0]!.id), tile('に'), tile('会う')], [wo.key]),
  ];
  const ctx = { ...context('N5', [wo, ...words]), sentences };

  const fillParts = (e: Exercise) => {
    const p = e.payload as { before: string; after: string; accept: { text: string }[] };
    return [p.before, p.accept[0]!.text, p.after];
  };

  it('blanks only particle tiles with no item, in tagged, unambiguous sentences, alternating', () => {
    // Blanks in sentence order: sentence 1 (choice), sentence 2's second を (fill the blank).
    const out = generators.fill_blank!(wo, ctx);
    expect(out.map(fillParts)).toEqual([['を', 'を', '見る。']]);
    expect(out[0]!.payload).toMatchObject({ itemId: wo.id, sentenceId: 2 });
    const prompts = generators.choice!(wo, ctx).map(
      (e) => (e.payload as { prompt: string }).prompt,
    );
    expect(prompts).toEqual(['犬＿＿見る。 (en 1)']);
  });

  it('never asks one blank as both a choice and a fill the blank', () => {
    const many = Array.from({ length: 5 }, (_, i) =>
      tagged(10 + i, '犬を見る。', [tile('犬'), tile('を'), tile('見る')], [wo.key]),
    );
    const c = { ...ctx, sentences: many };
    const asked = generators.choice!(wo, c).map((e) =>
      Number((e.payload as { prompt: string }).prompt.match(/en (\d+)/)![1]),
    );
    const filled = generators.fill_blank!(wo, c).map(
      (e) => (e.payload as { sentenceId: number }).sentenceId,
    );
    expect([asked.length, filled.length]).toEqual([3, 2]);
    expect(asked.filter((id) => filled.includes(id))).toEqual([]);
  });

  it('makes nothing for a grammar point without particles, or a non-matching tag', () => {
    const plain = point();
    const tag = { ...ctx, sentences: sentences.map((s) => ({ ...s, grammar: [plain.key] })) };
    expect(generators.fill_blank!(plain, tag)).toEqual([]);
    expect(generators.choice!(plain, tag)).toEqual([]);
    expect(generators.fill_blank!(wo, { ...ctx, sentences: [sentences[3]!] })).toEqual([]);
  });

  it('offers 4 options with the right correct index: the other blank particles, then distractors', () => {
    const outs = Array.from({ length: 20 }, () => generators.choice!(wo, ctx)).flat();
    expect(outs.length).toBeGreaterThan(0);
    for (const e of outs) {
      const p = e.payload as { options: { text: string }[]; correct: number; prompt: string };
      const texts = p.options.map((o) => o.text);
      expect(texts).toHaveLength(4);
      expect(new Set(texts).size).toBe(4);
      expect(['を']).toContain(texts[p.correct]);
      expect(p.prompt).toContain('＿＿');
      // Other blank particle が always offered; the rest come from the distractors.
      expect(texts).toContain('が');
    }
  });

  it('makes no choice with fewer than 4 candidates', () => {
    const few = point({ blank: ['を'], distractors: ['に', 'で'] });
    const ctxFew = {
      ...ctx,
      sentences: [sentences[0]!, sentences[1]!].map((s) => ({ ...s, grammar: [few.key] })),
    };
    expect(generators.fill_blank!(few, ctxFew)).toHaveLength(1);
    expect(generators.choice!(few, ctxFew)).toEqual([]);
  });
});

describe('drawDistinct and questionKey (FR-246)', () => {
  const choice = (prompt: string, texts: string[], correct: number): Exercise => ({
    type: 'choice',
    payload: { prompt, options: texts.map((text) => ({ text })), correct },
  });

  it('redraws a repeated key while the pool has others', () => {
    // The first draw repeats "a" once; the redraw gives "b".
    const queue = ['a', 'a', 'b'];
    expect(
      drawDistinct(
        2,
        () => queue.shift()!,
        (x) => x,
      ),
    ).toEqual(['a', 'b']);
  });

  it('still returns count draws once the pool has run out', () => {
    const out = drawDistinct(
      4,
      () => 'a',
      (x) => x,
    );
    expect(out).toEqual(['a', 'a', 'a', 'a']);
    expect(
      drawDistinct(
        0,
        () => 'a',
        (x) => x,
      ),
    ).toEqual([]);
  });

  it('gives the same key to the same prompt and right option, whatever the distractors', () => {
    const a = choice('Q', ['x', 'y', 'z'], 1);
    expect(questionKey(a)).toBe(questionKey(choice('Q', ['z', 'y', 'w'], 1)));
    expect(questionKey(a)).not.toBe(questionKey(choice('Q', ['x', 'y', 'z'], 0)));
    expect(questionKey(a)).not.toBe(questionKey(choice('Q2', ['x', 'y', 'z'], 1)));
    expect(questionKey(a)).not.toBe(questionKey({ ...a, type: 'typed_answer' }));
  });

  it('keys a payload without a prompt by its whole content', () => {
    const e = (n: number): Exercise => ({ type: 'matching', payload: { pairs: [n] } });
    expect(questionKey(e(1))).toBe(questionKey(e(1)));
    expect(questionKey(e(1))).not.toBe(questionKey(e(2)));
  });

  it('keys a prompt without options by its whole payload, so another word is another question', () => {
    const e = (word: string): Exercise => ({ type: 'conjugate', payload: { prompt: 'P', word } });
    expect(questionKey(e('食べる'))).not.toBe(questionKey(e('書く')));
    expect(questionKey(e('食べる'))).toBe(questionKey(e('食べる')));
  });
});
