import russian from './index';
import { russianSayings } from './sayings';
import { SAYINGS, write } from './sayingList';
import { russian as onServer } from './server';
import { ACUTE } from './stress';

// FR-267 (#606): common Russian sayings. apps/api tests what every language's list must hold.

it('reads the notation', () => {
  expect(write('С волка́ми жить — по-во́лчьи выть!')).toEqual({
    text: 'С волками жить — по-волчьи выть!',
    tiles: [
      ['С', 'С'],
      ['волками', 'волка́ми'],
      ['жить', 'жить'],
      ['по-волчьи', 'по-во́лчьи'],
      ['выть', 'выть'],
    ].map(([surface, reading]) => ({ surface, base: surface, reading })),
  });
});

it.each(SAYINGS.map((s) => [s.text, s] as const))('%s has its stress marks', (_, s) => {
  for (const { text, tiles } of [s, s.example]) {
    expect(text).not.toContain(ACUTE);
    for (const [i, { reading }] of tiles.entries()) {
      const marks = reading.split(ACUTE).length - 1;
      const vowels = reading.match(/[аеёиоуыэюя]/gi)?.length ?? 0;
      // A small word can take the stress of the next one: на́ уши, за́ нос, не́ было.
      const lost = i > 0 && /^(на|за|не)́$/i.test(tiles[i - 1]!.reading);
      if (lost) expect(marks).toBe(0);
      else if (vowels > 1 && !/ё/i.test(reading)) expect(marks).toBe(1);
      else expect(marks).toBeLessThanOrEqual(1);
    }
    expect(russian.annotate(tiles, [], 'always').map((a) => a.value)).toEqual(
      tiles.flatMap((t) => (t.reading.includes(ACUTE) ? [ACUTE] : [])),
    );
  }
  expect(s.source).toMatch(/^(Wiktionary: .*[а-яё].*|Tatoeba \d+)$/);
});

it('says the words with their stress on a card, which needs no reading of its own', () => {
  for (const { spoken, reading, termTiles } of russianSayings.generate(10).cards) {
    expect(spoken).toBe(termTiles!.map((tile) => tile.reading).join(' '));
    expect(reading).toBeNull();
  }
});

it('is on the server only, so the list does not weigh on the first load', () => {
  expect(onServer.practiceModes).toContain(russianSayings);
  expect(russian.practiceModes).not.toContain(russianSayings);
});
