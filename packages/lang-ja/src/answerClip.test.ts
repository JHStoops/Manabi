import type { Exercise, GeneratorContext, GeneratorSentence, Item } from '@manabi/core';
import { generators } from './generators';
import japanese from './index';

// FR-130 (#322): a pinned or authored exercise gets the clip its generated counterpart names.

const word = (id: number, written: string, reading: string): Item => ({
  id,
  courseId: 1,
  key: `w${id}`,
  type: 'word',
  levelCode: 'N5',
  data: { written, reading, senses: [{ partsOfSpeech: ['n'], meanings: [`m${id}`] }] },
  overrides: {},
  source: null,
  datasetVersion: null,
  archivedAt: null,
});
const items = [
  word(1, '犬', 'いぬ'),
  word(2, '猫', 'ねこ'),
  word(3, '水', 'みず'),
  word(4, '山', 'やま'),
  word(5, '食べる', 'たべる'),
];
const sentence: GeneratorSentence = {
  id: 9,
  text: '犬を見る。',
  tokens: [
    { surface: '犬', base: '犬', reading: 'いぬ', itemId: 1 },
    { surface: 'を', base: 'を', reading: 'を' },
    { surface: '見る', base: '見る', reading: 'みる' },
  ],
  translation: 'I see a dog.',
  grammar: [],
};
const context: GeneratorContext = { sectionLevel: 'N5', taughtItems: items, sentences: [sentence] };
const derive = (e: Exercise) => japanese.answerClip!({ type: e.type, payload: e.payload }, context);

describe('answerClip', () => {
  it.each(['word_bank', 'reorder', 'fill_blank', 'typed_answer', 'dictation'])(
    'derives what the %s generator names, from the payload alone',
    (type) => {
      for (const facet of [undefined, 'reading', 'meaning'] as const) {
        for (const target of items) {
          for (let i = 0; i < 20; i++) {
            const made = generators[type]!(target, { ...context, ...(facet && { facet }) });
            for (const e of made) expect(derive(e)).toEqual(e.answerClip);
          }
        }
      }
    },
  );

  it('names nothing for other types, a kanji answer, a different sentence or an untaught word', () => {
    const tile = { surface: '犬', base: '犬', reading: 'いぬ', itemId: 1 };
    const typed = (text: string, answerLanguage: string, itemId = 1) =>
      derive({
        type: 'typed_answer',
        payload: {
          prompt: 'p',
          answerLanguage,
          accept: [{ text, tiles: [{ ...tile, itemId }] }],
        },
      });
    expect(derive({ type: 'choice', payload: {} })).toBeUndefined();
    for (const type of ['word_bank', 'reorder', 'typed_answer', 'fill_blank', 'dictation']) {
      expect(derive({ type, payload: { prompt: type } })).toBeUndefined();
    }
    expect(typed('犬', 'base')).toBeUndefined();
    expect(typed('いぬ', 'target', 99)).toBeUndefined();
    expect(typed('dog', 'target')).toBeUndefined();
    expect(typed('犬', 'target')).toEqual({ type: 'item', id: 1 });
    expect(
      derive({ type: 'reorder', payload: { prompt: 'p', answer: { text: 'ほか', tiles: [] } } }),
    ).toBeUndefined();
    expect(
      derive({
        type: 'typed_answer',
        payload: { prompt: 'p', answerLanguage: 'target', accept: [] },
      }),
    ).toBeUndefined();
    const blank = (itemId: number, reading: string) =>
      derive({
        type: 'fill_blank',
        payload: {
          prompt: 'p',
          before: '',
          after: '',
          itemId,
          accept: [{ text: '犬', tiles: [{ ...tile, reading, itemId }] }],
        },
      });
    expect(blank(1, 'いぬ')).toEqual({ type: 'item', id: 1 });
    expect(blank(1, 'いぬの')).toBeUndefined();
    expect(blank(99, 'いぬ')).toBeUndefined();
    const heard = (audio: object) =>
      derive({
        type: 'dictation',
        payload: { prompt: 'p', audio, accept: [{ text: 'x', tiles: [] }] },
      });
    expect(heard({ text: 'x', reading: 'x' })).toBeUndefined();
    expect(heard({ text: 'x', reading: 'x', itemId: 2 })).toEqual({ type: 'item', id: 2 });
  });
});
