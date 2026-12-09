import { z } from 'zod';
import { itemSchema } from './content';
import { STORY_MAX_QUESTIONS, storyCreditSchema } from './contentPack';
import { drillBeyondSchema } from './drill';
import {
  lessonCompletionSchema,
  lessonSessionStateSchema,
  sessionExerciseSchema,
} from './lessonSession';
import {
  idSchema,
  levelCodeSchema,
  nonEmptyTextSchema,
  stableKeySchema,
  timestampSchema,
} from './primitives';
import { tileSchema } from './sentence';

/**
 * Graded short stories for reading practice (FR-253, Product Spec section 3, #296). Stories come
 * from the content pack. Nothing is locked (owner decision on #296): a story whose recommended
 * unit the learner has not finished says so in a dismissible note. Reading never adds review
 * entries or path progress; the reading position is kept on the server.
 */

/** FR-253: a story as the Stories list shows it. */
export const storySummarySchema = z.object({
  key: stableKeySchema,
  courseId: idSchema,
  title: nonEmptyTextSchema,
  icon: nonEmptyTextSchema.nullable(),
  /** The level of the section of the story's recommended unit. */
  levelCode: levelCodeSchema,
  /** Where the path recommends the story, when the learner has not finished that unit. */
  beyond: drillBeyondSchema.nullable(),
  sentenceCount: z.number().int().min(1),
  /** The furthest sentence count the learner has read; `sentenceCount` when finished. */
  position: z.number().int().min(0),
  questionCount: z.number().int().min(0).max(STORY_MAX_QUESTIONS),
  /** FR-230: shown on the About page. */
  credit: storyCreditSchema,
});
export type StorySummary = z.infer<typeof storySummarySchema>;

/** `GET /stories`: the stories of the learner's enrolled courses, in path order. */
export const storyListSchema = z.object({ stories: z.array(storySummarySchema) });
export type StoryList = z.infer<typeof storyListSchema>;

export const storyKeyParamsSchema = z.object({ key: stableKeySchema });

/** One sentence of a story: its id for its clip (FR-130), and its tiles for FR-093 and FR-140. */
export const storySentenceSchema = z.object({
  id: idSchema,
  text: nonEmptyTextSchema,
  translation: nonEmptyTextSchema,
  tiles: z.array(tileSchema),
});
export type StorySentence = z.infer<typeof storySentenceSchema>;

/** `GET /stories/:key`: the story's paragraphs of sentences, in reading order. */
export const storyDetailSchema = storySummarySchema.extend({
  /** The course's language plugin code, for annotation, tap-to-define and the device voice. */
  plugin: z.string(),
  paragraphs: z.array(z.array(storySentenceSchema).min(1)),
  /** FR-140: the learner's items at stage 4 or above among the story's tiles ("learned" furigana). */
  learnedItems: z.array(itemSchema),
});
export type StoryDetail = z.infer<typeof storyDetailSchema>;

/**
 * `PUT /stories/:key/progress`: the number of sentences read. The server keeps the furthest, at
 * most the story's sentence count.
 */
export const storyProgressRequestSchema = z.object({ position: z.number().int().min(0) }).strict();
export type StoryProgressRequest = z.infer<typeof storyProgressRequestSchema>;
export const storyProgressSchema = z.object({ position: z.number().int().min(0) });
export type StoryProgress = z.infer<typeof storyProgressSchema>;

/**
 * What `lesson_sessions.state` holds for a story's comprehension questions: one choice exercise
 * (EX-01) per question, options shuffled when the session is built. No teaching cards.
 */
export const storyStateSchema = lessonSessionStateSchema.extend({
  story: z.literal(true),
  exercises: z.array(sessionExerciseSchema).min(1).max(STORY_MAX_QUESTIONS),
});
export type StoryState = z.infer<typeof storyStateSchema>;

/** FR-253, FR-050: `POST /stories/:key/session`, a started or resumed question session. */
export const storySessionSchema = storyStateSchema.extend({
  id: idSchema,
  storyKey: stableKeySchema,
  storyTitle: nonEmptyTextSchema,
  expiresAt: timestampSchema,
  plugin: z.string(),
});
export type StorySession = z.infer<typeof storySessionSchema>;

/**
 * FR-253: the result of a story's questions, completed through `POST /lesson-sessions/:id/complete`:
 * drill XP only, no review answers and no path progress.
 */
export const storyCompletionSchema = lessonCompletionSchema
  .omit({ lessonId: true, path: true })
  .extend({ storyKey: stableKeySchema });
export type StoryCompletion = z.infer<typeof storyCompletionSchema>;
