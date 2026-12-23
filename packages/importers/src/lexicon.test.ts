import type { AnalyzerToken } from '@manabi/core';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { loadLexicon, wiktionaryDir } from './lexicon';
import { loadAnalyzer } from './segmentation';

/** `surface:first tags>base`, with the other readings after `|`. */
const show = (tokens: AnalyzerToken[]) =>
  tokens.map(
    ({ surface, pos, baseForm, others = [] }) =>
      `${surface}:` +
      [{ pos, baseForm }, ...others].map((r) => `${r.pos.join(' ')}>${r.baseForm}`).join('|'),
  );

describe('loadLexicon', () => {
  let dir: string;
  let analyze: (text: string) => AnalyzerToken[];
  const lines = [
    'Rosa\tRosa\tnoun proper f s',
    'a\ta\tpreposition',
    'a través de\ta través de\tpreposition',
    'de\tde\tpreposition',
    'el\tel\tdeterminer m s',
    'rosa\trosa\tnoun f s',
    'rosa\trosa\tadjective',
    'través\ttravés\tnoun m s',
    'Ávila\tÁvila\tnoun proper f s',
    'él\tél\tpronoun m s',
  ];

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'lexicon-'));
    await writeFile(path.join(dir, 'forms.tsv.gz'), gzipSync(lines.join('\n') + '\n'));
    analyze = await loadLexicon(dir);
  });
  afterAll(() => rm(dir, { recursive: true }));

  it('finds every word of the file, first and last included', () => {
    for (const line of lines) {
      const [surface, base] = line.split('\t');
      const [found] = analyze(`x ${surface}`).slice(1);
      expect(found).toMatchObject({ surface, baseForm: base });
    }
  });

  it('keeps the case and the punctuation of the text, and leaves out the spaces', () => {
    expect(show(analyze('¡El  él... 1.234,5 x!'))).toEqual([
      '¡:punctuation>null',
      'El:determiner m s>el',
      'él:pronoun m s>él',
      '...:punctuation>null',
      '1.234,5:number>null',
      'x:>null',
      '!:punctuation>null',
    ]);
  });

  it('keeps inner apostrophes and hyphens, but not digits that end a word apart', () => {
    expect(analyze("d'x e-mail 3D 10-20 -a-").map((t) => t.surface)).toEqual([
      "d'x",
      'e-mail',
      '3D',
      '10',
      '-',
      '20',
      '-',
      'a',
      '-',
    ]);
  });

  it('puts the ordinary word first where a sentence starts and the name elsewhere', () => {
    const [first, , , second] = show(analyze('Rosa. ¿Rosa'));
    expect(first).toBe('Rosa:noun f s>rosa|adjective>rosa|noun proper f s>Rosa');
    expect(second).toBe(first);
    expect(show(analyze('a Rosa'))[1]).toBe(
      'Rosa:noun proper f s>Rosa|noun f s>rosa|adjective>rosa',
    );
    expect(show(analyze('a ÁVILA'))[1]).toBe('ÁVILA:noun proper f s>Ávila');
  });

  it('takes the longest phrase as one token, and the words when it is not whole', () => {
    expect(show(analyze('A través  de él'))).toEqual([
      'A través  de:preposition>a través de',
      'él:pronoun m s>él',
    ]);
    expect(analyze('a través, de').map((t) => t.surface)).toEqual(['a', 'través', ',', 'de']);
    expect(analyze('a través').map((t) => t.surface)).toEqual(['a', 'través']);
  });

  it('reads composed and decomposed accents alike', () => {
    expect(show(analyze('él'.normalize('NFD')))).toEqual(['él:pronoun m s>él']);
  });
});

describe('the committed Spanish lexicon', () => {
  let analyze: (text: string) => AnalyzerToken[];
  beforeAll(async () => {
    analyze = await loadAnalyzer('lexicon-es');
  });
  const first = (text: string) =>
    analyze(text).map((t) => `${t.baseForm ?? t.surface}/${t.pos.join(' ')}`);

  it('gives verb forms, attached pronouns and plurals their base words', () => {
    expect(first('Dámelo, siéntate y verlo comiéndolo')).toEqual([
      'dar/verb imperative 2s +me+lo',
      ',/punctuation',
      'sentar/verb imperative 2s +te',
      'y/conjunction',
      'ver/verb infinitive +lo',
      'comer/verb gerund +lo',
    ]);
    expect(first('querés habláis hablara luces rojas algún')).toEqual([
      'querer/verb present 2s vos',
      'hablar/verb present 2p',
      'hablar/verb subjunctive-imperfect 3s',
      'luz/noun f p',
      'rojo/adjective f p',
      'alguno/determiner m s',
    ]);
  });

  it.each([
    ['como', ['conjunction como', 'adverb como', 'verb comer']],
    ['para', ['preposition para', 'verb parar', 'verb parir']],
    ['vino', ['noun vino', 'verb venir']],
    ['fue', ['verb ser', 'verb ir']],
    ['la', ['determiner el', 'pronoun lo']],
  ])('lists the readings of %s, most likely first', (word, want) => {
    const [{ pos, baseForm, others = [] }] = analyze(word) as [AnalyzerToken];
    const got = [{ pos, baseForm }, ...others].map((r) => `${r.pos[0]} ${r.baseForm}`);
    expect([...new Set(got)].slice(0, want.length)).toEqual(want);
  });

  it('takes listed phrases whole', () => {
    expect(first('Sin embargo, a través de España')).toEqual([
      'sin embargo/adverb',
      ',/punctuation',
      'a través de/preposition',
      'España/noun proper f s',
    ]);
  });
});

it('refuses a language code that is not one', () => {
  expect(() => wiktionaryDir('../es')).toThrow('Not a language code');
});

describe('the committed Russian lexicon (#565)', () => {
  let analyze: (text: string) => AnalyzerToken[];
  beforeAll(async () => {
    analyze = await loadLexicon(wiktionaryDir('ru'));
  }, 60_000);

  it('gives each form with its stress, and ё where a text writes е', () => {
    const tokens = analyze('Она ещё читает новую книгу. Все идет хорошо.');
    expect(tokens.map((t) => t.reading ?? t.surface).join(' ')).toMatch(
      /^она́ ещё чита́ет но́вую кни́гу \. .* идёт хорошо́ \.$/i,
    );
    expect(tokens[2]).toMatchObject({
      baseForm: 'читать',
      pos: ['verb', 'present', '3s', 'imperfective'],
    });
  });

  it('gives the stress of every other reading too: за́мок, a castle, and замо́к, a lock', () => {
    const [token] = analyze('замок');
    const readings = [token!, ...token!.others!].map((r) => r.reading);
    expect(readings).toEqual(expect.arrayContaining(['за́мок', 'замо́к']));
  });

  it('takes a phrase in any of its forms as one token', () => {
    const [, phrase] = analyze('поздравляю днём рождения');
    expect(phrase).toMatchObject({ surface: 'днём рождения', baseForm: 'день рождения' });
  });
});
