import type { LanguagePlugin } from '@manabi/core';
import {
  alsoAcceptedMeaning,
  matchGrammar,
  SENTENCE_TYPES,
  tokenizeWords,
  wordReviewFacets,
} from '@manabi/core';
import { checkAnswer, normalizeAnswer } from './answer';
import { exampleSentences } from './exampleSentences';
import { conjugationMode } from './conjugationMode';
import { itemSchemas } from './itemSchemas';
import { libraryFields, lookupKeys, phrases, searchKey, wantedForms, wordKey } from './lookup';
import { numbersMode } from './numbers';
import { disambiguate, segment } from './segment';
import { latinAmericanSpelling } from './voice';
import { answerClip, itemReading, teachingCard, wordGenerators } from './words';

export * from './conjugate';
export * from './itemSchemas';

/**
 * The Spanish language plugin (FR-240, #524): Latin American Spanish, with the forms of Spain
 * accepted. No character study, drawing or annotations (FR-241).
 */
export const spanish: LanguagePlugin = {
  code: 'es',
  name: 'Spanish',
  // The civil flag, without the coat of arms.
  flag: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600"><path fill="#aa151b" d="M0 0h900v600H0z"/><path fill="#f1bf00" d="M0 150h900v300H0z"/></svg>',
  scripts: [{ id: 'latin', readingsAbove: false }],
  features: {
    characterStudy: false,
    strokeDrawing: false,
    readingAnnotations: false,
    inputConversion: false,
  },
  readingLabel: 'Forms',
  inputKeys: ['á', 'é', 'í', 'ó', 'ú', 'ü', 'ñ'],
  itemSchemas,
  achievementItemTypes: { characters: [], words: ['word'], grammar: ['grammar'] },
  normalizeAnswer,
  checkAnswer,
  convertInput: (text) => text,
  tokenize: tokenizeWords,
  lookupKeys,
  phrases,
  annotate: () => [],
  teachingCard,
  generators: wordGenerators,
  sentenceTypes: SENTENCE_TYPES,
  alsoAcceptedFacet: alsoAcceptedMeaning,
  answerClip,
  reviewFacets: wordReviewFacets,
  libraryFields,
  searchKey,
  // The owner can pick another voice by ear (#542); the locale is the device voice's.
  ttsVoice: {
    provider: 'kokoro',
    voices: ['ef_dora', 'em_alex', 'em_santa'],
    providerLanguage: 'e',
    locale: 'es-MX',
    input: 'written',
    respell: latinAmericanSpelling,
  },
  readingOf: (tiles) => tiles.map((t) => t.surface).join(' '),
  itemReading,
  voicedItemTypes: ['word'],
  wordKey,
  analyzer: 'lexicon-es',
  exampleSentences,
  segment,
  wantedForms,
  detectGrammar: (tokens, points) => matchGrammar(disambiguate(tokens), points),
  practiceModes: [conjugationMode, numbersMode],
};

export default spanish;
