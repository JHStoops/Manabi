import { z } from 'zod';
import { itemSchema } from './content';
import {
  lessonCompletionSchema,
  lessonSessionStateSchema,
  sessionExerciseSchema,
} from './lessonSession';
import { idSchema, levelCodeSchema, stableKeySchema, timestampSchema } from './primitives';

/** Practice drills on one item (`POST /items/:key/drill`; FR-094, Product Spec section 6). */

/** FR-094: a drill is 10 exercises. */
export const DRILL_EXERCISES = 10;

/**
 * Owner decision on #76 (2026-11-28): nothing is locked. A drill on an item the learner has not
 * learned yet says where the path teaches it, and starts with the item's teaching card.
 */
export const drillBeyondSchema = z.object({ levelCode: levelCodeSchema, unitTitle: z.string() });

/** What `lesson_sessions.state` holds for a drill: one teaching card when beyond, 10 exercises. */
export const drillStateSchema = lessonSessionStateSchema.extend({
  drill: z.literal(true),
  exercises: z.array(sessionExerciseSchema).length(DRILL_EXERCISES),
  beyond: drillBeyondSchema.nullable(),
});
export type DrillState = z.infer<typeof drillStateSchema>;

/** FR-094, FR-050: a started or resumed drill session. */
export const drillSessionSchema = drillStateSchema.extend({
  id: idSchema,
  /** The item drilled; the intro names it. */
  item: itemSchema,
  expiresAt: timestampSchema,
  /** The level of the section that teaches the item: the plugin's teaching cards depend on it. */
  sectionLevel: z.string(),
  plugin: z.string(),
});
export type DrillSession = z.infer<typeof drillSessionSchema>;

/**
 * FR-094: the result of a drill, completed through `POST /lesson-sessions/:id/complete`: drill XP
 * only (owner decision on #76: practising changes no reviews and no path progress).
 */
export const drillCompletionSchema = lessonCompletionSchema
  .omit({ lessonId: true, path: true })
  .extend({ itemKey: stableKeySchema });
export type DrillCompletion = z.infer<typeof drillCompletionSchema>;
