import { pickWrongWords } from './wrongWords';
import type { GeneratorContext, LanguagePlugin } from './languagePlugin';
import type { Tile } from './sentence';

// FR-144: the wrong words of a typed sentence's word bank.

const tile = (surface: string, itemId: number | null = 1): Tile => ({
  surface,
  base: surface,
  reading: surface,
  itemId,
});
// A stub plugin: tiles as stored, answers right when equal to an accepted text.
const plugin = {
  tokenize: ({ tiles }: { tiles: Tile[] }) => tiles,
  checkAnswer: (given: string, accept: { text: string }[]) => ({
    result: accept.some((a) => a.text === given) ? 'correct' : 'wrong',
  }),
} as unknown as LanguagePlugin;
const context = (words: Tile[]) =>
  ({ sentences: [{ tokens: words }] }) as unknown as GeneratorContext;
const answer = [tile('a'), tile('b')];
const typed = { accept: [{ text: 'a b', tiles: answer }], answerLanguage: 'target' };
const pool = [tile('c'), tile('d'), tile('e'), tile('f'), tile('g')];

describe('pickWrongWords', () => {
  it('picks 2 to 4 distinct lesson words, none of them an answer tile', () => {
    const words = pickWrongWords(
      'typed_answer',
      typed,
      plugin,
      context([...answer, ...pool, ...pool]),
    );
    expect(words).toHaveLength(4);
    expect(new Set(words.map((w) => w.surface)).size).toBe(4);
    expect(words.map((w) => w.surface)).not.toEqual(expect.arrayContaining(['a']));
    expect(words.every((w) => w.surface !== 'b')).toBe(true);
  });

  it('skips tiles with no item and returns none for fewer than 2', () => {
    const ctx = context([tile('c'), tile('d', null), tile('e', null), tile('a')]);
    expect(pickWrongWords('typed_answer', typed, plugin, ctx)).toEqual([]);
  });

  it('skips a word that fits the accept list itself', () => {
    const p = { ...typed, accept: [...typed.accept, { text: 'c', tiles: [] }] };
    const words = pickWrongWords(
      'typed_answer',
      p,
      plugin,
      context([tile('c'), tile('d'), tile('e')]),
    );
    expect(words.map((w) => w.surface).sort()).toEqual(['d', 'e']);
  });

  it('skips a word that occurs inside an answer stored without tiles', () => {
    const p = { ...typed, accept: [{ text: 'abc de', tiles: [tile('abc de'), tile('x')] }] };
    const words = pickWrongWords(
      'typed_answer',
      p,
      plugin,
      context([tile('abc'), tile('de'), tile('f'), tile('g')]),
    );
    expect(words.map((w) => w.surface).sort()).toEqual(['f', 'g']);
  });

  it('serves fill_blank without options only', () => {
    const blank = { ...typed, before: '', after: '' };
    const ctx = context(pool);
    expect(pickWrongWords('fill_blank', blank, plugin, ctx).length).toBeGreaterThan(1);
    expect(pickWrongWords('fill_blank', { ...blank, options: ['a', 'b'] }, plugin, ctx)).toEqual(
      [],
    );
  });

  it('serves neither a base-language answer, a one-tile answer, nor another type', () => {
    const ctx = context(pool);
    expect(
      pickWrongWords('typed_answer', { ...typed, answerLanguage: 'base' }, plugin, ctx),
    ).toEqual([]);
    const one = { ...typed, accept: [{ text: 'a', tiles: [tile('a')] }] };
    expect(pickWrongWords('typed_answer', one, plugin, ctx)).toEqual([]);
    expect(pickWrongWords('word_bank', typed, plugin, ctx)).toEqual([]);
  });
});
