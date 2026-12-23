import type { ExampleSentenceRules } from '@manabi/core';

const WORDS = /[\p{L}\p{M}\p{N}]+/gu;

/** FR-235 for Russian: short sentences without words in other alphabets. */
export const exampleSentences: ExampleSentenceRules = {
  language: 'rus',
  maxLength: 10,
  lengthOf: (text) => (text.match(WORDS) ?? []).length,
  suits: (text) => !/[a-zіїєґў]/iu.test(text),
  enoughPerWord: 40,
};
