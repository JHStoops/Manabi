import { z } from 'zod';
import { DRILL_EXERCISES, drillBeyondSchema } from './drill';
import {
  lessonCompletionSchema,
  lessonSessionStateSchema,
  sessionExerciseSchema,
} from './lessonSession';
import { idSchema, idParamSchema, nonEmptyTextSchema, timestampSchema } from './primitives';

/**
 * Language-specific practice modes (FR-246, Product Spec section 6, #290). The course's language
 * plugin lists them (`LanguagePlugin.practiceModes`); core, api and web never name one. Nothing is
 * locked: a mode beyond the learner's path says where the path recommends it.
 */

/** A mode id as the plugin gives it: no whitespace or slashes, so it fits a URL path. */
export const practiceModeIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

/** FR-246: one mode in the list; `title` and `description` are the plugin's text as given. */
export const practiceModeSchema = z.object({
  id: practiceModeIdSchema,
  title: nonEmptyTextSchema,
  description: z.string(),
  /** Where the path recommends the mode, when the learner has not reached it; null otherwise. */
  beyond: drillBeyondSchema.nullable(),
});
export type PracticeModeEntry = z.infer<typeof practiceModeSchema>;

/** `GET /courses/:id/practice-modes`, in the plugin's menu order. */
export const practiceModeListSchema = z.object({ modes: z.array(practiceModeSchema) });
export type PracticeModeList = z.infer<typeof practiceModeListSchema>;

/** `/courses/:id/practice-modes/:mode/...`. */
export const practiceModeParamsSchema = z.object({ id: idParamSchema, mode: practiceModeIdSchema });

/**
 * FR-041: a teaching card the plugin made (`TeachingCardFields`, shown as given), before the first
 * exercise. Not an item card: a practice mode teaches no path item.
 */
export const practiceModeCardSchema = z.object({
  term: nonEmptyTextSchema,
  reading: z.string().nullable(),
  meaning: z.string().nullable(),
  spoken: z.string(),
  before: z.literal(0).default(0),
});
export type PracticeModeCard = z.infer<typeof practiceModeCardSchema>;

/**
 * What `lesson_sessions.state` holds for a practice mode session: 10 exercises the plugin made,
 * graded from their payloads alone. `teachingCards` are the plugin's cards when `beyond` is set
 * (FR-041), else empty.
 */
export const practiceModeStateSchema = lessonSessionStateSchema.extend({
  practiceMode: z.literal(true),
  teachingCards: z.array(practiceModeCardSchema),
  exercises: z.array(sessionExerciseSchema).length(DRILL_EXERCISES),
  beyond: drillBeyondSchema.nullable(),
});
export type PracticeModeState = z.infer<typeof practiceModeStateSchema>;

/** FR-246, FR-050: `POST /courses/:id/practice-modes/:mode/session`, started or resumed. */
export const practiceModeSessionSchema = practiceModeStateSchema.extend({
  id: idSchema,
  courseId: idSchema,
  modeId: practiceModeIdSchema,
  modeTitle: nonEmptyTextSchema,
  expiresAt: timestampSchema,
  plugin: z.string(),
});
export type PracticeModeSession = z.infer<typeof practiceModeSessionSchema>;

/**
 * FR-246: the result of a practice mode session, completed through
 * `POST /lesson-sessions/:id/complete`: drill XP only, no review answers and no path progress.
 */
export const practiceModeCompletionSchema = lessonCompletionSchema
  .omit({ lessonId: true, path: true })
  .extend({ modeId: practiceModeIdSchema });
export type PracticeModeCompletion = z.infer<typeof practiceModeCompletionSchema>;
