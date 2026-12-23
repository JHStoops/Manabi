import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { levelListsDir, readLevelLists } from './levelLists';
import type { DictionaryImport } from './jmdict';
import { wiktionaryDir } from './lexicon';
import { readWiktionary, storeWiktionary, wiktionaryWords } from './wiktionary';
import type { WiktionaryData } from './wiktionary';

const FIXTURE = join(__dirname, '../fixtures/wiktionary-es');

const word = (written: string, level = 'A1') => ({ level, written, reading: written });
const key = ({ written }: { written: string }) => `k:${written}`;

async function dictionary(data: WiktionaryData): Promise<Map<string, DictionaryImport>> {
  const all: DictionaryImport[] = [];
  await storeWiktionary(data, async (batch) => void all.push(...batch));
  return new Map(all.map((e) => [e.sourceId, e]));
}

describe('the Wiktionary import on the fixture (#525, FR-226)', () => {
  let dir: string;
  let data: WiktionaryData;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'wiktionary-'));
    const read = (name: string) => readFile(join(FIXTURE, name));
    await writeFile(join(dir, 'manifest.json'), await read('manifest.json'));
    await writeFile(join(dir, 'entries.jsonl.gz'), gzipSync(await read('entries.jsonl')));
    await writeFile(join(dir, 'forms.tsv.gz'), gzipSync(await read('forms.tsv')));
    data = await readWiktionary(dir);
  });
  afterAll(() => rm(dir, { recursive: true }));

  const item = (written: string) => wiktionaryWords(data, [word(written)], key).items[0]?.data;

  it('makes one item per wanted word, with its level and entry, and lists the others', () => {
    const parsed = wiktionaryWords(
      data,
      [word('gato'), word('sin embargo', 'A2'), word('gato', 'B1'), word('zzz')],
      key,
    );
    expect(parsed).toMatchObject({
      datasetVersion: '2026-12-23',
      levels: [
        { key: 'k:gato', level: 'A1' },
        { key: 'k:sin embargo', level: 'A2' },
      ],
      entries: [
        { key: 'k:gato', entryId: 'gato' },
        { key: 'k:sin embargo', entryId: 'sin embargo' },
      ],
      unmatched: [word('zzz')],
    });
    expect(item('gato')).toMatchObject({
      written: 'gato',
      gender: 'm',
      feminine: 'gata',
      plural: 'gatos',
    });
  });

  it('keeps the general senses only: not regional, slang or crude ones', () => {
    const { senses } = item('gato') as { senses: { meanings: string[] }[] };
    expect(senses[0]).toEqual({ partsOfSpeech: ['noun'], meanings: ['cat'] });
    const all = JSON.stringify([senses, item('coger')]);
    expect(all).not.toMatch(/prostitute|servant|to have sex|to choose/);
    // Nothing but crude senses: no item.
    expect(item('mierda')).toBeUndefined();
  });

  it('takes every part of speech, the main one first, and one gender of a noun', () => {
    const parts = (written: string) => [
      ...new Set(
        (item(written) as { senses: { partsOfSpeech: string[] }[] }).senses.flatMap(
          (s) => s.partsOfSpeech,
        ),
      ),
    ];
    expect(parts('medio')).toEqual(['adjective', 'noun', 'adverb']);
    expect(item('medio')).toMatchObject({ gender: 'm', feminine: 'media', plural: 'medios' });
    expect(item('capital')).toMatchObject({
      gender: 'f',
      senses: [
        { partsOfSpeech: ['noun'], meanings: ['capital city', 'capital'] },
        { partsOfSpeech: ['adjective'], meanings: ['capital'] },
      ],
    });
  });

  it('takes a name only when the word is nothing else', () => {
    expect(item('España')).toMatchObject({
      gender: 'f',
      senses: [{ partsOfSpeech: ['noun'], meanings: ['Spain'] }],
    });
  });

  it('stores one dictionary entry per word, found by every form (FR-263)', async () => {
    const entries = await dictionary(data);
    expect(entries.size).toBe(14);
    expect(entries.get('hablar')).toMatchObject({
      written: 'hablar',
      reading: 'hablar',
      common: true,
      crude: false,
      characters: [],
      forms: ['hablar', 'hablo', 'háblame'],
    });
    // A meaning is found without its "to" too.
    expect(entries.get('hablar')!.meanings).toEqual(expect.arrayContaining(['to speak', 'speak']));
    expect(entries.get('capital')!.data.senses).toEqual([
      { partsOfSpeech: ['noun', 'feminine'], meanings: ['capital city', 'capital'] },
      { partsOfSpeech: ['noun', 'masculine'], meanings: ['capital', 'money'] },
      { partsOfSpeech: ['adjective'], meanings: ['capital'] },
    ]);
    expect(entries.get('España')!.data.senses[0]).toEqual({
      partsOfSpeech: ['name', 'feminine'],
      meanings: ['Spain'],
    });
  });

  it('marks crude senses and never offers them for a search by meaning', async () => {
    const entries = await dictionary(data);
    expect(entries.get('coger')!.data.senses.at(-1)).toEqual({
      partsOfSpeech: ['verb', 'Latin America', 'vulgar'],
      meanings: ['to have sex', 'to fuck', 'to bang'],
      crude: true,
    });
    expect(entries.get('coger')!.meanings).not.toContain('to have sex');
    expect(entries.get('mierda')).toMatchObject({ crude: true, meanings: [] });
  });
});

