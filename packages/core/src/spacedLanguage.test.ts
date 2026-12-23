import type { AnalyzerToken, GeneratorContext, GeneratorSentence } from './languagePlugin';
import type { Item } from './content';
import type { AnswerCheckPayload, Tile } from './sentence';
import { getExerciseType } from './exerciseRegistry';
import {
  alsoAcceptedMeaning,
  drawWithoutRepeats,
  findPhrases,
  matchGrammar,
  splitWords,
  tokenizeWords,
  wordExercises,
  wordReviewFacets,
} from './spacedLanguage';

// #524: exercises over words of a made-up language, whose nouns show the article "ta".

const item = (id: number, base: string, gloss: string, kind = 'noun'): Item => ({
  id,
  courseId: 1,
  key: `x:word:${base}`,
  type: 'word',
  levelCode: 'A1',
  data: { base, gloss, kind },
  overrides: {},
  source: null,
  datasetVersion: null,
  archivedAt: null,
});
const { generators, answerClip } = wordExercises({
  card: (i) => {
    const { base, gloss, kind } = i.data as { base: string; gloss: string; kind: string };
    if (i.type !== 'word') return undefined;
    const term = kind === 'noun' ? `ta ${base}` : base;
    return {
      item: i,
      term,
      typed: [...new Set([term, base])],
      alsoTyped: base === 'domo' ? ['domino'] : [],
      base,
      kind,
      glosses: [gloss],
      alsoGlosses: base === 'domo' ? ['home'] : [],
      promptWord: { text: term, reading: null, meaning: gloss, spoken: term, itemId: i.id },
    };
  },
  soundKey: (text) => text.replace('kh', 'k'),
});
const domo = item(1, 'domo', 'house');
const taught = [
  domo,
  item(2, 'kato', 'cat'),
  item(3, 'khato', 'glove'),
  item(4, 'pano', 'bread'),
  item(5, 'libro', 'book'),
  item(6, 'vidi', 'to see', 'verb'),
  item(7, 'domaco', 'house'),
];
const tile = (surface: string, base = surface, itemId: number | null = null): Tile => ({
  surface,
  base,
  reading: surface,
  itemId,
});
const sentence = (id: number, text: string, translation: string, tokens: Tile[]) =>
  ({ id, text, translation, tokens, grammar: id === 1 ? ['x:grammar:see'] : [] }) as unknown as GeneratorSentence; // prettier-ignore
const sentences = [
  sentence(1, 'Mi vidas ta domojn.', 'I see the houses.', [
    tile('Mi', 'mi'),
    tile('vidas', 'vidi', 6),
    tile('ta'),
    tile('domojn', 'domo', 1),
  ]),
  ...['One.', 'Two.', 'Three.'].map((t, i) => sentence(i + 2, 'Pano!', t, [tile('Pano', 'pano', 4)])), // prettier-ignore
];
const context: GeneratorContext = { sectionLevel: 'A1', taughtItems: taught, sentences };
const without = { ...context, sentences: [] };
/** Many draws, as the generators pick at random. */
const draw = (type: string, i: Item, c = context) =>
  Array.from({ length: 40 }, () => generators[type]!(i, c)).flat();

afterEach(() => jest.restoreAllMocks());

test.each(Object.keys(generators))(
  '%s makes valid exercises, and none of invalid items',
  (type) => {
    const made = draw(type, domo);
    expect(made.length).toBeGreaterThan(0);
    for (const e of made) {
      expect(e.type).toBe(type);
      expect(getExerciseType(type).payloadSchema.safeParse(e.payload).error).toBeUndefined();
    }
    expect(generators[type]!({ ...domo, id: 99, type: 'other' }, without)).toEqual([]);
  },
);

test('options never share a meaning, and what is heard never sounds like another option', () => {
  for (const type of ['choice', 'match_pairs', 'listen_choose'])
    for (const { payload } of draw(type, domo, without))
      expect(JSON.stringify(payload)).not.toContain('"itemId":7');
  for (const { payload } of draw('listen_choose', taught[1]!, without))
    expect(JSON.stringify(payload)).not.toContain('"itemId":3');
  expect(generators.choice!(domo, { ...without, taughtItems: taught.slice(0, 3) })).toEqual([]);
});

