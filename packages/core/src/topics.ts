import { z } from 'zod';
import { itemSchema } from './content';
import { DRILL_EXERCISES, drillBeyondSchema } from './drill';
import {
  lessonCompletionSchema,
  lessonSessionStateSchema,
  sessionExerciseSchema,
} from './lessonSession';
import { idSchema, nonEmptyTextSchema, stableKeySchema, timestampSchema } from './primitives';
import { stageSchema } from './progress';

/**
 * Study by topic (FR-245, Product Spec section 6, #288). Topics come from the content pack; a
 * topic session practises the topic's words like a drill: nothing is locked, words the learner
 * has not learned yet get a teaching card and the session says where the path teaches them.
 */

/** FR-245: a topic as the grid shows it, with the learner's learned and total word counts. */
export const topicSchema = z.object({
  key: stableKeySchema,
  courseId: idSchema,
  title: nonEmptyTextSchema,
  icon: nonEmptyTextSchema,
  /** Tagged words the learner has review entries for. */
  learned: z.number().int().min(0),
  /** Active tagged words. */
  total: z.number().int().min(0),
});
export type Topic = z.infer<typeof topicSchema>;

/** `GET /topics`: the topics of the courses the learner is enrolled in. */
export const topicListSchema = z.object({ topics: z.array(topicSchema) });
export type TopicList = z.infer<typeof topicListSchema>;

export const topicKeyParamsSchema = z.object({ key: stableKeySchema });

/** `GET /topics/:key`: the topic with its words and the learner's stages. */
export const topicDetailSchema = topicSchema.extend({
  words: z.array(
    z.object({
      item: itemSchema,
      /** FR-102: the learner's lowest facet stage; null when not started. */
      stage: stageSchema.nullable(),
      /** A published lesson teaches the word, so a topic session can practise it. */
      taught: z.boolean(),
    }),
  ),
});
export type TopicDetail = z.infer<typeof topicDetailSchema>;

/**
 * What `lesson_sessions.state` holds for a topic session: teaching cards for the words not
 * learned yet, 10 exercises, and the item each exercise was made for (its review answer, FR-058).
 * `beyond` is the first place on the path that teaches one of the session's unlearned words.
 */
export const topicStateSchema = lessonSessionStateSchema.extend({
  topic: z.literal(true),
  exercises: z.array(sessionExerciseSchema).length(DRILL_EXERCISES),
  itemIds: z.array(idSchema).length(DRILL_EXERCISES),
  beyond: drillBeyondSchema.nullable(),
  /**
   * The section level of the first word's teaching lesson: the plugin's teaching cards depend on
   * it (FR-141).
   */
  // shortcut: one level for the whole session, so a topic mixing levels shows every card as at
  // the first word's level; keep a level per card if that shows the wrong furigana.
  sectionLevel: z.string(),
});
export type TopicState = z.infer<typeof topicStateSchema>;

/** FR-245, FR-050: `POST /topics/:key/session`, a started or resumed topic session. */
export const topicSessionSchema = topicStateSchema.omit({ itemIds: true }).extend({
  id: idSchema,
  topicKey: stableKeySchema,
  topicTitle: nonEmptyTextSchema,
  expiresAt: timestampSchema,
  plugin: z.string(),
});
export type TopicSession = z.infer<typeof topicSessionSchema>;

/**
 * FR-245: the result of a topic session, completed through `POST /lesson-sessions/:id/complete`:
 * drill XP, and answers on due items applied as review answers (FR-058). No path progress.
 */
export const topicCompletionSchema = lessonCompletionSchema
  .omit({ lessonId: true, path: true })
  .extend({ topicKey: stableKeySchema });
export type TopicCompletion = z.infer<typeof topicCompletionSchema>;
