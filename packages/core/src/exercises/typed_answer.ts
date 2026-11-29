import { z } from 'zod';
import { registerExerciseType } from '../exerciseRegistry';
import { nonEmptyTextSchema } from '../primitives';
import { answerCheckPayloadSchema } from '../sentence';

/**
 * EX-04 typed answer (FR-042, FR-143): type a meaning in the base language (English) or a reading
 * in the target language (kana); checked by the plugin against the normalized accept list.
 */
export const TYPED_ANSWER_TYPE = 'typed_answer';

export const typedAnswerPayloadSchema = answerCheckPayloadSchema
  .extend({
    prompt: nonEmptyTextSchema,
    /** `target`: answered in the course language, with romaji-to-kana input (FR-142). */
    answerLanguage: z.enum(['target', 'base']),
  })
  .strict();
export type TypedAnswerPayload = z.infer<typeof typedAnswerPayloadSchema>;

/** The text the learner typed. */
export const typedAnswerAnswerSchema = z.string();

registerExerciseType({
  id: TYPED_ANSWER_TYPE,
  payloadSchema: typedAnswerPayloadSchema,
  answerSchema: typedAnswerAnswerSchema,
  grade: (payload, answer, plugin) => {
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
  },
});
