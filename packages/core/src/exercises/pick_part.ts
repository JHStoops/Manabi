import { z } from 'zod';
import { registerExerciseType } from '../exerciseRegistry';
import { nonEmptyTextSchema } from '../primitives';
import { answerTextSchema } from '../sentence';

/**
 * EX-13 pick the part (FR-266): a text in parts, some of which can be picked; the learner picks
 * one. Which parts, and which are right, is the plugin's to say (a stressed vowel, say).
 */
export const PICK_PART_TYPE = 'pick_part';

export const pickPartPayloadSchema = z
  .object({
    prompt: nonEmptyTextSchema,
    /** The text in order; only the parts with `pick` can be picked. */
    parts: z
      .array(z.object({ text: nonEmptyTextSchema, pick: z.literal(true).optional() }).strict())
      .min(2),
    /** The indexes in `parts` that are right: more than one when the language allows either. */
    correct: z.array(z.number().int().min(0)).min(1),
    /** What the text means, shown under it. */
    meaning: nonEmptyTextSchema.optional(),
    /** The text as it is shown once answered, with what marks the right part. */
    answer: answerTextSchema,
  })
  .strict()
  .refine((p) => p.correct.every((i) => p.parts[i]?.pick), {
    message: 'A right part must be one that can be picked',
    path: ['correct'],
  });
export type PickPartPayload = z.infer<typeof pickPartPayloadSchema>;

/** The index in `parts` of the picked part. */
export const pickPartAnswerSchema = z.number().int().min(0);

registerExerciseType({
  id: PICK_PART_TYPE,
  payloadSchema: pickPartPayloadSchema,
  answerSchema: pickPartAnswerSchema,
  grade: (payload, answer) =>
    payload.correct.includes(answer)
      ? { result: 'correct' }
      : { result: 'wrong', feedback: payload.answer.text },
});
