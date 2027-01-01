import { statSync } from 'node:fs';
import { join } from 'node:path';
import { kanjiVgToHanziWriter } from '@manabi/importers';
import { russian } from '@manabi/lang-ru/src/server';

// Russian print letter stroke data (#645): FR-273.

const ALPHABET = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
const KEYS = [...ALPHABET, ...ALPHABET.toLowerCase()].map((c) => `ru:letter:${c}`);

describe('Russian print strokes (FR-273)', () => {
  const strokes = russian.strokes!;

  it('has exactly the 33 letters, upper and lower case', () => {
    expect(ALPHABET).toHaveLength(33);
    expect(Object.keys(strokes).sort()).toEqual([...KEYS].sort());
  });

  it('keeps the data file small, as the server plugin loads it', () => {
    const file = join(__dirname, '../../../../../packages/lang-ru/src/strokes.ts');
    expect(statSync(file).size).toBeLessThan(25_000);
  });

  it.each(KEYS)('draws %s in the 109 box through the KanjiVG converter', (key) => {
    const paths = strokes[key]!;
    expect(paths.length).toBeGreaterThanOrEqual(1);
    const { strokes: drawn, medians } = kanjiVgToHanziWriter(paths);
    expect(drawn).toHaveLength(paths.length);
    expect(medians).toHaveLength(paths.length);
    // Every coordinate of the centerline lies inside the box (descenders reach about 109).
    for (const [, x, y] of paths.join(' ').matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)) {
      expect(Number(x)).toBeGreaterThanOrEqual(0);
      expect(Number(x)).toBeLessThanOrEqual(109);
      expect(Number(y)).toBeGreaterThanOrEqual(0);
      expect(Number(y)).toBeLessThanOrEqual(109);
    }
  });
});
