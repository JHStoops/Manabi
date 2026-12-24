import { COUNTRIES, REGIONS } from './countries';
import spanish from './index';
import { LISTED, write } from './sayingList';
import { SAYINGS, spanishSayings } from './sayings';
import { spanish as onServer } from './server';

// FR-267, FR-268 (#607): common Spanish sayings and their countries. apps/api tests what every
// language's list must hold.

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const byText = new Map(SAYINGS.map((s) => [s.text, s]));
const sessions = (options: string[]) =>
  Array.from({ length: 60 }, () =>
    spanishSayings.generate(10, {
      levels: LEVELS,
      options: options.map((id) => ({ id, learned: true })),
      items: [],
    }),
  );
const taught = (options: string[]) =>
  sessions(options).flatMap(({ cards }) => cards.map((card) => byText.get(card.term)!));

it('reads the notation', () => {
  const tile = (surface: string) => ({ surface, base: surface, reading: surface });
  expect(write('Quien calla, otorga')).toEqual({
    text: 'Quien calla, otorga',
    tiles: ['Quien', 'calla', 'otorga'].map(tile),
  });
});

it.each(LISTED.map((s) => [s.text, s] as const))('%s says where it is used', (_, s) => {
  if (s.where !== 'wide' && s.where !== 'unsure') {
    for (const code of s.where.split(' '))
      expect({ ...COUNTRIES, ...REGIONS }).toHaveProperty(code);
  }
  expect(s.source).toMatch(/^Wiktionary: \S/);
  expect(byText.get(s.text)!.groupText).toMatch(/^[A-Z]/);
});

it('offers what is used widely, each country with sayings, and those we are not sure of', () => {
  const options = spanishSayings.options!;
  expect(options[0]).toMatchObject({ id: 'wide', label: 'Used widely', ticked: true });
  expect(options.at(-1)).toMatchObject({ id: 'unsure', ticked: false });
  const countries = options.slice(1, -1);
  expect(countries.map((o) => o.label)).toEqual(countries.map((o) => o.label).sort());
  for (const { id, ticked } of countries) {
    expect(COUNTRIES).toHaveProperty(id);
    expect(ticked).toBe(false);
    expect(SAYINGS.some((s) => s.groups!.includes(id))).toBe(true);
  }
});

// "A session never shows a saying from a country that wasn't chosen", nor as a wrong option.
it.each([[['MX']], [['ES']], [['CL', 'AR']], [['wide']], [['unsure']]])(
  'with %j only those sayings are taught, and only widely used ones stand beside them',
  (picked) => {
    for (const s of taught(picked)) expect(picked.some((id) => s.groups!.includes(id))).toBe(true);
    const mayStand = [...picked, 'wide'];
    for (const { exercises } of sessions(picked)) {
      expect(exercises.length).toBeGreaterThan(0);
      for (const { payload } of exercises.filter((e) => e.type === 'choice')) {
        for (const { text } of (payload as { options: { text: string }[] }).options) {
          const said = SAYINGS.filter(
            (s) => s.text === text || s.meaning === text || s.text.slice(s.endingAt) === text,
          );
          expect(said.some((s) => s.groups!.some((g) => mayStand.includes(g)))).toBe(true);
        }
      }
    }
  },
);

it('counts a saying of all Latin America for each of its countries, and not for Spain', () => {
  const plata = byText.get('Por plata baila el mono')!;
  expect(plata.groupText).toBe('Latin America');
  expect(plata.groups).toHaveLength(19);
  expect(plata.groups).toContain('MX');
  expect(plata.groups).not.toContain('ES');
});

it('names what is said elsewhere, and warns where a word is rude', () => {
  expect(byText.get('irse de pinta')!.note).toBe('Others say: hacer la cimarra (South America).');
  expect(byText.get('dar atole con el dedo')!.note).toContain('dar gato por liebre (used widely)');
  expect(byText.get('Antes se coge al mentiroso que al cojo')!.note).toContain('vulgar');
});

it('is on the server only, so the list does not weigh on the first load', () => {
  expect(onServer.practiceModes).toContain(spanishSayings);
  expect(spanish.practiceModes).not.toContain(spanishSayings);
});
