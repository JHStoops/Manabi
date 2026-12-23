import type { AnswerContext, AnswerText, CheckResult } from '@manabi/core';
import { answerCheckPayloadSchema } from '@manabi/core';
import { formsOf, isInfinitive } from './conjugate';

// FR-143, Product Spec section 12 (accent and case tolerance). Pure: runs in browser and Node.

const SPELLING_HINT = 'Watch your spelling';
// A one-letter typo in a shorter word is usually another word (cat, car), so it is not forgiven.
const MIN_TYPO_LENGTH = 4;
const ARTICLE = /^(?:el|la|los|las|un|una|unos|unas) /;

/** Case, punctuation (¿, ¡ and hyphens too) and extra spaces are ignored; accents are kept. */
export const normalizeSpanish = (text: string): string =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Without accents, ü and ñ: what a learner without a Spanish keyboard types. */
export const withoutAccents = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');

/** English: also a leading "to" or article, and apostrophes, are ignored. */
export const normalizeEnglish = (text: string): string =>
  normalizeSpanish(text.replace(/['’]/g, '')).replace(/^(?:(?:to|a|an|the) )+/, '');

/** An accepted answer in Spanish has its tiles (DR-12); a meaning in English has none. */
const isSpanish = (answer: AnswerText) => answer.tiles.length > 0;

/** Canonical form of a typed answer: English when the exercise accepts only English. */
export function normalizeAnswer(text: string, { exercise }: AnswerContext): string {
  const accept = exercise && answerCheckPayloadSchema.parse(exercise.payload).accept;
  return accept && !accept.some(isSpanish) ? normalizeEnglish(text) : normalizeSpanish(text);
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

/** True when what was typed is another form of the verb asked for: hablo for habló. */
const isOtherForm = (given: string, { tiles }: AnswerText) =>
  tiles.length === 1 &&
  isInfinitive(tiles[0]!.base) &&
  formsOf(tiles[0]!.base).has(given.split(' ').at(-1)!);

/**
 * Checks a typed answer against an accept list. Spanish: right letters with an accent wrong or
 * missing is a near miss, unless that makes it another form of the verb (hablo, habló), and so is a
 * word with the wrong article; any other difference is wrong (hablo, habla). English: a one-letter typo is a near
 * miss.
 */
export function checkAnswer(given: string, accept: readonly AnswerText[]): CheckResult {
  const spanish = accept.filter(isSpanish);
  const english = accept.filter((a) => !isSpanish(a)).map((a) => normalizeEnglish(a.text));
  const es = normalizeSpanish(given);
  const en = normalizeEnglish(given);
  if (es !== '' && spanish.some((a) => normalizeSpanish(a.text) === es)) {
    return { result: 'correct' };
  }
  if (en !== '' && english.includes(en)) return { result: 'correct' };

  const bare = withoutAccents(es);
  const accent = spanish.find((a) => withoutAccents(normalizeSpanish(a.text)) === bare);
  if (bare !== '' && accent && isOtherForm(es, accent)) return { result: 'wrong' };
  if (bare !== '' && accent)
    return { result: 'near-miss', hint: `Watch the accents: ${accent.text}` };

  // One word with its article (la casa), not a sentence that starts with one.
  const noun = es.replace(ARTICLE, '');
  const article = spanish.find((a) => {
    const text = normalizeSpanish(a.text);
    return a.tiles.length === 1 && ARTICLE.test(text) && text.replace(ARTICLE, '') === noun;
  });
  if (noun !== es && article)
    return { result: 'near-miss', hint: `Watch the article: ${article.text}` };

  const typo = english.some((e) => e.length >= MIN_TYPO_LENGTH && oneEditApart(en, e));
  return typo ? { result: 'near-miss', hint: SPELLING_HINT } : { result: 'wrong' };
}
