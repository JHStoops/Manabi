import { createHash } from 'node:crypto';
import type { Pool } from 'pg';
import {
  DRAW_MEMORY_TYPE,
  DRAWING_EXERCISE_TYPES,
  drawMemoryPayloadSchema,
  gradeResponse,
  levelForXp,
  LISTENING_EXERCISE_TYPES,
  SecondAttemptError,
  sessionAnswersSchema,
  sessionExerciseSchema,
  z,
} from '@manabi/core';
import type {
  CompletionResponse,
  LanguagePlugin,
  LessonCompletionRequest,
  SessionExercise,
} from '@manabi/core';
import { withTransaction } from '../../db/db';
import type { Queryable } from '../../db/db';
import { AppError } from '../../errors';
import { languagePlugins } from '../../plugins';
import { evaluateAchievements, REVIEW_METRICS } from '../achievements/service';
import type { ScopedUserId } from '../auth/service';
import { findCourse, lockEnrollmentForAward } from '../courses/queries';
import { awardXp, grantEarnedBoosters } from '../courses/service';
import type { XpAward } from '../courses/service';
import { applyReviewAnswers } from '../reviews/service';
import { stableJson, toItem } from './exercises';
import * as q from './queries';
import type { LessonSessionRow } from './rows';

// What finishing any session shares: grading, idempotency, and what practice earns (FR-051 to
// FR-053, FR-058, FR-094, NFR-20).

/**
 * FR-165: the characters drawn from memory (EX-12) in a completed session. A draw-from-memory
 * answer is only reported once every stroke is right, so each one counts; a skipped one (graded
 * null, FR-074) was not drawn.
 */
export function drawnItemKeys(
  exercises: readonly SessionExercise[],
  graded: readonly (boolean | null)[],
): string[] {
  return exercises
    .filter((e, i) => e.type === DRAW_MEMORY_TYPE && graded[i] !== null)
    .map((e) => drawMemoryPayloadSchema.parse(e.payload).itemKey);
}

/**
 * FR-053, FR-134: the whole percentage of answered exercises the shared grader counts right
 * (near-misses count). Skipped listening and drawing exercises are left out; with
 * none answered it is 0.
 */
export function accuracyOf(graded: readonly (boolean | null)[]): number {
  const answered = graded.filter((g) => g !== null);
  return answered.length === 0
    ? 0
    : Math.round((100 * answered.filter(Boolean).length) / answered.length);
}

/**
 * FR-169, #409: a drill-XP session with nothing answered (every exercise skipped) earns no XP and
 * records no streak day; it still returns the learner's current total and level (read-only lock).
 */
async function awardDrillXp(
  client: Queryable,
  graded: readonly (boolean | null)[],
  award: { userId: number; courseId: number; refId: number | null },
): Promise<XpAward> {
  if (graded.some((g) => g !== null)) return awardXp(client, { ...award, reason: 'drill' });
  const enrollment = await lockEnrollmentForAward(client, award.userId, award.courseId, new Date());
  if (!enrollment) throw new AppError('conflict', 'Not enrolled in this course');
  return {
    xpEarned: 0,
    totalXp: enrollment.total_xp,
    level: levelForXp(enrollment.total_xp),
  };
}

/** A session being finished: whose it is, its row (locked) and the answers to grade. */
export interface Finishing {
  client: Queryable;
  userId: ScopedUserId;
  session: LessonSessionRow;
  body: LessonCompletionRequest;
  srsIntervalHours: readonly number[];
}

/**
 * FR-058: applies the answers as review answers to the items they ask, `itemIds` by exercise. Only
 * due facets count (`applyReviewAnswers`), so a word with no review entries is untouched.
 */
export async function reviewDueItems(
  { client, userId, srsIntervalHours }: Finishing,
  asked: {
    exercises: SessionExercise[];
    itemIds: number[];
    graded: readonly (boolean | null)[];
    plugin: LanguagePlugin;
  },
) {
  const { exercises, itemIds, graded, plugin } = asked;
  const items = new Map((await q.listItemsByIds(client, itemIds)).map((r) => [r.id, toItem(r)]));
  await applyReviewAnswers(
    client,
    userId,
    exercises.flatMap((exercise, i) => {
      const item = items.get(itemIds[i]!);
      const correct = graded[i]!;
      return item && correct !== null ? [{ item, exercise, correct }] : [];
    }),
    plugin,
    srsIntervalHours,
  );
}

/**
 * Finishes a practice session (any session that is no lesson, test-out or challenge): re-grades it,
 * awards drill XP (FR-094) and uses it up. With `itemIds`, the item each exercise asks, the answers
 * on due facets are applied as review answers (FR-058).
 */
