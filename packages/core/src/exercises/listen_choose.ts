import { z } from 'zod';
import { registerExerciseType } from '../exerciseRegistry';
import { idSchema, nonEmptyTextSchema } from '../primitives';
import { choiceAnswerSchema, choicePayloadSchema, gradeChoice } from './choice';

/**
 * What a listening exercise plays (FR-045, Product Spec section 8): the server clip of its item
 * or sentence (FR-130), else the device voice saying `reading`. `text` is what was said, shown
 * only once the answer is checked.
 */
export const listeningAudioSchema = z
  .object({
    text: nonEmptyTextSchema,
    /** What the device voice says when no clip plays (kana for Japanese). */
    reading: nonEmptyTextSchema,
    itemId: idSchema.nullable().optional(),
    sentenceId: idSchema.nullable().optional(),
  })
  .strict();
export type ListeningAudio = z.infer<typeof listeningAudioSchema>;

/** EX-07 listen and choose (FR-045): hear audio, pick what was said or what it means; exact. */
export const LISTEN_CHOOSE_TYPE = 'listen_choose';

export const listenChoosePayloadSchema = choicePayloadSchema.safeExtend({
  audio: listeningAudioSchema,
});
export type ListenChoosePayload = z.infer<typeof listenChoosePayloadSchema>;

registerExerciseType({
  id: LISTEN_CHOOSE_TYPE,
  payloadSchema: listenChoosePayloadSchema,
  answerSchema: choiceAnswerSchema,
  grade: gradeChoice,
});
