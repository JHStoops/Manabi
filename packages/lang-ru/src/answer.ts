import type { AnswerContext, AnswerText, CheckResult } from '@manabi/core';
import { answerCheckPayloadSchema } from '@manabi/core';
import { withoutStress } from './stress';

// FR-143, Product Spec section 12. Pure: runs in browser and Node.

const SPELLING_HINT = 'Watch your spelling';
// A one-letter typo in a shorter word is usually another word (cat, car), so it is not forgiven.
const MIN_TYPO_LENGTH = 4;

const plain = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Case, punctuation, hyphens, stress marks and extra spaces are ignored, and е is ё (#562). */
export const normalizeRussian = (text: string): string =>
  plain(withoutStress(text)).replace(/ё/g, 'е');

/** English: also a leading "to" or article, and apostrophes, are ignored. */
export const normalizeEnglish = (text: string): string =>
  plain(text.normalize('NFC').replace(/['’]/g, '')).replace(/^(?:(?:to|a|an|the) )+/, '');

/** A meaning with and without its note: to go (by transport), to go. */
const englishForms = (text: string): string[] =>
  [text, text.replace(/\([^)]*\)/g, ' ')].map(normalizeEnglish).filter(Boolean);

/** An accepted answer in Russian has its tiles (DR-12); a meaning in English has none. */
const isRussian = (answer: AnswerText) => answer.tiles.length > 0;

/** Canonical form of a typed answer: English when the exercise accepts only English. */
export function normalizeAnswer(text: string, { exercise }: AnswerContext): string {
  const accept = exercise && answerCheckPayloadSchema.parse(exercise.payload).accept;
  return accept && !accept.some(isRussian) ? normalizeEnglish(text) : normalizeRussian(text);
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

/**
 * Checks a typed answer against an accept list. Russian: the letters have to be right, as one
 * letter is another case, gender or person. English: a one-letter typo is a near miss.
 */
export function checkAnswer(given: string, accept: readonly AnswerText[]): CheckResult {
  const russian = normalizeRussian(given);
  if (russian && accept.some((a) => isRussian(a) && normalizeRussian(a.text) === russian))
    return { result: 'correct' };
  const meanings = accept.filter((a) => !isRussian(a)).flatMap((a) => englishForms(a.text));
  const typed = englishForms(given);
  if (typed.some((t) => meanings.includes(t))) return { result: 'correct' };
  const typo = meanings.some(
    (m) => m.length >= MIN_TYPO_LENGTH && typed.some((t) => oneEditApart(t, m)),
  );
  return typo ? { result: 'near-miss', hint: SPELLING_HINT } : { result: 'wrong' };
}