export async function finishPractice(
  finishing: Finishing,
  practice: {
    courseId: number;
    plugin: LanguagePlugin;
    exercises: SessionExercise[];
    itemIds?: number[];
    /** What the XP is recorded for, when it is one item. */
    refId?: number;
  },
) {
  const { client, userId, session, body } = finishing;
  const { courseId, plugin, exercises, itemIds, refId = null } = practice;
  const graded = gradeAll(exercises, body.responses, plugin);
  const accuracy = accuracyOf(graded);
  const xp = await awardDrillXp(client, graded, { userId, courseId, refId });
  if (itemIds) await reviewDueItems(finishing, { exercises, itemIds, graded, plugin });
  await q.deleteSession(client, session.id);
  // FR-169: not a lesson or a unit; only its XP can reach the daily goal or streak.
  await grantEarnedBoosters(client, userId, xp.xpEarned, []);
  // FR-165: last, so the metrics see the writes; without review answers only XP changed.
  const achievements = await evaluateAchievements(
    client,
    userId,
    itemIds ? REVIEW_METRICS : ['streak_days', 'xp_in_week'],
    courseId,
  );
  return { accuracy, ...xp, achievements };
}

/** The course a practice session names, and its plugin. */
export async function practisedCourse({ client, session }: Finishing) {
  const course = await findCourse(client, session.course_id!);
  if (!course) throw new AppError('not_found', 'Course not found');
  return { courseId: course.id, plugin: languagePlugins.forCourse(course) };
}

/**
 * FR-053: whether the shared grader counts each response right (near-misses count); null for a
 * skipped listening (FR-134, FR-135) or drawing (FR-074) exercise, which counts neither way.
 */
export function gradeAll(
  exercises: SessionExercise[],
  responses: CompletionResponse[],
  plugin: LanguagePlugin,
): (boolean | null)[] {
  if (responses.length !== exercises.length) {
    throw new AppError('validation_failed', 'Send one response per exercise', [
      { location: 'body', path: ['responses'], message: `Expected ${exercises.length} responses` },
    ]);
  }
  return exercises.map((exercise, i) => {
    const response = responses[i]!;
    if ('skipped' in response) {
      if (
        LISTENING_EXERCISE_TYPES.includes(exercise.type) ||
        DRAWING_EXERCISE_TYPES.includes(exercise.type)
      )
        return null;
      throw new AppError(
        'validation_failed',
        'Only listening and drawing exercises can be skipped',
        [{ location: 'body', path: ['responses', i], message: 'Not an exercise to skip' }],
      );
    }
    try {
      return gradeResponse(exercise, response, plugin).result !== 'wrong';
    } catch (err) {
      // A malformed payload or answer, or a second attempt that was not allowed; anything else
      // the grader or plugin throws is a server fault (500).
      if (!(err instanceof z.ZodError || err instanceof SecondAttemptError)) throw err;
      throw new AppError('validation_failed', 'A response is not a valid answer', [
        { location: 'body', path: ['responses', i], message: 'Not a valid answer' },
      ]);
    }
  });
}

/**
 * FR-052, NFR-20: runs a completion in one transaction. With an Idempotency-Key, a repeat of the
 * same request gets the first response and changes nothing; the key is saved with the result.
 * Review answers use it too (#369).
 */
export function completeOnce<T extends object>(
  db: Pool,
  userId: ScopedUserId,
  idempotencyKey: string | undefined,
  request: unknown,
  parse: (saved: unknown) => T,
  complete: (client: Queryable) => Promise<T>,
): Promise<T> {
  const requestHash = createHash('sha256').update(stableJson(request)).digest('hex');
  return withTransaction(db, async (client) => {
    if (idempotencyKey !== undefined) {
      await q.lockIdempotencyKey(client, userId, idempotencyKey);
      const saved = await q.findIdempotencyKey(client, userId, idempotencyKey);
      if (saved) {
        if (saved.request_hash !== requestHash) {
          throw new AppError(
            'idempotency_conflict',
            'This Idempotency-Key was already used for a different request',
          );
        }
        return parse(saved.response);
      }
    }
    const result = await complete(client);
    if (idempotencyKey !== undefined) {
      await q.insertIdempotencyKey(client, userId, idempotencyKey, requestHash, result);
    }
    return result;
  });
}

/** What every session's state holds, whatever its kind. */
export const answeredStateSchema = z.object({
  exercises: z.array(sessionExerciseSchema),
  answers: sessionAnswersSchema.optional(),
});

/** FR-260, FR-262: the responses to grade: an answer saved while playing is the one that counts. */
export function withSavedAnswers<T extends { responses: CompletionResponse[] }>(
  session: LessonSessionRow | null,
  body: T,
): T {
  const answers = session && answeredStateSchema.parse(session.state).answers;
  if (!answers) return body;
  return { ...body, responses: body.responses.map((r, i) => answers[i] ?? r) };
}
