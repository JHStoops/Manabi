import type { AnswerCheckPayload, AnswerText, CheckResult, Exercise } from '@manabi/core';
import { gradeResponse, TYPED_ANSWER_TYPE } from '@manabi/core';
import { checkAnswer, normalizeAnswer } from './answer';
import { convertInput } from './convertInput';
import { japanese } from './index';
import { romajiToHiragana } from './romaji';

// NFR-51: table-driven tests for the answer checking rules (Product Spec section 4, FR-143).

const t = (surface: string, reading = surface) => ({ surface, base: surface, reading });
const ja = (text: string, ...tiles: ReturnType<typeof t>[]): AnswerText => ({ text, tiles });
const en = (text: string): AnswerText => ({ text, tiles: [] });
const exercise = (accept: AnswerText[], testsKanji?: boolean): Exercise => ({
  type: 'typed_answer',
  payload: testsKanji === undefined ? { accept } : { accept, testsKanji },
});

const CORRECT: CheckResult = { result: 'correct' };
const WRONG: CheckResult = { result: 'wrong' };
const SPELLING: CheckResult = { result: 'near-miss', hint: 'Watch your spelling' };

const water = exercise([en('water')]);
const eat = exercise([en('to eat')]);
const apple = exercise([en('an apple'), en('apples')]);
const dont = exercise([en("I don't know")]);
const iceCream = exercise([en('ice cream')]);
const cat = exercise([en('cat')]);
const mizu = exercise([ja('水', t('水', 'みず'))]);
const mizuKanji = exercise([ja('水', t('水', 'みず'))], true);
const taberu = exercise([ja('食べる', t('食べる', 'たべる'))]);
const terebi = exercise([ja('テレビ', t('テレビ', 'てれび'))]);
const sentenceAccept = [
  ja('私は学生です。', t('私', 'わたし'), t('は'), t('学生', 'がくせい'), t('です')),
];
const sentence = exercise(sentenceAccept);
const hanaWo = exercise([ja('花を見る', t('花', 'はな'), t('を'), t('見る', 'みる'))]);
const gakkouHe = exercise([ja('学校へ行く', t('学校', 'がっこう'), t('へ'), t('行く', 'いく'))]);
const hana = exercise([ja('はな', t('はな'))]);
const konnichiwa = exercise([ja('こんにちは', t('こんにちは'))]);
const party = exercise([ja('パーティー', t('パーティー', 'ぱーてぃー'))]);
const kitte = exercise([ja('切手', t('切手', 'きって'))]);
const mixedAccept = [ja('日本', t('日本', 'にほん')), ja('にっぽん'), en('Japan')];
const mixed = exercise(mixedAccept);
const noTiles = exercise([ja('東京')]);

