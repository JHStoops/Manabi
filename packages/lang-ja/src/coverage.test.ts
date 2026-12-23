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

  it('takes 度 after a verb as たび, not as degree (#102)', () => {
    const tile = { surface: '度', base: '度', counted: true };
    expect(tileForms({ ...tile, reading: 'たび' })).toEqual(['たび']);
    expect(tileForms({ ...tile, reading: 'ど' })).toContain('度');
  });

  it('leaves out the reading of a word whose kana is another word (#101)', () => {
    expect(wantedForms({ written: '玉', reading: 'たま' })).toEqual(['玉']);
    expect(wantedForms({ written: '救う', reading: 'すくう' })).toEqual(['救う']);
    expect(wantedForms({ written: '最も', reading: 'もっとも' })).toEqual(['最も']);
    expect(wantedForms({ written: '憎い', reading: 'にくい' })).toEqual(['憎い']);
    expect(wantedForms({ written: '欄', reading: 'らん' })).toEqual(['欄']);
    expect(wantedForms({ written: '照らす', reading: 'てらす' })).toEqual(['照らす']);
    expect(wantedForms({ written: '頼り', reading: 'たより' })).toEqual(['頼り']);
    expect(wantedForms({ written: '余る', reading: 'あまる' })).toEqual(['余る']);
    expect(wantedForms({ written: '甥', reading: 'おい' })).toEqual(['甥']);
    expect(wantedForms({ written: '腸', reading: 'ちょう' })).toEqual(['腸']);
    expect(wantedForms({ written: '像', reading: 'ぞう' })).toEqual(['像']);
    expect(wantedForms({ written: '私用', reading: 'しよう' })).toEqual(['私用']);
    expect(wantedForms({ written: '闇', reading: 'やみ' })).toEqual(['闇']);
    expect(wantedForms({ written: '経る', reading: 'へる' })).toEqual(['経る']);
    expect(wantedForms({ written: '鯉', reading: 'こい' })).toEqual(['鯉']);
    const hayaru = { written: 'はやる', reading: 'はやる' };
    const data = { ...hayaru, spellings: ['流行る'], senses: [{ meanings: ['to be popular'] }] };
    expect(wantedForms(hayaru, data)).toEqual(['流行る']);
    expect(wantedForms({ written: '瓶', reading: 'びん' })).toEqual(['瓶', 'びん']);
  });
});

describe('tileForms (FR-235, #147, #446)', () => {
  it.each([
    ['話せる', '話す'],
    ['泳げる', '泳ぐ'],
    ['行ける', '行く'],
    ['待てる', '待つ'],
    ['読める', '読む'],
    ['帰れる', '帰る'],
    ['買える', '買う'],
    ['電話する', '電話'],
    ['私たち', '私'],
    ['子供達', '子供'],
    ['お昼', '昼'],
    ['お会う', '会う'],
    ['ご結婚', '結婚'],
    ['本当に', '本当'],
    ['すぐ', 'すぐに'],
  ])('tries %s as the listed word %s after its own base form', (base, word) => {
    const forms = tileForms(tile(base));
    expect(forms[0]).toBe(base);
    expect(forms).toContain(word);
  });

  it.each(['起きる', '寝る', '見る', 'する', '切れる', '開ける', '高い'])(
    'looks %s up by its base form only',
    (base) => {
      expect(tileForms(tile(base))).toEqual([base]);
    },
  );

  it('does not take お off a word that is no polite form', () => {
    expect(tileForms(tile('お前'))).not.toContain('前');
    expect(tileForms(tile('おかし'))).not.toContain('かし');
    expect(tileForms({ surface: 'カエル', base: 'カエル', reading: 'かえる' })).toEqual(['カエル']);
  });

  // #100: words the rules would take for an N3 word.
  it.each([
    ['ジム', 'じむ'],
    ['ダン', 'だん'],
    ['シャベル', 'しゃべる'],
    ['キジ', 'きじ'],
    ['たん', 'たん'],
    ['しまいに', 'しまいに'],
    ['お袋', 'おふくろ'],
    ['あきれる', 'あきれる'],
  ])('takes %s as no other word', (base, reading) => {
    expect(tileForms({ surface: base, base, reading })).toEqual([base]);
  });

  it('does not take 主な as the adverb 主に (#102)', () => {
    expect(tileForms(tile('主'))).toEqual(['主']);
    expect(tileForms(tile('主に'))).toContain('主に');
    // #495: 真 "truth" is not the adverb 誠に.
    expect(tileForms(tile('真'))).toEqual(['真']);
  });

  it('takes ください as the listed word, but not another form of 下さる', () => {
    const request = { surface: '下さい', base: '下さる', reading: 'ください' };
    // First, so that listing くださる at a later level does not take the sentence (#100).
    expect(tileForms(request)[0]).toBe('ください');
    const gave = { surface: '下さった', base: '下さる', reading: 'くださった' };
    expect(tileForms(gave)).not.toContain('ください');
  });

  it('takes a katakana spelling as the word listed in hiragana', () => {
    expect(tileForms({ surface: 'タバコ', base: 'タバコ', reading: 'たばこ' })).toContain('たばこ');
  });
});
