import type { z } from 'zod';
import { registerExerciseType } from '../exerciseRegistry';
import { nonEmptyTextSchema } from '../primitives';
import { answerCheckPayloadSchema } from '../sentence';
import { listeningAudioSchema } from './listen_choose';
import { gradeTyped, typedAnswerAnswerSchema } from './typed_answer';

/**
 * EX-08 dictation (FR-045): hear audio and type it in kana; checked by the plugin against the
 * normalized accept list (FR-143), as a typed answer is.
 */
export const DICTATION_TYPE = 'dictation';

export const dictationPayloadSchema = answerCheckPayloadSchema
  .extend({ prompt: nonEmptyTextSchema, audio: listeningAudioSchema })
  .strict();
export type DictationPayload = z.infer<typeof dictationPayloadSchema>;

registerExerciseType({
  id: DICTATION_TYPE,
  payloadSchema: dictationPayloadSchema,
  answerSchema: typedAnswerAnswerSchema,
  grade: gradeTyped,
});