test('a sentence is blanked at the word, with the word named when another form is wanted', () => {
  const [e] = generators.fill_blank!(domo, context);
  expect(e!.payload).toMatchObject({
    prompt: 'I see the houses. (domo)',
    before: 'Mi vidas ta ',
    after: '.',
    accept: [{ text: 'domojn' }],
  });
  expect(e!.answerClip).toBeUndefined();
  const [same] = generators.fill_blank!(taught[3]!, context);
  expect((same!.payload as { prompt: string }).prompt).not.toContain('(');
});

test('a grammar point is practised on the sentences it was found in', () => {
  const point = { ...domo, id: 50, type: 'grammar', key: 'x:grammar:see' };
  expect(generators.reorder!(point, context)[0]!.answerClip).toEqual({ type: 'sentence', id: 1 });
  expect(generators.reorder!({ ...point, key: 'x:grammar:no' }, context)).toEqual([]);
});

test('meanings also accepted are only in typed answers in the base language', () => {
  for (const e of draw('typed_answer', domo)) {
    const { accept, answerLanguage } = e.payload as AnswerCheckPayload & { answerLanguage: string };
    const base = answerLanguage === 'base';
    // Another taught word for “house” is as right.
    const words = ['ta domo', 'domo', 'domino', 'ta domaco', 'domaco'];
    expect(accept.map((a) => a.text)).toEqual(base ? ['house', 'home'] : words);
    expect(alsoAcceptedMeaning(e, 'word')).toBe(base ? 'meaning' : null);
  }
});

test('a word heard alone may be written as another that sounds the same', () => {
  const [e] = generators.dictation!(taught[1]!, without);
  const { accept } = e!.payload as AnswerCheckPayload;
  expect(accept.map((a) => a.text)).toEqual(['ta kato', 'kato', 'ta khato', 'khato']);
});

test('an exercise no generator made gets the clip its generated one names (FR-130)', () => {
  for (const type of Object.keys(generators))
    for (const e of draw(type, domo)) expect(answerClip(e, context)).toEqual(e.answerClip);
  expect(answerClip({ type: 'reorder', payload: {} }, context)).toBeUndefined();
});

test('facets, tiles and phrases', () => {
  expect(Object.keys(wordReviewFacets('word'))).toEqual(['meaning', 'listening']);
  expect(wordReviewFacets('toString')).toEqual({});
  expect(splitWords("¿Qué tal, O'Hara? 3.5").map((t) => t.surface)).toEqual(['Qué', 'tal', "O'Hara", '3.5']); // prettier-ignore
  expect(tokenizeWords({ text: 'x', tiles: [tile('a')] })).toEqual([tile('a')]);
  const phrases = findPhrases((tiles) => [tiles.map((t) => t.surface).join('_')]);
  const tiles = ['a', 'b', 'c', 'b', 'c'].map((s) => tile(s));
  expect(phrases(tiles, (k) => k === 'b_c')).toEqual([{ start: 1, end: 3 }, { start: 3, end: 5 }]); // prettier-ignore
});

test('grammar is matched on the chosen reading of consecutive tokens (FR-236)', () => {
  const token = {
    surface: 'Habla',
    baseForm: 'hablar',
    pos: ['verb', 'present'],
    others: [{ baseForm: 'hablar', pos: ['verb', 'imperative'] }],
  } as unknown as AnalyzerToken;
  const point = (key: string, ...pattern: object[]) => ({ key, detection: [pattern] });
  const points = [
    point('present', { base: 'hablar', pos: ['verb', 'present'] }),
    point('order', { pos: ['verb', 'imperative'] }),
    point('surface', { surface: 'habla' }),
    point('two', { base: 'hablar' }, { surface: 'x' }),
  ];
  expect(matchGrammar([token], points)).toEqual(['present', 'surface']);
});

test('draws repeat only when the pool runs out', () => {
  let n = 0;
  expect(drawWithoutRepeats(3, () => n++ % 5, String)).toEqual([0, 1, 2]);
  expect(drawWithoutRepeats(3, () => 1, String)).toEqual([1, 1, 1]);
});
