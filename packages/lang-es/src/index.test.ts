import { choicePayloadSchema } from '@manabi/core';
import type { GeneratorContext, Item } from '@manabi/core';
import { spanish } from './index';

// FR-242, FR-241: the stub Spanish plugin (issue #82).

const word = (id: number, w: string, meaning: string): Item => ({
  id,
  courseId: 1,
  key: `es:word:${w}`,
  type: 'word',
  levelCode: 'A1',
  data: { word: w, meaning },
  overrides: {},
  source: null,
  datasetVersion: null,
  archivedAt: null,
});

const items = [
  word(1, 'agua', 'water'),
  word(2, 'pan', 'bread'),
  word(3, 'leche', 'milk'),
  word(4, 'café', 'coffee'),
];
const context: GeneratorContext = { sectionLevel: 'A1', taughtItems: items, sentences: [] };

describe('spanish stub plugin', () => {
  it('turns off every Japanese-only feature (FR-241)', () => {
    expect(Object.values(spanish.features)).toEqual([false, false, false, false]);
  });

  it('asks a word both ways with valid, repeatable choices', () => {
    const exercises = spanish.generators.choice!(items[0]!, context);
    expect(exercises).toEqual(spanish.generators.choice!(items[0]!, context));
    const [meaning, wordFor] = exercises.map((e) => choicePayloadSchema.parse(e.payload));
    expect(meaning!.prompt).toBe('agua');
    expect(meaning!.options[meaning!.correct]!.text).toBe('water');
    expect(wordFor!.prompt).toBe('water');
    expect(wordFor!.options[wordFor!.correct]).toEqual({ text: 'agua', itemId: 1 });
  });

  it('skips a distractor that shares a meaning, so options stay distinct', () => {
    const taught = [...items, word(5, 'té', 'tea')];
    taught[1] = word(2, 'agüita', 'water');
    for (const e of spanish.generators.choice!(items[0]!, { ...context, taughtItems: taught })) {
      const payload = choicePayloadSchema.parse(e.payload);
      expect(payload.options.map((o) => o.itemId)).not.toContain(2);
    }
  });

  it('makes no choice without 3 distractors', () => {
    expect(
      spanish.generators.choice!(items[0]!, { ...context, taughtItems: items.slice(0, 3) }),
    ).toEqual([]);
  });

  it('accepts an answer ignoring case and outer spaces', () => {
    const accept = [{ text: 'Agua', tiles: [] }];
    expect(spanish.checkAnswer(' agua ', accept, false)).toEqual({ result: 'correct' });
    expect(spanish.checkAnswer('pan', accept, false)).toEqual({ result: 'wrong' });
  });

  it('shows a teaching card with overrides applied and no reading', () => {
    const item = { ...items[0]!, overrides: { meaning: 'water (drink)' } };
    expect(spanish.teachingCard(item, 'A1')).toEqual({
      term: 'agua',
      reading: null,
      meaning: 'water (drink)',
      spoken: 'agua',
    });
    expect(spanish.itemReading(item)).toBe('agua');
  });

  it('splits untiled text on spaces and keeps stored tiles', () => {
    expect(spanish.tokenize({ text: 'el agua' }).map((t) => t.surface)).toEqual(['el', 'agua']);
    const tiles = [{ surface: 'agua', base: 'agua', reading: 'agua' }];
    expect(spanish.tokenize({ text: 'x', tiles })).toEqual(tiles);
    expect(spanish.readingOf(tiles)).toBe('agua');
  });

  it('reviews words by meaning and searches them by word and meaning', () => {
    expect(spanish.reviewFacets('word')).toEqual({ meaning: ['choice'] });
    expect(spanish.reviewFacets('kanji')).toEqual({});
    expect(spanish.libraryFields(items[3]!).terms).toEqual(['café', 'coffee']);
    expect(spanish.libraryFields({ type: 'word', data: {} }).terms).toEqual([]);
  });

  it('has no input help, lookups, annotations or grammar, and keeps analyzer words whole', () => {
    expect(spanish.convertInput('agua', 'target')).toBe('agua');
    expect(spanish.lookupKeys([])).toEqual([]);
    expect(spanish.phrases([], () => true)).toEqual([]);
    expect(spanish.annotate([], [], 'always')).toEqual([]);
    expect(spanish.detectGrammar([], [])).toEqual([]);
    const token = {
      surface: 'agua',
      pos: [],
      conjugationType: null,
      conjugationForm: null,
      baseForm: null,
      reading: null,
    };
    expect(spanish.segment([token])).toEqual([
      { surface: 'agua', base: 'agua', reading: 'agua', counted: true },
    ]);
    expect(spanish.teachingCard({ ...items[0]!, data: {} }, 'A1').term).toBe('es:word:agua');
  });
});

test('a word is keyed by itself, a phrase without its spaces (DR-02, #523)', () => {
  expect(spanish.wordKey({ written: 'café', reading: 'café' })).toBe('es:word:café');
  expect(spanish.wordKey({ written: 'a través de', reading: 'a través de' })).toBe(
    'es:word:a_través_de',
  );
});