describe('checkAnswer', () => {
  it.each<[string, string, Exercise, CheckResult]>([
    // English: exact and normalized matches
    ['exact English', 'water', water, CORRECT],
    ['upper case', 'WATER', water, CORRECT],
    ['title case', 'Water', water, CORRECT],
    ['trailing punctuation', 'water!', water, CORRECT],
    ['surrounding spaces', '  water  ', water, CORRECT],
    ['full-width Latin', 'ｗａｔｅｒ', water, CORRECT],
    ['leading "the"', 'the water', water, CORRECT],
    ['leading "a"', 'a water', water, CORRECT],
    ['leading "to" dropped', 'eat', eat, CORRECT],
    ['leading "to" kept', 'to eat', eat, CORRECT],
    ['"to the" stacked', 'to the eat', eat, CORRECT],
    ['article dropped from the answer', 'apple', apple, CORRECT],
    ['different article', 'the apple', apple, CORRECT],
    ['second accept entry', 'apples', apple, CORRECT],
    ['apostrophe kept', "i don't know", dont, CORRECT],
    ['apostrophe dropped', 'I dont know', dont, CORRECT],
    ['curly apostrophe', 'I don’t know.', dont, CORRECT],
    ['extra inner spaces', "I  don't   know", dont, CORRECT],
    ['hyphen for a space', 'ice-cream', iceCream, CORRECT],
    // English: one-letter typos are near-misses
    ['substituted letter', 'watar', water, SPELLING],
    ['missing letter', 'wter', water, SPELLING],
    ['extra letter', 'waterr', water, SPELLING],
    ['swapped letters', 'wtaer', water, SPELLING],
    ['typo after normalizing', 'The Watr.', water, SPELLING],
    ['typo in a later accept entry', 'aples', apple, SPELLING],
    ['short-word swap after "to"', 'to eta', eat, WRONG],
    // English: wrong
    ['two typos', 'wtr', water, WRONG],
    ['two swaps', 'awtre', water, WRONG],
    ['another word', 'fire', water, WRONG],
    ['short word typo is another word', 'car', cat, WRONG],
    ['empty', '', water, WRONG],
    ['only punctuation', '?!', water, WRONG],
    ['only an article', 'the', water, WRONG],
    ['Japanese for an English answer', 'みず', water, WRONG],
    // Japanese: written form and kana spelling
    ['kanji as written', '水', mizu, CORRECT],
    ['kana spelling of a kanji word', 'みず', mizu, CORRECT],
    ['katakana spelling of a hiragana reading', 'ミズ', mizu, WRONG],
    ['okurigana word as written', '食べる', taberu, CORRECT],
    ['okurigana word in kana', 'たべる', taberu, CORRECT],
    ['wrong okurigana', '食る', taberu, WRONG],
    ['sentence as written', '私は学生です。', sentence, CORRECT],
    ['sentence without the full stop', '私は学生です', sentence, CORRECT],
    ['sentence in kana', 'わたしはがくせいです', sentence, CORRECT],
    ['sentence with spaces', 'わたし は がくせい です', sentence, CORRECT],
    ['sentence with a full-width space', '私は　学生です', sentence, CORRECT],
    ['sentence part kana, part kanji', 'わたしは学生です', sentence, CORRECT],
    ['sentence with a word left out', '私は学生', sentence, WRONG],
    ['kanji test: sentence part kana', 'わたしは学生です', exercise(sentenceAccept, true), WRONG],
    ['Japanese typo is not forgiven', 'みづ', mizu, WRONG],
    // Japanese: kanji-testing exercises
    ['kanji test: kanji', '水', mizuKanji, CORRECT],
    ['kanji test: kana refused', 'みず', mizuKanji, WRONG],
    ['kanji test: romaji refused', 'mizu', mizuKanji, WRONG],
    ['kanji test: explicit kana entry', 'にっぽん', exercise(mixedAccept, true), CORRECT],
    // Japanese: hiragana and katakana as written
    ['katakana as written', 'テレビ', terebi, CORRECT],
    ['katakana word in hiragana', 'てれび', terebi, WRONG],
    ['half-width katakana', 'ﾃﾚﾋﾞ', terebi, CORRECT],
    ['long vowel mark', 'パーティー', party, CORRECT],
    ['half-width long vowel mark', 'ﾊﾟｰﾃｨｰ', party, CORRECT],
    ['hiragana word in katakana', 'コンニチハ', konnichiwa, WRONG],
    // Japanese: romaji converted to kana
    ['romaji for a kanji word', 'mizu', mizu, CORRECT],
    ['upper-case romaji', 'MIZU', mizu, CORRECT],
    ['full-width romaji', 'ｍｉｚｕ', mizu, CORRECT],
    ['romaji for an okurigana word', 'taberu', taberu, CORRECT],
    ['romaji for a katakana word', 'terebi', terebi, CORRECT],
    ['romaji with a hyphen long vowel', 'pa-thi-', party, CORRECT],
    ['romaji with doubled consonant', 'kitte', kitte, CORRECT],
    ['romaji nn before a vowel', 'konnichiha', konnichiwa, CORRECT],
    ['romaji nnn (IME habit)', 'konnnichiha', konnichiwa, CORRECT],
    ['romaji wa in one word, not a particle', 'konnichiwa', konnichiwa, WRONG],
    ['romaji particle は as wa', 'watashi wa gakusei desu', sentence, CORRECT],
    ['romaji particle を as o', 'hana o miru', hanaWo, CORRECT],
    ['romaji particle を as wo', 'hana wo miru', hanaWo, CORRECT],
    ['romaji particle へ as e', 'gakkou e iku', gakkouHe, CORRECT],
    ['romaji particle へ as he', 'gakkou he iku', gakkouHe, CORRECT],
    ['kana わ for the particle は', 'わたしわがくせいです', sentence, CORRECT],
    ['kana お for the particle を', '花お見る', hanaWo, CORRECT],
    ['kana え for the particle へ', 'がっこうえいく', gakkouHe, CORRECT],
    ['kana は for the particle は', 'わたしはがくせいです', sentence, CORRECT],
    ['katakana ワ for the particle は', 'わたしワがくせいです', sentence, WRONG],
    ['kana わ for は inside a word', 'わな', hana, WRONG],
    ['kana わ for は at the end of a word', 'こんにちわ', konnichiwa, WRONG],
    ['kanji test: kana particle', '私わ学生です', exercise(sentenceAccept, true), WRONG],
    ['romaji wa for は inside a word', 'wana', hana, WRONG],
    [
      'kanji test: romaji particle',
      'watashi wa gakusei desu',
      exercise(sentenceAccept, true),
      WRONG,
    ],
    ['romaji sentence with spaces', 'watashi ha gakusei desu', sentence, CORRECT],
    ['romaji with a trailing full stop', 'mizu.', mizu, CORRECT],
    ['mixed kana and romaji', 'たべru', taberu, CORRECT],
    ['wrong romaji', 'mozu', mizu, WRONG],
    // Japanese: edge cases
    ['empty', '', mizu, WRONG],
    ['only spaces', '   ', mizu, WRONG],
    ['only Japanese punctuation', '。、', mizu, WRONG],
    ['entry with no tiles as written', '東京', noTiles, CORRECT],
    ['entry with no tiles has no kana form', 'とうきょう', noTiles, WRONG],
    ['empty answer and an entry with no tiles', '', noTiles, WRONG],
    // Mixed accept lists
    ['mixed: kanji', '日本', mixed, CORRECT],
    ['mixed: kana spelling', 'にほん', mixed, CORRECT],
    ['mixed: extra kana entry', 'にっぽん', mixed, CORRECT],
    ['mixed: romaji', 'nippon', mixed, CORRECT],
    ['mixed: English', 'japan', mixed, CORRECT],
    ['mixed: English typo', 'Japn', mixed, SPELLING],
  ])('%s: %j', (_name, given, ex, expected) => {
    const { accept, testsKanji } = ex.payload as AnswerCheckPayload;
    expect(checkAnswer(given, accept, testsKanji ?? false)).toEqual(expected);
  });
});

