import { z } from 'zod';
import { itemSchema } from './content';
import { DRILL_EXERCISES } from './drill';
import {
  lessonCompletionSchema,
  lessonSessionStateSchema,
  sessionExerciseSchema,
  teachingCardSchema,
} from './lessonSession';
import {
  idParamSchema,
  idSchema,
  levelCodeSchema,
  stableKeySchema,
  timestampSchema,
} from './primitives';
import { stageSchema } from './progress';

/**
 * A learner's own study lists (FR-251, Product Spec section 3, #293): private, per course, holding
 * any items of the course. Practising a list uses only its learned items (owner decision
 * 2026-12-07): no teaching cards, no new review entries, no path progress.
 */

/** FR-251: the most lists a learner keeps per course, and the most items one list holds. */
export const STUDY_LISTS_MAX = 50;
export const STUDY_LIST_ITEMS_MAX = 2000;
/** FR-251: the longest list name, as the database checks it. */
export const STUDY_LIST_NAME_MAX = 60;

export const studyListNameSchema = z.string().trim().min(1).max(STUDY_LIST_NAME_MAX);

/** FR-251: a list as the lists page shows it. Counts are over the list's active items. */
export const studyListSummarySchema = z.object({
  id: idSchema,
  name: studyListNameSchema,
  itemCount: z.number().int().min(0),
  /** Items the learner has review entries for: what practice can use. */
  learnedCount: z.number().int().min(0),
});
export type StudyListSummary = z.infer<typeof studyListSummarySchema>;

/** `GET /study-lists?courseId=`: the learner's lists for one course, by name. */
export const studyListsQuerySchema = z.object({ courseId: z.coerce.number().int().positive() });
export const studyListListSchema = z.object({ lists: z.array(studyListSummarySchema) });
export type StudyListList = z.infer<typeof studyListListSchema>;

/** `POST /study-lists`. */
export const createStudyListRequestSchema = z.object({
  courseId: idSchema,
  name: studyListNameSchema,
});
export type CreateStudyListRequest = z.infer<typeof createStudyListRequestSchema>;

/** `PATCH /study-lists/:id`. */
export const renameStudyListRequestSchema = z.object({ name: studyListNameSchema });
export type RenameStudyListRequest = z.infer<typeof renameStudyListRequestSchema>;

export const studyListIdParamsSchema = z.object({ id: idParamSchema });
export const studyListItemParamsSchema = z.object({ id: idParamSchema, itemKey: stableKeySchema });

/** Where the path first teaches an item: section level, unit and lesson. */
export const studyListTaughtInSchema = z.object({
  levelCode: levelCodeSchema,
  unitTitle: z.string(),
  lessonTitle: z.string(),
});

/** `GET /study-lists/:id`: the list with its active items, oldest added first. */
export const studyListDetailSchema = studyListSummarySchema.extend({
  courseId: idSchema,
  items: z.array(
    z.object({
      item: itemSchema,
      /** FR-102: the learner's lowest facet stage; null when not learned. */
      stage: stageSchema.nullable(),
      /** The learner has review entries for the item, so practice can use it. */
      learned: z.boolean(),
      /** For an item not learned yet: the first published lesson that teaches it; else null. */
      taughtIn: studyListTaughtInSchema.nullable(),
    }),
  ),
});
export type StudyListDetail = z.infer<typeof studyListDetailSchema>;

/**
 * What `lesson_sessions.state` holds for a list practice session: 10 exercises on learned items,
 * no teaching cards, and the item each exercise was made for (its review answer, FR-058).
 */
export const studyListStateSchema = lessonSessionStateSchema.extend({
  studyList: z.literal(true),
  teachingCards: z.array(teachingCardSchema).max(0),
  exercises: z.array(sessionExerciseSchema).length(DRILL_EXERCISES),
  itemIds: z.array(idSchema).length(DRILL_EXERCISES),
  /** The section level of the first item's teaching lesson (FR-141), as for a topic session. */
  sectionLevel: z.string(),
});
export type StudyListState = z.infer<typeof studyListStateSchema>;

/** FR-251, FR-050: `POST /study-lists/:id/practice`, a started or resumed session. */
export const studyListSessionSchema = studyListStateSchema.omit({ itemIds: true }).extend({
  id: idSchema,
  studyListId: idSchema,
  studyListName: studyListNameSchema,
  expiresAt: timestampSchema,
  plugin: z.string(),
});
export type StudyListSession = z.infer<typeof studyListSessionSchema>;

/**
 * FR-251: the result of a list practice session, completed through
 * `POST /lesson-sessions/:id/complete`: drill XP, and answers on due items applied as review
 * answers (FR-058). No path progress.
 */
export const studyListCompletionSchema = lessonCompletionSchema
  .omit({ lessonId: true, path: true })
  .extend({ studyListId: idSchema });
export type StudyListCompletion = z.infer<typeof studyListCompletionSchema>;
