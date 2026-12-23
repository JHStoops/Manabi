import { join } from 'node:path';
import { levelListsDir, readLevelLists, readLevelOrder } from './levelLists';

const FIXTURE = join(__dirname, '../fixtures/tanos');

describe('readLevelLists (FR-233, SDD section 10 step 2)', () => {
  it('parses the N5 and N4 fixture lists, keeping the easier level of a repeated entry', async () => {
    expect(await readLevelLists('N4', FIXTURE)).toEqual({
      datasetVersion: '2010-11-21',
      licence: 'CC BY',
      attribution: 'JLPT Resources by Jonathan Waller (tanos.co.uk)',
      levels: ['N5', 'N4'],
      kanji: [
        { key: 'ja:kanji:水', level: 'N5' },
        { key: 'ja:kanji:日', level: 'N5' },
      ],
      words: [
        { level: 'N5', written: '水', reading: 'みず' },
        { level: 'N5', written: 'あさって', reading: 'あさって' },
        { level: 'N4', written: '会う', reading: 'あう' },
      ],
    });
  });

  it('skips levels above the ceiling and levels with no files', async () => {
    expect((await readLevelLists('N3', FIXTURE)).levels).toEqual(['N5', 'N4']);
    const n2 = await readLevelLists('N2', FIXTURE);
    expect(n2.levels).toEqual(['N5', 'N4', 'N2']);
    expect(n2.kanji).toContainEqual({ key: 'ja:kanji:逢', level: 'N2' });
  });

  it('rejects a ceiling that is not a level', async () => {
    await expect(readLevelLists('N6', FIXTURE)).rejects.toThrow(/N6 is not one of N5, N4/);
  });

  it('reads the ceiling of its own language, and every level when only others are named (#523)', async () => {
    expect((await readLevelLists('C2,N4', FIXTURE)).levels).toEqual(['N5', 'N4']);
    expect((await readLevelLists('C2', FIXTURE)).levels).toEqual(['N5', 'N4', 'N2']);
    await expect(readLevelLists('C2,N6', FIXTURE)).rejects.toThrow(/N6/);
    // A server configured before Spanish came.
    const es = await readLevelLists('N1', levelListsDir('es'));
    expect(es.levels).toEqual(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
    expect((await readLevelLists('N1, A2', levelListsDir('es'))).levels).toEqual(['A1', 'A2']);
  });

  it('refuses a language with no lists', () => {
    expect(() => levelListsDir('xx')).toThrow(/xx/);
  });

  it('reads the committed Spanish copy, with no separate readings (#523)', async () => {
    const lists = await readLevelLists('C2', levelListsDir('es'));
    expect(await readLevelOrder('es')).toEqual(lists.levels);
    expect(lists.licence).toBe('CC BY-NC-SA 4.0');
    expect(lists.kanji).toEqual([]);
    const count = (level: string) => lists.words.filter((w) => w.level === level).length;
    expect(lists.levels.map(count)).toEqual([1265, 1662, 1365, 906, 763, 1500]);
    expect(lists.words).toContainEqual({ level: 'A1', written: 'perro', reading: 'perro' });
    // Wiktionary has these only as forms of other words, so a filter once dropped them.
    const a1 = lists.words.filter((w) => w.level === 'A1').map((w) => w.written);
    expect(a1).toEqual(expect.arrayContaining(['muy', 'tu', 'ti', 'ellos', 'eso', 'gran', 'nos']));
    expect(lists.words).toContainEqual({
      level: 'B1',
      written: 'a través de',
      reading: 'a través de',
    });
    expect(lists.words.filter((w) => !/^[a-záéíóúüñ]+( [a-záéíóúüñ]+)*$/.test(w.written))).toEqual(
      [],
    );
  });

  it('reads the committed Japanese copy', async () => {
    const lists = await readLevelLists('N1', levelListsDir('ja'));
    expect(lists.levels).toEqual(['N5', 'N4', 'N3', 'N2', 'N1']);
    expect(lists.kanji).toHaveLength(79 + 166 + 367 + 367 + 1232);
    expect(lists.words).toHaveLength(687 + 581 + 1556 + 1681 + 2728);
    // Fixed in the copy (data/tanos/README.md).
    expect(lists.words).toContainEqual({ level: 'N5', written: '明るい', reading: 'あかるい' });
    expect(lists.words.some((w) => w.written === '明い')).toBe(false);
    expect(lists.words).toContainEqual({ level: 'N4', written: '落ちる', reading: 'おちる' });
    expect(lists.words.some((w) => w.written === '落る' || w.written === '電報')).toBe(false);
    expect(lists.words).toContainEqual({ level: 'N3', written: '許可', reading: 'きょか' });
    expect(lists.words).toContainEqual({ level: 'N2', written: '対立', reading: 'たいりつ' });
    expect(lists.words).toContainEqual({ level: 'N1', written: '発足', reading: 'ほっそく' });
    // No leftover separators or する suffixes from the source rows (刷る する, to print, is a word).
    const bad = lists.words.filter(
      ({ written, reading }) =>
        /[・、/（）()\s]/.test(written + reading) ||
        (/.する$/.test(reading) && !written.endsWith('する')),
    );
    expect(bad).toEqual([]);
  });
});