describe('EX-04 typed answer graded through the plugin (FR-042, FR-143)', () => {
  const typed = (accept: AnswerText[], extra: object = {}): Exercise => ({
    type: TYPED_ANSWER_TYPE,
    payload: { prompt: 'p', answerLanguage: 'base', accept, ...extra },
  });
  const grade = (ex: Exercise, ...attempts: string[]) => gradeResponse(ex, { attempts }, japanese);

  it('accepts any entry of the accept list, normalized', () => {
    const ex = typed([en('to eat'), en('to dine')]);
    expect(grade(ex, ' Dine! ')).toEqual(CORRECT);
    expect(grade(ex, 'EAT')).toEqual(CORRECT);
    expect(grade(typed([ja('水', t('水', 'みず'))]), 'ＭＩＺＵ')).toEqual(CORRECT);
  });

  it('gives a near-miss with the spelling hint for a one-letter English typo', () => {
    expect(grade(typed([en('water')]), 'watre')).toEqual(SPELLING);
  });

  it('shows the first accept entry when wrong, and honours testsKanji', () => {
    const kanji = typed([ja('水', t('水', 'みず'))], { testsKanji: true });
    expect(grade(kanji, 'みず')).toEqual({ result: 'wrong', feedback: '水' });
    expect(grade(kanji, 'fire', '水')).toEqual(CORRECT);
  });

  it('rejects a payload without an accept list or answer language', () => {
    expect(() => grade(typed([]), 'water')).toThrow();
    expect(() =>
      grade({ type: TYPED_ANSWER_TYPE, payload: { prompt: 'p', accept: [en('water')] } }, 'x'),
    ).toThrow();
  });
});

