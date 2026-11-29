import {
  CHOICE_TYPE,
  DICTATION_TYPE,
  FILL_BLANK_TYPE,
  LISTEN_CHOOSE_TYPE,
  READING_IN_CONTEXT_TYPE,
  REORDER_TYPE,
  TYPED_ANSWER_TYPE,
  WORD_BANK_TYPE,
} from '@manabi/core';
import type { ChoicePayload, LanguagePlugin, TypedAnswerPayload } from '@manabi/core';
import { effective, KANA_ONLY } from './generators';
import { wordDataSchema } from './itemSchemas';

// FR-110, Product Spec section 7: review facets per item type, each with its exercise types.
// The API backfills item_progress for new facets at start (#225: word reading; #68: word
// listening).
const FACETS: Record<string, Record<string, readonly string[]>> = {
  kana: { reading: [CHOICE_TYPE, TYPED_ANSWER_TYPE] },
  // #53: meaning by EX-01 or EX-04 (typed_answer asks a kanji's meaning unless the facet is reading).
  kanji: { meaning: [CHOICE_TYPE, TYPED_ANSWER_TYPE], reading: [READING_IN_CONTEXT_TYPE] },
  // #225: reading by EX-04 typed in kana (typed_answer asks a word's reading when the facet is reading).
  // #114 (owner decision): a fill the blank on a word, typed from its sentence, reviews its meaning.
  word: {
    meaning: [CHOICE_TYPE, TYPED_ANSWER_TYPE, FILL_BLANK_TYPE],
    reading: [TYPED_ANSWER_TYPE],
    // FR-045, Product Spec section 7 (#68): a word has audio, so a listening facet: an uploaded
    // clip, or its kana reading, which the plugin's TTS voice (`ttsVoice`) speaks.
    listening: [LISTEN_CHOOSE_TYPE, DICTATION_TYPE],
  },
  grammar: { usage: [FILL_BLANK_TYPE, REORDER_TYPE] },
};

/**
 * FR-110: the facets of an item type, or of one item. A word written only in kana has no reading
 * facet (#225): its reading is what it shows, so a reading question would answer itself.
 */
export const reviewFacets: LanguagePlugin['reviewFacets'] = (itemType, item) => {
  const facets = Object.hasOwn(FACETS, itemType) ? FACETS[itemType]! : {};
  if (itemType !== 'word' || !item) return facets;
  const word = wordDataSchema.safeParse(effective(item)).data;
  if (!word || !KANA_ONLY.test(word.written)) return facets;
  return Object.fromEntries(Object.entries(facets).filter(([facet]) => facet !== 'reading'));
};

/** A word's typed answer that asks its reading: kana tiles spelling a word written with kanji. */
function asksReading({ answerLanguage, accept }: TypedAnswerPayload): boolean {
  const tiles = accept[0]?.tiles ?? [];
  return (
    answerLanguage === 'target' &&
    tiles.length > 0 &&
    tiles.every((t) => KANA_ONLY.test(t.surface)) &&
    tiles.some((t) => !KANA_ONLY.test(t.base))
  );
}

/** FR-229 (#287): EX-03 word bank, EX-05 fill the blank, EX-06 reorder, EX-09 reading in context. */
export const sentenceTypes = [
  WORD_BANK_TYPE,
  FILL_BLANK_TYPE,
  REORDER_TYPE,
  READING_IN_CONTEXT_TYPE,
] as const;

/**
 * FR-229 (#303): a generated typed answer takes the item's also-accepted answers when it asks
 * the gloss in English (a kana's sound is its reading facet) or a word's kana reading. Other
 * answers are the written form, or a kanji's reading in one word (owner decision on #303), so a
 * report on them keeps the pin.
 */
export const alsoAcceptedFacet: NonNullable<LanguagePlugin['alsoAcceptedFacet']> = (
  exercise,
  itemType,
) => {
  if (exercise.type !== TYPED_ANSWER_TYPE) return null;
  const payload = exercise.payload as TypedAnswerPayload;
  if (payload.answerLanguage === 'base') {
    return itemType === 'kana'
      ? 'reading'
      : ['kanji', 'word'].includes(itemType)
        ? 'meaning'
        : null;
  }
  return itemType === 'word' && asksReading(payload) ? 'reading' : null;
};

/**
 * A stored exercise reviews a kanji's meaning only when it plainly asks for it: a typed answer in
 * English, or a choice among items (generated meaning choices name their options' items; an
 * authored choice of readings does not). A word's typed answer reviews its reading when its
 * first (original) answer spells, in kana tiles, a word written with kanji, as the reading
 * exercise does; any other typed answer reviews its meaning (#225). Answers added from reports
 * come after the first, so they never move an exercise between facets. Other facets take any
 * exercise of their types.
 */
export const testsFacet: NonNullable<LanguagePlugin['testsFacet']> = (
  exercise,
  itemType,
  facet,
) => {
  if (itemType === 'word' && exercise.type === TYPED_ANSWER_TYPE) {
    return (facet === 'reading') === asksReading(exercise.payload as TypedAnswerPayload);
  }
  if (itemType !== 'kanji' || facet !== 'meaning') return true;
  if (exercise.type === TYPED_ANSWER_TYPE) {
    return (exercise.payload as TypedAnswerPayload).answerLanguage === 'base';
  }
  if (exercise.type === CHOICE_TYPE) {
    return (exercise.payload as ChoicePayload).options.every((o) => typeof o.itemId === 'number');
  }
  return true;
};
