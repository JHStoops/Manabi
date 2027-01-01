import type { LanguagePlugin } from '@manabi/core';
import {
  alsoAcceptedMeaning,
  matchGrammar,
  SENTENCE_TYPES,
  tokenizeWords,
  wordReviewFacets,
} from '@manabi/core';
import { alphabetMode, cursiveMode } from './alphabet';
import { checkAnswer, normalizeAnswer } from './answer';
import { emphasisMode } from './emphasisMode';
import { exampleSentences } from './exampleSentences';
import { casesMode, conjugationMode } from './formsMode';
import { itemSchemas } from './itemSchemas';
import {
  libraryFields,
  lookupKeys,
  phrases,
  searchKey,
  tileForms,
  wantedForms,
  wordKey,
} from './lookup';
import { numbersMode } from './numbers';
import { disambiguate, segment } from './segment';
import { annotate } from './stress';
import { answerClip, itemReading, teachingCard, wordGenerators } from './words';

export * from './itemSchemas';

/**
 * The Russian language plugin (FR-240, #564). Words and sentences show their stress, as reading
 * annotations; answers need neither stress marks nor ё (#562).
 */
export const russian: LanguagePlugin = {
  code: 'ru',
  name: 'Russian',
  flag: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600"><path fill="#fff" d="M0 0h900v600H0z"/><path fill="#0039a6" d="M0 200h900v400H0z"/><path fill="#d52b1e" d="M0 400h900v200H0z"/></svg>',
  scripts: [{ id: 'cyrillic', readingsAbove: false }],
  features: {
    characterStudy: false,
    strokeDrawing: false,
    letterTracing: true,
    readingAnnotations: true,
    inputConversion: false,
  },
  readingLabel: 'Forms',
  readingAnnotationsLabel: 'Stress marks',
  inputKeys: [...'абвгдеёжзийклмнопрстуфхцчшщъыьэюя'],
  itemSchemas,
  achievementItemTypes: { characters: [], words: ['word'], grammar: ['grammar'] },
  normalizeAnswer,
  checkAnswer,
  convertInput: (text) => text,
  tokenize: tokenizeWords,
  lookupKeys,
  phrases,
  annotate,
  teachingCard,
  generators: wordGenerators,
  sentenceTypes: SENTENCE_TYPES,
  alsoAcceptedFacet: alsoAcceptedMeaning,
  answerClip,
  reviewFacets: wordReviewFacets,
  libraryFields,
  searchKey,
  // The speech engine has no Russian voice; the owner chooses another engine by ear (#567).
  // #567: Silero follows the stress marks of the reading.
  ttsVoice: {
    provider: 'silero',
    voices: ['aidar', 'baya', 'eugene', 'kseniya', 'xenia'],
    locale: 'ru-RU',
    input: 'reading',
  },
  readingOf: (tiles) => tiles.map((t) => t.reading).join(' '),
  itemReading,
  voicedItemTypes: ['word'],
  wordKey,
  analyzer: 'lexicon-ru',
  exampleSentences,
  segment,
  wantedForms,
  tileForms,
  detectGrammar: (tokens, points) => matchGrammar(disambiguate(tokens), points),
  practiceModes: [alphabetMode, cursiveMode, emphasisMode, casesMode, conjugationMode, numbersMode],
};

export default russian;
