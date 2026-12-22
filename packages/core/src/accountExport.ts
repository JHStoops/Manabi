import { z } from 'zod';
import { emailSchema, roleSchema, timeZoneSchema, usernameSchema } from './account';
import {
  localDateSchema,
  nonEmptyTextSchema,
  stableKeySchema,
  timestampSchema,
  typeIdSchema,
} from './primitives';
import { stageSchema } from './progress';
import { learnerSettingsSchema } from './settings';

/**
 * FR-008, DR-10: `GET /me/export`, a learner's data as one JSON document. Rows name courses,
 * lessons and items by stable key, never by database id. Documented in docs/export-format.md;
 * a change here bumps `version` and updates that file.
 */
export const accountExportSchema = z
  .object({
    format: z.literal('manabi-export'),
    version: z.literal(4),
    exportedAt: timestampSchema,
    profile: z
      .object({
        username: usernameSchema,
        displayName: nonEmptyTextSchema,
        email: emailSchema.nullable(),
        role: roleSchema,
        timeZone: timeZoneSchema,
        createdAt: timestampSchema,
      })
      .strict(),
    settings: learnerSettingsSchema,
    courses: z.array(
      z
        .object({
          course: stableKeySchema,
          startedAt: timestampSchema,
          totalXp: z.number().int().min(0),
          level: z.number().int().min(1),
        })
        .strict(),
    ),
    lessonProgress: z.array(
      z
        .object({
          lesson: stableKeySchema,
          completedAt: timestampSchema,
          bestAccuracy: z.number().int().min(0).max(100),
          timesCompleted: z.number().int().min(1),
        })
        .strict(),
    ),
    /** FR-257: lessons with some, but not all, of their rounds done. */
    lessonRounds: z.array(
      z
        .object({
          lesson: stableKeySchema,
          roundsDone: z.number().int().min(1),
          updatedAt: timestampSchema,
        })
        .strict(),
    ),
    itemStages: z.array(
      z
        .object({
          item: stableKeySchema,
          facet: typeIdSchema,
          stage: stageSchema,
          dueAt: timestampSchema.nullable(),
          lastReviewedAt: timestampSchema.nullable(),
          correctCount: z.number().int().min(0),
          wrongCount: z.number().int().min(0),
        })
        .strict(),
    ),
    xpHistory: z.array(
      z
        .object({
          course: stableKeySchema,
          amount: z.number().int(),
          baseAmount: z.number().int(),
          multiplier: z.number(),
          reason: z.string(),
          earnedAt: timestampSchema,
          localDate: localDateSchema,
        })
        .strict(),
    ),
    notes: z.array(
      z.object({ item: stableKeySchema, body: z.string(), updatedAt: timestampSchema }).strict(),
    ),
    /** FR-250 (version 2): the learner's study lists and the keys of their items. */
    studyLists: z.array(
      z
        .object({
          course: stableKeySchema,
          name: nonEmptyTextSchema,
          createdAt: timestampSchema,
          items: z.array(stableKeySchema),
        })
        .strict(),
    ),
    /** FR-253 (version 3): how far the learner has read each story, in sentences. */
    storyProgress: z.array(
      z
        .object({
          story: stableKeySchema,
          position: z.number().int().min(0),
          updatedAt: timestampSchema,
        })
        .strict(),
    ),
  })
  .strict();
export type AccountExport = z.infer<typeof accountExportSchema>;
