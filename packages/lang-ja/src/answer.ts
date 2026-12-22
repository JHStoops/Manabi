import type { AnswerContext, AnswerText, CheckResult, Exercise, Tile } from '@manabi/core';
import { answerCheckPayloadSchema } from '@manabi/core';
import { romajiToHiragana } from './romaji';

// FR-143, Product Spec section 4 (answer checking rules). Pure: runs unchanged in browser and Node.

const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]/u;
const KANJI = /\p{Script=Han}/u;
const LATIN = /[a-z]/i;
const SPELLING_HINT = 'Watch your spelling';
// A one-letter typo in a shorter word is usually another word (cat, car), so it is not forgiven.
const MIN_TYPO_LENGTH = 4;

// Particles written は, を, へ but said わ, お, え; learners may spell them as said, in romaji or
// kana. Only a tile that is the whole particle qualifies, so はな never accepts わな.
// shortcut: a non-particle word tile spelled just は/へ (歯, 屁 in kana) also accepts わ/え;
// upgrade by checking the tile's part of speech if tiles gain one.
const PARTICLE_SOUNDS: Record<string, string> = { は: 'わ', を: 'お', へ: 'え' };

// A number (3,600) has no letters to misspell, so it is compared exactly, like Japanese (#394).
const isJapanese = (text: string) => JAPANESE.test(text) || !/\p{L}/u.test(text);

/** Hiragana for katakana; everything else unchanged. */
export const toHiragana = (text: string) =>
  text.replace(/[ァ-ヶ]/g, (k) => String.fromCodePoint(k.codePointAt(0)! - 0x60));

// FR-142: ー may be written as the vowel it lengthens (keeki, ケエキ, けえき), so both sides fold ー to
// that vowel in its own script; ケエキ and ケーキ match, but けえき does not match ケーキ.
// shortcut: おう/えい spellings (kouhii) are not accepted; upgrade with a word list if learners need them.
const VOWELS = [
  'ぁあかがさざただなはばぱまゃやらゎわ',
  'ぃいきぎしじちぢにひびぴみり',
  'ぅうくぐすずつづぬふぶぷむゅゆるゔ',
  'ぇえけげせぜてでねへべぺめれ',
  'ぉおこごそぞとどのほぼぽもょよろを',
];
const foldLongVowel = (text: string) =>
  text.replace(/([ぁ-ゖァ-ヶ])ー/g, (m, k: string) => {
    const v = VOWELS.findIndex((row) => row.includes(toHiragana(k)));
    return v < 0 ? m : k + (k < 'ァ' ? 'あいうえお' : 'アイウエオ')[v];
  });
const foldRomaji = (text: string) => foldLongVowel(toHiragana(text));

// FR-143: folding is one-way for the learner. A vowel written out may stand for ー (keeki, ケエキ),
// but a ー may only stand for a ー in the accepted text: おかーさん is wrong for おかあさん, and a ー
// cannot reach into the next tile (o-kuru for を + おくる). Folding keeps both strings the same
// length, so the unfolded strings line up position for position.
const longVowelsAgree = (given: string, accepted: string) =>
  [...given].every((c, i) => c !== 'ー' || accepted[i] === 'ー');

/**
 * Japanese: width folded (NFKC), romaji converted to hiragana, punctuation and spaces removed.
 * Kana stay as written: hiragana and katakana are not folded into each other.
 */
function normalizeJapanese(text: string): string {
  const folded = text.normalize('NFKC');
  return (LATIN.test(folded) ? romajiToHiragana(folded) : folded).replace(/[\p{P}\p{S}\s]/gu, '');
}

/** English: case, punctuation, extra spaces, and a leading "to" or article are ignored. */
function normalizeEnglish(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:(?:to|a|an|the) )+/, '');
}

/**
 * True when `given` spells the tiles in order, each word as written or, for a word with kanji, in
 * kana (its hiragana reading). Romaji input is compared with kana folded to hiragana, and ー is
 * folded to its vowel (see foldLongVowel). The
 * particles は, を and へ may be spelled as pronounced (wa/わ, o/お, e/え).
 */
function spellsTiles(
  given: string,
  folded: string,
  tiles: readonly Tile[],
  fold: (s: string) => string,
): boolean {
  const match = (i: number, pos: number): boolean => {
    if (i === tiles.length) return pos === folded.length;
    const { surface, reading } = tiles[i]!;
    const forms = KANJI.test(surface) ? [surface, reading] : [surface];
    const spoken = PARTICLE_SOUNDS[surface];
    if (spoken) forms.push(spoken);
    return forms
      .map((f) => normalizeJapanese(f))
      .some((form) => {
        const formFolded = fold(form);
        return (
          formFolded !== '' &&
          folded.startsWith(formFolded, pos) &&
          longVowelsAgree(given.slice(pos, pos + formFolded.length), form) &&
          match(i + 1, pos + formFolded.length)
        );
      });
  };
  return tiles.length > 0 && match(0, 0);
}

/** True when `a` becomes `b` by one insertion, deletion, substitution or adjacent swap. */
function oneEditApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) {
    const [long, short] = a.length > b.length ? [a, b] : [b, a];
    return long.slice(i + 1) === short.slice(i);
  }
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}

const acceptOf = (exercise: Exercise) => answerCheckPayloadSchema.parse(exercise.payload);

/**
 * Canonical form of a typed answer. The exercise's accept list says whether the answer is
 * Japanese or English; without one, the text itself does.
 */
export function normalizeAnswer(text: string, context: AnswerContext): string {
  const japanese = context.exercise
    ? acceptOf(context.exercise).accept.some((a) => isJapanese(a.text))
    : isJapanese(text);
  return japanese ? normalizeJapanese(text) : normalizeEnglish(text);
}

/**
 * Checks a typed answer against an accept list. Japanese entries also accept each word's kana
 * spelling unless the exercise tests the kanji; romaji input matches either kana script. ー may be
 * written as the vowel it lengthens (ケエキ for ケーキ), in the same script. English
 * entries forgive a one-letter typo as a near-miss.
 */
export function checkAnswer(
  given: string,
  accept: readonly AnswerText[],
  testsKanji: boolean,
): CheckResult {
  const japanese = accept.filter((a) => isJapanese(a.text));
  const english = accept.filter((a) => !isJapanese(a.text)).map((a) => normalizeEnglish(a.text));

  // Romaji has no script, so it is compared with both kana folded to hiragana.
  const romaji = LATIN.test(given.normalize('NFKC'));
  const fold = romaji ? foldRomaji : foldLongVowel;
  const givenRaw = normalizeJapanese(given);
  const ja = fold(givenRaw);
  const jaMatch = japanese.some((a) => {
    const acceptRaw = normalizeJapanese(a.text);
    return (
      (fold(acceptRaw) === ja && longVowelsAgree(givenRaw, acceptRaw)) ||
      (!testsKanji && spellsTiles(givenRaw, ja, a.tiles, fold))
    );
  });
  const en = normalizeEnglish(given);
  if ((ja !== '' && jaMatch) || (en !== '' && english.includes(en))) return { result: 'correct' };

  const typo = english.some((e) => e.length >= MIN_TYPO_LENGTH && oneEditApart(en, e));
  return typo ? { result: 'near-miss', hint: SPELLING_HINT } : { result: 'wrong' };
}
