import type { Item } from '@manabi/core';
import { generators } from './generators';
import { alsoAcceptedFacet, reviewFacets, sentenceTypes, testsFacet } from './reviewFacets';

describe('reviewFacets (FR-110)', () => {
  it('gives each item type its facets and their exercise types', () => {
    expect(reviewFacets('kana')).toEqual({ reading: ['choice', 'typed_answer'] });
    expect(reviewFacets('kanji')).toEqual({
      meaning: ['choice', 'typed_answer'],
      reading: ['reading_in_context'],
    });
    expect(reviewFacets('word')).toEqual({
      meaning: ['choice', 'typed_answer', 'fill_blank'],
      reading: ['typed_answer'],
      listening: ['listen_choose', 'dictation'],
    });
    expect(reviewFacets('grammar')).toEqual({ usage: ['fill_blank', 'reorder'] });
  });

  it('gives a word written only in kana no reading facet, after overrides (#225)', () => {
    const entry = (written: string, overrides = {}) => ({
      data: { written, reading: 'みず', senses: [{ partsOfSpeech: ['n'], meanings: ['water'] }] },
      overrides,
    });
    expect(reviewFacets('word', entry('水'))).toEqual({
      meaning: ['choice', 'typed_answer', 'fill_blank'],
      reading: ['typed_answer'],
      listening: ['listen_choose', 'dictation'],
    });
    expect(reviewFacets('word', entry('みず'))).toEqual({
      meaning: ['choice', 'typed_answer', 'fill_blank'],
      listening: ['listen_choose', 'dictation'],
    });
    expect(reviewFacets('word', entry('水', { written: 'みず' }))).toEqual({
      meaning: ['choice', 'typed_answer', 'fill_blank'],
      listening: ['listen_choose', 'dictation'],
    });
    expect(reviewFacets('word', entry('みず', { written: '水' }))).toEqual(reviewFacets('word'));
    // Data that is not a word keeps every facet of the type.
    expect(reviewFacets('word', { data: {}, overrides: {} })).toEqual(reviewFacets('word'));
    expect(reviewFacets('kanji', entry('水'))).toEqual(reviewFacets('kanji'));
  });

  it('gives unknown types no facets', () => {
    expect(reviewFacets('toString')).toEqual({});
  });
});

describe('testsFacet (FR-112)', () => {
  const typed = (answerLanguage: string) => ({
    type: 'typed_answer',
    payload: { prompt: 'p', answerLanguage, accept: [{ text: 'a', tiles: [] }] },
  });
  const choice = (itemIds: (number | undefined)[]) => ({
    type: 'choice',
    payload: {
      prompt: 'p',
      options: itemIds.map((itemId, i) => ({ text: `o${i}`, ...(itemId ? { itemId } : {}) })),
      correct: 0,
    },
  });

  it("serves a kanji's meaning only with exercises that ask for it", () => {
    expect(testsFacet(typed('base'), 'kanji', 'meaning')).toBe(true);
    expect(testsFacet(typed('target'), 'kanji', 'meaning')).toBe(false);
    expect(testsFacet(choice([1, 2, 3, 4]), 'kanji', 'meaning')).toBe(true);
    expect(
      testsFacet(choice([undefined, undefined, undefined, undefined]), 'kanji', 'meaning'),
    ).toBe(false);
  });

  it("serves a word's reading with kana-tile reading questions and its meaning with the rest (#225)", () => {
    const tile = (surface: string, base: string) => ({
      surface,
      base,
      reading: surface,
      itemId: 1,
    });
    const typedTiles = (
      answerLanguage: string,
      ...accept: [string, ReturnType<typeof tile>[]][]
    ) => ({
      type: 'typed_answer',
      payload: {
        prompt: 'p',
        answerLanguage,
        accept: accept.map(([text, tiles]) => ({ text, tiles })),
      },
    });
    // How do you read 水? (with an answer added from a report, which keeps it a reading question)
    const reading = typedTiles('target', ['みず', [tile('みず', '水')]], ['水', []]);
    // Which word means “water”? / Which word means “coffee”? (a kana-only word)
    const written = typedTiles('target', ['水', [tile('水', '水')]]);
    const kanaWord = typedTiles('target', ['コーヒー', [tile('コーヒー', 'コーヒー')]]);
    const untiled = typedTiles('target', ['みず', []]);
    const english = typedTiles('base', ['water', []]);
    expect(testsFacet(reading, 'word', 'reading')).toBe(true);
    expect(testsFacet(reading, 'word', 'meaning')).toBe(false);
    for (const meaning of [written, kanaWord, untiled, english]) {
      expect(testsFacet(meaning, 'word', 'meaning')).toBe(true);
      expect(testsFacet(meaning, 'word', 'reading')).toBe(false);
    }
    expect(testsFacet(typed('target'), 'word', 'meaning')).toBe(true);
    expect(testsFacet(choice([1, 2, 3, 4]), 'word', 'meaning')).toBe(true);
  });

  it('serves other facets and item types with any exercise of their types', () => {
    expect(testsFacet(typed('target'), 'kanji', 'reading')).toBe(true);
  });
});

