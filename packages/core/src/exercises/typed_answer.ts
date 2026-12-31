import { z } from 'zod';
import { registerExerciseType } from '../exerciseRegistry';
import type { GradeResult } from '../exerciseRegistry';
import type { LanguagePlugin } from '../languagePlugin';
import { idSchema, nonEmptyTextSchema, typedTextSchema } from '../primitives';
import { answerCheckPayloadSchema, tileSchema } from '../sentence';
import type { AnswerCheckPayload } from '../sentence';
import { promptWordSchema } from './promptWord';

/**
 * EX-04 typed answer (FR-042, FR-143): type a meaning in the base language (English) or a reading
 * in the target language (kana); checked by the plugin against the normalized accept list.
 */
export const TYPED_ANSWER_TYPE = 'typed_answer';

export const typedAnswerPayloadSchema = answerCheckPayloadSchema
  .extend({
    prompt: nonEmptyTextSchema,
    promptWord: promptWordSchema.optional(),
    /** `target`: answered in the course language, with romaji-to-kana input (FR-142). */
    answerLanguage: z.enum(['target', 'base']),
    /** #286: the item a generated question asks about, where no accept tile names it. */
    itemId: idSchema.optional(),
    /** FR-144: wrong words the word-bank form adds, set by the server; grading ignores them. */
    wrongWords: z.array(tileSchema).max(4).optional(),
  })
  .strict();
export type TypedAnswerPayload = z.infer<typeof typedAnswerPayloadSchema>;

/** The text the learner typed. */
export const typedAnswerAnswerSchema = typedTextSchema;

/**
 * FR-143: the plugin's check against the accept list; a wrong answer shows the first (EX-04,
 * EX-08).
 */
export function gradeTyped(
  payload: AnswerCheckPayload,
  answer: string,
  plugin: LanguagePlugin,
): GradeResult {
  const testsKanji = payload.testsKanji ?? false;
  const check = plugin.checkAnswer(answer, payload.accept, testsKanji);
  if (check.result === 'wrong') return { ...check, feedback: payload.accept[0]!.text };
  if (check.result !== 'correct') return check;
  // FR-229 (#304): an answer accepted only through the item's also-accepted list is correct,
  // and feedback names what the item teaches.
  const taught = payload.accept.filter((entry) => !entry.source);
  if (
    taught.length < payload.accept.length &&
    plugin.checkAnswer(answer, taught, testsKanji).result === 'wrong'
  ) {
    return { ...check, feedback: taught.map((entry) => entry.text).join(', ') };
  }
  return check;
}

registerExerciseType({
  id: TYPED_ANSWER_TYPE,
  payloadSchema: typedAnswerPayloadSchema,
  answerSchema: typedAnswerAnswerSchema,
  grade: gradeTyped,
});
