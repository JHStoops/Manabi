import { parseSayings, sayingsMode, SAYINGS_PER_SESSION } from './sayings';
import type { SayingsModeOptions } from './sayings';
import type { ChoicePayload } from './exercises/choice';

// FR-267 (#604): the sayings practice mode, whatever the language.

const write = (notation: string) => ({
  text: notation,
  tiles: notation.split(' ').map((w) => ({ surface: w, base: w, reading: w })),
});
/** `n` sayings, two per idea; the first ten at A1, the others at A2. */
const list = (n: number) =>
  parseSayings(
    Array.from({ length: n }, (_, i) =>
      [
        `s${i} b${i} // e${i}`,
        `literal ${i}`,
        `meaning ${i}`,
        i % 2 ? '' : `english ${i}`,
        i ? 'everyday' : 'rude',
        i < 10 ? 'A1' : 'A2',
        `idea ${Math.floor(i / 2)}`,
        `Situation ${i}.`,
        `Example ${i}`,
        `translation ${i}`,
        `source ${i}`,
        ...(i ? [] : ['a note']),
      ].join(' | '),
    ).join('\n'),
    write,
  );
const mode = (over: Partial<SayingsModeOptions> = {}) =>
  sayingsMode({
    title: 'Sayings',
    description: 'd',
    recommendedFrom: { levelCode: 'A1', unit: 1 },
    sayings: list(20),
    levels: ['A1', 'A2'],
    spoken: (s) => s.text,
    reading: () => null,
    ...over,
  });
const context = (levels: string[], options: string[] = []) => ({
  levels,
  options: options.map((id) => ({ id, learned: true })),
  items: [],
});

describe('parseSayings', () => {
  it('reads a line, with the place its ending starts', () => {
    expect(list(1)[0]).toMatchObject({
      text: 's0 b0 e0',
      endingAt: 6,
      equivalent: 'english 0',
      use: 'rude',
      example: { text: 'Example 0', translation: 'translation 0' },
      note: 'a note',
    });
    expect(list(2)[1]).toMatchObject({ equivalent: null, note: null });
  });

  it.each(['a // b | too | few', `a b${' | x'.repeat(10)}`, `a // b // c${' | x'.repeat(10)}`])(
    'refuses %s',
    (line) => expect(() => parseSayings(line, write)).toThrow('Not a saying'),
  );
});

describe('sayingsMode', () => {
  it('asks about 5 sayings in two ways each, and teaches each first', () => {
    const { exercises, cards } = mode().generate(10, context(['A1']));
    expect(cards).toHaveLength(SAYINGS_PER_SESSION);
    expect(exercises).toHaveLength(10);
    expect(new Set(exercises.map((e) => JSON.stringify(e.payload))).size).toBe(10);
    expect(mode().alwaysTeach).toBe(true);
  });

  it('takes the reached levels first, then the easiest', () => {
    const levelsOf = (reached: string[]) =>
      Array.from({ length: 20 }, () => mode().generate(10, context(reached)).cards).flatMap(
        (cards) => cards.map((c) => (Number(/\d+/.exec(c.term)![0]) < 10 ? 'A1' : 'A2')),
      );
    expect(new Set(levelsOf(['A1']))).toEqual(new Set(['A1']));
    expect(new Set(levelsOf([]))).toEqual(new Set(['A1']));
    expect(new Set(levelsOf(['A1', 'A2']))).toEqual(new Set(['A1', 'A2']));
  });

  it('puts everything the list knows on the card', () => {
    const { cards } = mode({ sayings: list(1) }).generate(10);
    expect(cards[0]).toMatchObject({
      term: 's0 b0 e0',
      meaning: 'meaning 0',
      details: [
        { label: 'Word for word', text: 'literal 0' },
        { label: 'In English', text: 'english 0' },
        { label: 'How it is used', text: expect.stringContaining('Rude') },
        { label: 'Note', text: 'a note' },
        { label: 'Example', text: 'translation 0', target: { text: 'Example 0' } },
      ],
    });
  });

  it('leaves out questions it has no wrong options for, and orders of two words', () => {
    const one = mode({ sayings: list(1) }).generate(10).exercises;
    expect(one.map((e) => e.type)).toEqual(['reorder']);
    const short = list(1).map((s) => ({ ...s, tiles: s.tiles.slice(0, 2) }));
    expect(mode({ sayings: short }).generate(10).exercises).toEqual([]);
  });

  // FR-268: options that pick groups of sayings.
  it('asks only the picked groups, with wrong options from them and the shared one', () => {
    const sayings = list(20).map((s, i) => ({
      ...s,
      groups: [i < 2 ? 'x' : i < 12 ? 'all' : 'y'],
      groupText: 'Here',
    }));
    const grouped = mode({ sayings, sharedGroup: 'all', groupLabel: 'Where' });
    for (let i = 0; i < 30; i++) {
      const { exercises, cards } = grouped.generate(10, context(['A1'], ['x']));
      expect(cards.map((c) => c.term).sort()).toEqual(['s0 b0 e0', 's1 b1 e1']);
      expect(cards[0]!.details).toContainEqual({ label: 'Where', text: 'Here' });
      for (const e of exercises.filter((x) => x.type === 'choice')) {
        for (const { text } of (e.payload as ChoicePayload).options) {
          expect(Number(/\d+/.exec(text)![0])).toBeLessThan(12);
        }
      }
    }
  });
});