describe('testsFacet with generated word exercises (#225)', () => {
  const water = {
    id: 1,
    courseId: 1,
    key: 'w',
    type: 'word',
    levelCode: 'N5',
    data: {
      written: '水',
      reading: 'みず',
      senses: [{ partsOfSpeech: ['n'], meanings: ['water'] }],
    },
    overrides: {},
    source: null,
    datasetVersion: null,
    archivedAt: null,
  } as Item;
  const ctx = { sectionLevel: 'N5', taughtItems: [water], sentences: [] };

  it('keeps a generated reading exercise in reading and meaning typed answers in meaning', () => {
    const [reading] = generators.typed_answer!(water, { ...ctx, facet: 'reading' });
    expect(testsFacet(reading!, 'word', 'reading')).toBe(true);
    expect(testsFacet(reading!, 'word', 'meaning')).toBe(false);
    for (let i = 0; i < 20; i++) {
      const [meaning] = generators.typed_answer!(water, ctx);
      expect(testsFacet(meaning!, 'word', 'meaning')).toBe(true);
      expect(testsFacet(meaning!, 'word', 'reading')).toBe(false);
    }
  });
});

describe('alsoAcceptedFacet and sentenceTypes (FR-229, #303)', () => {
  const typed = (answerLanguage: string, tiles: { surface: string; base: string }[] = []) => ({
    type: 'typed_answer',
    payload: {
      prompt: 'p',
      answerLanguage,
      accept: [{ text: 'a', tiles: tiles.map((t) => ({ ...t, reading: t.surface })) }],
    },
  });

  it('takes a gloss typed in English, or a word typed as its kana reading', () => {
    expect(alsoAcceptedFacet(typed('base'), 'kanji')).toBe('meaning');
    expect(alsoAcceptedFacet(typed('base'), 'word')).toBe('meaning');
    expect(alsoAcceptedFacet(typed('base'), 'kana')).toBe('reading');
    expect(alsoAcceptedFacet(typed('target', [{ surface: 'みず', base: '水' }]), 'word')).toBe(
      'reading',
    );
  });

  it('takes nothing for a written-form answer, a kanji reading in a word or other types', () => {
    expect(alsoAcceptedFacet(typed('target', [{ surface: '水', base: '水' }]), 'word')).toBeNull();
    expect(
      alsoAcceptedFacet(typed('target', [{ surface: 'せい', base: '生' }]), 'kanji'),
    ).toBeNull();
    expect(alsoAcceptedFacet(typed('base'), 'grammar')).toBeNull();
    expect(alsoAcceptedFacet({ type: 'fill_blank', payload: {} }, 'word')).toBeNull();
  });

  it('names the sentence-based exercise types', () => {
    expect([...sentenceTypes].sort()).toEqual(
      ['fill_blank', 'reading_in_context', 'reorder', 'word_bank'].sort(),
    );
  });
});
