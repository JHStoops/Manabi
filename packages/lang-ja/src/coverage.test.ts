import { tileForms, wantedForms } from './coverage';

const tile = (base: string) => ({ surface: base, base, reading: '' });
const senses = [{ partsOfSpeech: ['n'], meanings: ['meal'] }];

describe('wantedForms (FR-235, #147)', () => {
  it('adds the spellings of a valid word item to the written form and reading', () => {
    const word = { written: '御飯', reading: 'ごはん' };
    expect(wantedForms(word, { ...word, spellings: ['ご飯'], senses })).toEqual([
      '御飯',
      'ごはん',
      'ご飯',
    ]);
  });

  it('has only the written form and reading without an item or with invalid data', () => {
    expect(wantedForms({ written: 'ほか', reading: 'ほか' })).toEqual(['ほか']);
    expect(wantedForms({ written: '水', reading: 'みず' }, { spellings: 'x' })).toEqual([
      '水',
      'みず',
    ]);
  });
});

describe('tileForms (FR-235, #147)', () => {
  it.each([
    ['話せる', '話す'],
    ['泳げる', '泳ぐ'],
    ['行ける', '行く'],
    ['待てる', '待つ'],
    ['読める', '読む'],
    ['帰れる', '帰る'],
    ['買える', '買う'],
  ])('tries the potential %s as its dictionary verb %s after its own base form', (base, verb) => {
    expect(tileForms(tile(base))).toEqual([base, verb]);
  });

  it.each(['起きる', '寝る', '見る', 'ご飯', 'する', '切れる', '開ける'])(
    'looks %s up by its base form only',
    (base) => {
      expect(tileForms(tile(base))).toEqual([base]);
    },
  );
});
