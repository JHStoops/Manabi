import { z } from 'zod';
import { idSchema, nonEmptyTextSchema } from '../primitives';

/**
 * FR-138 (#453): the word a prompt asks about, whose reading and meaning the learner can open on
 * the word itself, so the prompt does not print them. The first `text` in the prompt is marked.
 */
export const promptWordSchema = z
  .object({
    /** The word as the prompt writes it. */
    text: nonEmptyTextSchema,
    /** Its reading as its teaching card shows it; null when there is none to show. */
    reading: nonEmptyTextSchema.nullable(),
    /** Shown only on request: the exercise may ask for it. */
    meaning: nonEmptyTextSchema.nullable(),
    /** What the device voice says when no clip plays. */
    spoken: nonEmptyTextSchema,
    /** The item whose clip says the word; absent when it has none (a kanji). */
    itemId: idSchema.optional(),
  })
  .strict();
export type PromptWord = z.infer<typeof promptWordSchema>;
