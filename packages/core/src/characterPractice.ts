import { z } from 'zod';
import { idParamSchema, idSchema, timestampSchema } from './primitives';
import { topicCompletionSchema, topicStateSchema } from './topics';

/**
 * Character practice (FR-252, #316): a session on a random set of characters of one script the
 * learner has learned. The course plugin's `characterPractice` lists the scripts; core never
 * names one.
 */

/** FR-252: learned characters needed before a script's practice is offered. */
export const CHARACTER_PRACTICE_MIN = 3;

/** A plugin script id: no whitespace or colon. */
export const characterScriptSchema = z
  .string()
  .max(100)
  .regex(/^[^\s:]+$/u);

export const characterScriptEntrySchema = z.object({
  id: characterScriptSchema,
  title: z.string(),
  /** Active characters of the script the learner has review entries for. */
  learned: z.number().int().min(0),
});
export type CharacterScriptEntry = z.infer<typeof characterScriptEntrySchema>;

/** `GET /courses/:id/character-practice`. */
export const characterPracticeListSchema = z.object({
  scripts: z.array(characterScriptEntrySchema),
});
export type CharacterPracticeList = z.infer<typeof characterPracticeListSchema>;

export const characterPracticeParamsSchema = z.object({
  id: idParamSchema,
  script: characterScriptSchema,
});

/** What `lesson_sessions.state` holds for a character practice session: as a topic session's. */
export const characterPracticeStateSchema = topicStateSchema
  .omit({ topic: true })
  .extend({ script: characterScriptSchema });
export type CharacterPracticeState = z.infer<typeof characterPracticeStateSchema>;

/** FR-252, FR-050: `POST /courses/:id/character-practice/:script/session`, started or resumed. */
export const characterPracticeSessionSchema = characterPracticeStateSchema
  .omit({ itemIds: true })
  .extend({
    id: idSchema,
    courseId: idSchema,
    title: z.string(),
    expiresAt: timestampSchema,
    plugin: z.string(),
  });
export type CharacterPracticeSession = z.infer<typeof characterPracticeSessionSchema>;

/** FR-252: drill XP only; no review answers, review entries or path progress. */
export const characterPracticeCompletionSchema = topicCompletionSchema
  .omit({ topicKey: true })
  .extend({ script: characterScriptSchema });
export type CharacterPracticeCompletion = z.infer<typeof characterPracticeCompletionSchema>;
