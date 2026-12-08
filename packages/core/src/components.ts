import { z } from 'zod';
import { idParamSchema, idSchema, timestampSchema } from './primitives';
import { topicCompletionSchema, topicDetailSchema, topicStateSchema } from './topics';

/**
 * Study kanji by component (FR-247, Product Spec section 7, #294). A component is the radical the
 * course plugin's `libraryFields` stores for a character item (FR-075, from KANJIDIC2, FR-226);
 * its family is the course's active items with that radical. Only for a plugin with character
 * study (FR-241). A component session practises the family like a topic session (FR-245).
 */

/** A component as the library radical filter takes it: one character or a short sequence. */
export const componentSchema = z.string().min(1).max(8);

/** FR-247: a component with its plugin name and meaning (null when the plugin has none). */
export const componentEntrySchema = z.object({
  component: componentSchema,
  name: z.string().nullable(),
  meaning: z.string().nullable(),
  /** Family members the learner has review entries for. */
  learned: z.number().int().min(0),
  /** Active family members in the course. */
  total: z.number().int().min(0),
});
export type ComponentEntry = z.infer<typeof componentEntrySchema>;

/** `GET /courses/:id/components`: components with at least 2 family members, largest first. */
export const componentListSchema = z.object({ components: z.array(componentEntrySchema) });
export type ComponentList = z.infer<typeof componentListSchema>;

export const componentParamsSchema = z.object({ id: idParamSchema, component: componentSchema });

/** `GET /courses/:id/components/:component`: the family with stages, as a topic's words. */
export const componentDetailSchema = componentEntrySchema.extend({
  members: topicDetailSchema.shape.words,
});
export type ComponentDetail = z.infer<typeof componentDetailSchema>;

/** What `lesson_sessions.state` holds for a component session: as a topic session's. */
export const componentStateSchema = topicStateSchema
  .omit({ topic: true })
  .extend({ component: componentSchema });
export type ComponentState = z.infer<typeof componentStateSchema>;

/** FR-247, FR-050: `POST /courses/:id/components/:component/session`, started or resumed. */
export const componentSessionSchema = componentStateSchema.omit({ itemIds: true }).extend({
  id: idSchema,
  courseId: idSchema,
  name: z.string().nullable(),
  expiresAt: timestampSchema,
  plugin: z.string(),
});
export type ComponentSession = z.infer<typeof componentSessionSchema>;

/** FR-247: the result of a component session; as a topic session's. */
export const componentCompletionSchema = topicCompletionSchema
  .omit({ topicKey: true })
  .extend({ component: componentSchema });
export type ComponentCompletion = z.infer<typeof componentCompletionSchema>;
