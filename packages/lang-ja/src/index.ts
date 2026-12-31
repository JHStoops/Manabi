import type { LanguagePlugin } from '@manabi/core';
import { annotate } from './annotate';
import { checkAnswer, normalizeAnswer } from './answer';
import { characterPractice } from './characterPractice';
import { convertInput } from './convertInput';
import { conjugationMode } from './conjugationPractice';
import { countersMode } from './counters';
import { loanwordsMode } from './loanwords';
import { numbersMode } from './numbers';
import { tileForms, wantedForms } from './coverage';
import { detectGrammar } from './grammar';
import { generators } from './generators';
import { itemSchemas } from './itemSchemas';
import { componentInfo, libraryFields, searchForms, searchKey } from './library';
import { answerClip } from './answerClip';
import { alsoAcceptedFacet, reviewFacets, sentenceTypes, testsFacet } from './reviewFacets';
import { segment } from './segment';
import { itemReading, teachingCard } from './teachingCard';
import { lookupKeys, phrases } from './lookup';
import { readingOf, tokenize } from './tokenize';
import { wordKey } from './wordKey';

export { annotate } from './annotate';
export { checkAnswer, normalizeAnswer } from './answer';
export { convertInput } from './convertInput';
export { detectGrammar } from './grammar';
export * from './itemSchemas';
export { courseKana } from './kana';
export { libraryFields, searchKey } from './library';
export { alsoAcceptedFacet, reviewFacets, sentenceTypes, testsFacet } from './reviewFacets';
export { segment } from './segment';
export { wordKey } from './wordKey';
export { readingOf, splitByScript, tokenize } from './tokenize';

/** The Japanese language plugin (SDD section 4, FR-240). */
export const japanese: LanguagePlugin = {
  code: 'ja',
  name: 'Japanese',
  flag: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600"><path fill="#fff" d="M0 0h900v600H0z"/><circle fill="#bc002d" cx="450" cy="300" r="180"/></svg>',
  scripts: [
    { id: 'hiragana', readingsAbove: false },
    { id: 'katakana', readingsAbove: false },
    { id: 'kanji', readingsAbove: true },
  ],
  // FR-241: Japanese has kanji study, stroke drawing, furigana and romaji-to-kana input.
  features: {
    characterStudy: true,
    strokeDrawing: true,
    readingAnnotations: true,
    inputConversion: true,
  },
  itemSchemas,
  // FR-165 (#272): kana is covered by the first-section achievement; characters count kanji only.
  achievementItemTypes: { characters: ['kanji'], words: ['word'], grammar: ['grammar'] },
  normalizeAnswer,
  checkAnswer,
  convertInput,
  tokenize,
  lookupKeys,
  phrases,
  annotate,
  teachingCard,
  // Kana and vocabulary generators (#30), EX-09 (#50), EX-10 (#219) and the kanji ones (#53).
  generators,
  // FR-229 (#303): where an accepted report's answer goes.
  sentenceTypes,
  alsoAcceptedFacet,
  // FR-130 (#322): the clip for an answer a generator did not make.
  answerClip,
  reviewFacets,
  testsFacet,
  libraryFields,
  searchKey,
  searchForms,
  // FR-136, TTS spike: Kokoro misreads kanji, so it is always sent the kana reading.
  ttsVoice: {
    provider: 'kokoro',
    voices: ['jf_alpha', 'jf_tebukuro'],
    providerLanguage: 'j',
    locale: 'ja-JP',
    input: 'reading',
  },
  readingOf,
  itemReading,
  voicedItemTypes: ['word', 'kana'],
  // FR-238: kuromoji 0.1.2 with its IPADIC dictionary, run by the adapter in packages/importers.
  analyzer: 'kuromoji-ipadic',
  exampleSentences: {
    language: 'jpn',
    maxLength: 15,
    // Only spaces and punctuation are left out of the length; symbols such as ♪ count.
    lengthOf: (text) => [...text.replace(/[\p{P}\p{Z}]/gu, '')].length,
    suits: (text) => !/\p{Script=Latin}/u.test(text),
  },
  segment,
  wordKey,
  // FR-235 (#147): spelling variants and potential verbs in the sentence coverage check.
  wantedForms,
  tileForms,
  detectGrammar,
  // #290: counter practice; #292: numbers, prices, times and dates; FR-249 (#289): conjugation
  // practice; #425: loanwords from English.
  practiceModes: [countersMode, numbersMode, conjugationMode, loanwordsMode],
  characterPractice,
  // FR-248: radical names and meanings for study by component.
  componentInfo,
};

export default japanese;