describe('the committed Spanish dictionary (#525)', () => {
  let data: WiktionaryData;
  let items: { written: string; senses: { partsOfSpeech: string[]; meanings: string[] }[] }[];
  let unmatched: unknown[];

  beforeAll(async () => {
    data = await readWiktionary(wiktionaryDir('es'));
    const { words } = await readLevelLists(levelListsDir('es'));
    const parsed = wiktionaryWords(data, words, key);
    items = parsed.items.map((i) => i.data as (typeof items)[number]);
    unmatched = parsed.unmatched;
  });

  it('has its licence, and an entry and forms for every listed word', () => {
    expect(data.licence).toBe('CC BY-SA 4.0');
    expect(data.attribution).toMatch(/Wiktionary/);
    expect(unmatched).toEqual([]);
    expect(items).toHaveLength(7461);
    expect(items.filter((i) => !data.forms.get(i.written)?.includes(i.written))).toEqual([]);
  });

  it('gives each listed word a first meaning short enough for an option', () => {
    const first = items.map((i) => i.senses[0]!.meanings[0]!);
    expect(first.filter((m) => m.length > 35)).toEqual([]);
    expect(first.filter((m) => /(alternative|synonym|form|spelling) of|[:;]/.test(m))).toEqual([]);
  });

  it('puts the everyday meaning first', () => {
    const meaning = new Map(items.map((i) => [i.written, i.senses[0]!.meanings[0]]));
    expect(
      ['sin embargo', 'coger', 'casa', 'ser', 'tiempo', 'carro', 'vino', 'papa', 'mañana'].map(
        (w) => meaning.get(w),
      ),
    ).toEqual([
      'however',
      'to take',
      'house',
      'to be',
      'time',
      'car',
      'wine',
      'potato',
      'tomorrow',
    ]);
  });
});

describe('the committed Russian dictionary (#565)', () => {
  type Word = {
    written: string;
    stressed?: string;
    gender?: string;
    aspect?: string;
    partners?: string[];
    forms?: string[];
    senses: { partsOfSpeech: string[]; meanings: string[] }[];
  };
  let data: WiktionaryData;
  let items: Map<string, Word>;
  let unmatched: unknown[];

  beforeAll(async () => {
    data = await readWiktionary(wiktionaryDir('ru'));
    const { words } = await readLevelLists(levelListsDir('ru'));
    const parsed = wiktionaryWords(data, words, key);
    items = new Map(parsed.items.map((i) => [(i.data as Word).written, i.data as Word]));
    unmatched = parsed.unmatched;
  }, 60_000);

  it('has its licence, and an entry and forms for every listed word', () => {
    expect(data.licence).toBe('CC BY-SA 4.0');
    expect(unmatched).toEqual([]);
    expect(items.size).toBe(9636);
    expect([...items.keys()].filter((w) => !data.forms.get(w)?.includes(w))).toEqual([]);
  });

  it('marks the stress of every word of two syllables or more, except where ё shows it', () => {
    const syllables = (w: string) => w.match(/[аеёиоуыэюя]/gi)?.length ?? 0;
    const bare = [...items.values()].filter(
      ({ written, stressed }) =>
        !stressed && written.split(' ').some((w) => syllables(w) > 1 && !w.includes('ё')),
    );
    expect(bare.map((i) => i.written)).toEqual([]);
    const wrong = [...items.values()].filter(
      ({ written, stressed }) => stressed && stressed.replace(/\u0301/g, '') !== written,
    );
    expect(wrong.map((i) => i.written)).toEqual([]);
  });

  it('gives verbs their aspect and partner, and words their forms with stress', () => {
    expect(items.get('получить')).toMatchObject({
      stressed: 'получи́ть',
      aspect: 'perfective',
      partners: ['получа́ть'],
    });
    expect(items.get('говорить')!.forms!.slice(0, 3)).toEqual(['говорю́', 'говори́шь', 'говори́т']);
    expect(items.get('город')).toMatchObject({ gender: 'm', stressed: 'го́род' });
    expect(items.get('город')!.forms![6]).toBe('города́');
    const verbs = [...items.values()].filter((i) => i.senses[0]!.partsOfSpeech[0] === 'verb');
    expect(verbs.filter((v) => !v.aspect || !v.forms).map((v) => v.written)).toEqual([]);
  });

  it('gives each listed word a first meaning short enough for an option', () => {
    const first = [...items.values()].map((i) => i.senses[0]!.meanings[0]!);
    expect(first.filter((m) => m.length > 35)).toEqual([]);
    expect(
      first.filter((m) => /(alternative|synonym|form|spelling|passive) of|[:;]|^-$/.test(m)),
    ).toEqual([]);
  });

  it('puts the everyday meaning first', () => {
    expect(
      ['мир', 'мочь', 'дорогой', 'есть', 'красный', 'замок', 'родители', 'день рождения'].map(
        (w) => items.get(w)?.senses[0]!.meanings[0],
      ),
    ).toEqual(['world', 'can', 'expensive', 'to eat', 'red', 'castle', 'parents', 'birthday']);
  });
});