describe('normalizeAnswer', () => {
  it.each<[string, string, Exercise | undefined, string]>([
    ['English from the accept list', 'To the Water!', water, 'water'],
    ['Japanese from the accept list', 'ｍｉｚｕ。', mizu, 'みず'],
    ['katakana kept as written', 'テレビ', terebi, 'テレビ'],
    ['English guessed from the text', '  An  Apple. ', undefined, 'apple'],
    ['Japanese guessed from the text', '私は　学生です。', undefined, '私は学生です'],
    ['half-width katakana widened', 'ﾃﾚﾋﾞ', undefined, 'テレビ'],
  ])('%s', (_name, text, ex, expected) => {
    expect(normalizeAnswer(text, ex ? { exercise: ex } : {})).toBe(expected);
  });
});

describe('romajiToHiragana', () => {
  it.each<[string, string]>([
    ['aiueo', 'あいうえお'],
    ['shi chi tsu fu ji', 'し ち つ ふ じ'],
    ['si ti tu hu zi', 'し ち つ ふ じ'],
    ['kya shu cho nyo ryu', 'きゃ しゅ ちょ にょ りゅ'],
    ['ja jo zya', 'じゃ じょ じゃ'],
    ['wo', 'を'],
    ['kanji', 'かんじ'],
    ["hon'ya", 'ほんや'],
    ['honya', 'ほにゃ'],
    ['honn', 'ほん'],
    ['n', 'ん'],
    ['kitte', 'きって'],
    ['matcha', 'まっちゃ'],
    ['xtsu ltu xa la xyo', 'っ っ ぁ ぁ ょ'],
    ['fa vi dhi thi', 'ふぁ ゔぃ でぃ てぃ'],
    ['ra-men', 'らーめん'],
    ['tempura shimbun sambon', 'てんぷら しんぶん さんぼん'],
    ['q', 'q'],
  ])('%s', (romaji, kana) => {
    expect(romajiToHiragana(romaji)).toBe(kana);
  });
});

describe('checkAnswer after convertInput (FR-142, #347, #348)', () => {
  const pan = [ja('パン', t('パン', 'ぱん'))];
  const ramen = [ja('ラーメン', t('ラーメン', 'らーめん'))];
  const kon = [ja('コン', t('コン', 'こん'))];
  const tShirt = [ja('Tシャツ', t('Tシャツ', 'Tしゃつ'))];
  const juu = [ja('じゅう', t('じゅう'))];
  const grade = (typed: string, accept: AnswerText[], testsKanji = false) =>
    checkAnswer(convertInput(typed, 'romaji'), accept, testsKanji);

  it.each([
    ['PAN', pan],
    ['pan', pan],
    ['Pann', pan],
    ['RA-MEN', ramen],
    ['Kon', kon],
    ['jyuu', juu],
  ])('%s is correct', (typed, accept) => {
    expect(grade(typed, accept)).toEqual(CORRECT);
  });

  it('accepts raw mixed kana and romaji, and full-width or ASCII T in Tシャツ', () => {
    expect(checkAnswer('パN', pan, false)).toEqual(CORRECT);
    expect(checkAnswer('Tシャツ', tShirt, false)).toEqual(CORRECT);
    expect(checkAnswer('Ｔシャツ', tShirt, false)).toEqual(CORRECT);
  });

  it('still grades a different word wrong', () => {
    expect(grade('PEN', pan)).toEqual(WRONG);
    expect(grade('RA-MEN', pan)).toEqual(WRONG);
  });
});

