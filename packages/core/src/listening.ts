import { z } from 'zod';
import { idSchema, levelCodeSchema, timestampSchema } from './primitives';
import { topicCompletionSchema, topicStateSchema } from './topics';

/**
 * Listening practice (FR-254, Product Spec section 6, #295): a session of listen-and-choose
 * (EX-07) and dictation (EX-08) exercises on the words of the levels the learner picks. Language
 * agnostic: it uses item data, facets and audio only.
 */

/** FR-254: `POST /courses/:id/listening-session`; the levels (section level codes) to hear. */
export const listeningStartSchema = z.object({ levels: z.array(levelCodeSchema).min(1).max(32) });
export type ListeningStart = z.infer<typeof listeningStartSchema>;

/** What `lesson_sessions.state` holds for a listening session: as a topic session's. */
export const listeningStateSchema = topicStateSchema
  .omit({ topic: true })
  .extend({ listening: z.literal(true), levels: z.array(levelCodeSchema) });
export type ListeningState = z.infer<typeof listeningStateSchema>;

/** FR-254, FR-050: a started or resumed listening session. */
export const listeningSessionSchema = listeningStateSchema.omit({ itemIds: true }).extend({
  id: idSchema,
  courseId: idSchema,
  expiresAt: timestampSchema,
  plugin: z.string(),
});
export type ListeningSession = z.infer<typeof listeningSessionSchema>;

/** FR-254: the result of a listening session; as a topic session's. */
export const listeningCompletionSchema = topicCompletionSchema
  .omit({ topicKey: true })
  .extend({ listening: z.literal(true) });
export type ListeningCompletion = z.infer<typeof listeningCompletionSchema>;
