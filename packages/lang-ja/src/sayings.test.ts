import { describeSayings } from '@manabi/core/src/testSayings';
import japanese from './index';
import { japaneseSayings } from './sayings';
import { SAYINGS, write, writeExample } from './sayingList';
import { japanese as onServer } from './server';

// FR-267 (#605): common Japanese sayings.

const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
describeSayings(SAYINGS, japaneseSayings, LEVELS, [
  { levels: [], options: [], items: [] },
  { levels: LEVELS, options: [], items: [] },
]);

const HAN = /[\p{Script=Han}〆]/u;

it('reads the notation', () => {
  expect(write('木[き]から 落[お]ちる')).toEqual({
    text: '木から落ちる',
    tiles: [
      { surface: '木から', base: '木から', reading: 'きから' },
      { surface: '落ちる', base: '落ちる', reading: 'おちる' },
    ],
  });
  const { text, tiles } = writeExample('先生[せんせい]が来[き]た。');
  expect(text).toBe('先生が来た。');
  expect(tiles.map((t) => t.reading).join('')).toBe('せんせいがきた。');
});

it.each(SAYINGS.map((s) => [s.text, s] as const))('%s has furigana on every kanji', (_, s) => {
  for (const { tiles } of [s, s.example]) {
    expect(tiles.map((t) => t.reading).join('')).not.toMatch(HAN);
    const annotated = japanese.annotate(tiles, [], 'always');
    expect(annotated).toHaveLength(tiles.filter((t) => HAN.test(t.surface)).length);
  }
  expect(s.source).toMatch(/^JMdict \d{7}$/);
});

it('is on the server only, so the list does not weigh on the first load', () => {
  expect(onServer.practiceModes).toContain(japaneseSayings);
  expect(japanese.practiceModes).not.toContain(japaneseSayings);
});