describe('romaji long vowels (FR-142, #372)', () => {
  const word = (text: string, reading = text) => exercise([ja(text, t(text, reading))]);
  const keeki = word('ケーキ');
  const check = (given: string, ex: Exercise) =>
    checkAnswer(given, (ex.payload as { accept: AnswerText[] }).accept, false);

  it.each([
    ['Keeki', 'ケーキ'],
    ['Ke-ki', 'ケーキ'],
    ['koohii', 'コーヒー'],
    ['Sakkaa', 'サッカー'],
    ['jaa', 'ジャー'],
    ['shoo', 'ショー'],
    ['choo', 'ちょー'],
    ['keeki', 'けーき'],
  ])('%s is correct against %s', (given, text) => {
    expect(check(given, word(text))).toEqual(CORRECT);
  });

  it('accepts a long vowel spelling inside a sentence tile', () => {
    const ex = exercise([ja('ケーキを食べる', t('ケーキ'), t('を'), t('食べる', 'たべる'))]);
    expect(check('keekiotaberu', ex)).toEqual(CORRECT);
    expect(check('keekiwotaberu', ex)).toEqual(CORRECT);
    expect(check('kekiotaberu', ex)).toEqual(WRONG);
  });

  it('keeps the vowel exact: keki is not ケーキ', () => {
    expect(check('keki', keeki)).toEqual(WRONG);
  });

  it.each([
    ['ケエキ', 'ケーキ'],
    ['けえき', 'けーき'],
    ['ジャア', 'ジャー'],
    ['ヴァア', 'ヴァー'],
  ])('kana %s is correct against %s (same script)', (given, text) => {
    expect(check(given, word(text))).toEqual(CORRECT);
  });

  it('does not fold scripts for kana-typed answers', () => {
    expect(check('けえき', keeki)).toEqual(WRONG);
    expect(check('ケエキ', word('けーき'))).toEqual(WRONG);
  });

  it('accepts a katakana long vowel tile in a kana sentence', () => {
    const ex = exercise([ja('ケーキを食べる', t('ケーキ'), t('を'), t('食べる', 'たべる'))]);
    expect(check('ケエキをたべる', ex)).toEqual(CORRECT);
    expect(check('けえきをたべる', ex)).toEqual(WRONG);
  });

  it('grades text built by live typing through convertInput', () => {
    const type = (keys: string) =>
      [...keys].reduce((typed, key) => convertInput(typed + key, 'ja'), '');
    expect(check(type('KEEKI'), keeki)).toEqual(CORRECT);
    expect(check(type('keeki'), word('けーき'))).toEqual(CORRECT);
  });

  it('leaves ー after ん alone', () => {
    const nn = word('ンー');
    expect(check('n-', nn)).toEqual(CORRECT);
    expect(check('nn', nn)).toEqual(WRONG);
  });
});

describe('long vowel direction (FR-143, #423)', () => {
  const word = (text: string, reading = text) => exercise([ja(text, t(text, reading))]);
  const okaasan = word('おかあさん');
  const cake = word('ケーキ');
  const check = (given: string, ex: Exercise) =>
    checkAnswer(given, (ex.payload as { accept: AnswerText[] }).accept, false);

  // A vowel written out may stand for ー, never the other way: おかーさん does not spell おかあさん.
  it.each([
    ['oka-san', okaasan],
    ['おかーさん', okaasan],
  ])('%s is wrong for おかあさん: ー stands only for a ー in the answer', (given, ex) => {
    expect(check(given, ex)).toEqual(WRONG);
  });

  it('still accepts the vowel written out for ー', () => {
    expect(check('okaasan', okaasan)).toEqual(CORRECT);
    expect(check('keeki', cake)).toEqual(CORRECT);
    expect(check('ケエキ', cake)).toEqual(CORRECT);
    expect(check('ke-ki', cake)).toEqual(CORRECT);
  });

  it('keeps ー where the accepted answer has one', () => {
    expect(check('おかーさん', word('おかーさん'))).toEqual(CORRECT);
    expect(check('ケーキ', cake)).toEqual(CORRECT);
  });

  // The vowel of one tile cannot be written as the ー of the tile after it (を + おくる).
  it.each([['o-kuru'], ['okuru'], ['をくる']])(
    '%s is wrong for をおくる: a ー does not cross a tile boundary',
    (given) => {
      const send = exercise([ja('をおくる', t('を'), t('おくる'))]);
      expect(check(given, send)).toEqual(WRONG);
    },
  );

  it('keeps a ー inside its own tile', () => {
    const sentence = exercise([ja('ケーキを食べる', t('ケーキ'), t('を'), t('食べる', 'たべる'))]);
    expect(check('ke-kiotaberu', sentence)).toEqual(CORRECT);
    expect(check('keekiotaberu', sentence)).toEqual(CORRECT);
  });
});

describe('checkAnswer on numbers (#394)', () => {
  const accept = [{ text: '3,600', tiles: [] }];

  it.each(['3600', '3,600', '３６００', ' 3 600 '])('accepts %s for 3,600', (given) => {
    expect(checkAnswer(given, accept, false)).toEqual({ result: 'correct' });
  });

  it.each(['3601', '360', '36000'])('does not take %s for a typo of it', (given) => {
    expect(checkAnswer(given, accept, false)).toEqual({ result: 'wrong' });
  });
});
