import type { Pool } from 'pg';
import {
  CHALLENGE_RECIPE,
  LESSON_MAX_EXERCISES,
  LESSON_MIN_EXERCISES,
  unitChallengeStateSchema,
} from '@manabi/core';
import type {
  GeneratorContext,
  Item,
  SessionExercise,
  UnitChallengeCompletion,
  UnitChallengeSession,
  UnitChallengeState,
} from '@manabi/core';
import { withTransaction } from '../../db/db';
import type { Queryable } from '../../db/db';
import { AppError } from '../../errors';
import { languagePlugins } from '../../plugins';
import { evaluateAchievements, REVIEW_METRICS } from '../achievements/service';
import type { ScopedUserId } from '../auth/service';
import type { ChallengeSentenceRow } from '../courses/queries';
import { awardChallengeXp, challengePools, getPath, grantEarnedBoosters } from '../courses/service';
import { listStoredReviewExercises } from '../reviews/queries';
import { pinsByOriginal } from '../reviews/service';
import { accuracyOf, gradeAll, reviewDueItems } from './completion';
import type { Finishing } from './completion';
import { fillExercises, questionKey, SESSION_RESUME_HOURS, toItem } from './exercises';
import * as q from './queries';
import type { LessonSessionRow } from './rows';

// A unit's optional challenge (FR-057, FR-058).

/**
 * FR-057, SDD section 6: 10 to 15 exercises from the unit's challenge pool, made like a lesson's
 * by the plugin's sentence generators (`CHALLENGE_RECIPE`) over the unit's items that the pool's
 * sentences use, with the items taught by the end of the unit as distractors (FR-048). Each
 * exercise keeps the item it was made for, for its review answer (FR-058).
 */
async function buildChallengeState(
  db: Queryable,
  unit: q.UnitContextRow,
  pool: readonly ChallengeSentenceRow[],
): Promise<UnitChallengeState> {
  const plugin = languagePlugins.get(unit.plugin);
  const lessons = await q.listUnitLessons(db, unit.id);
  const last = lessons.at(-1);
  const taughtItems = last ? (await q.listTaughtItems(db, last.id)).map(toItem) : [];
  const used = new Set(pool.flatMap((s) => s.item_ids));
  const items = new Map<number, Item>();
  for (const lesson of lessons) {
    for (const row of await q.listLessonItems(db, lesson.id)) {
      if (used.has(row.id)) items.set(row.id, toItem(row));
    }
  }
  // #286: accepting a report from a challenge pins at item level (FR-229); the pin stands in for
  // the generated exercise it is the original of.
  const pins = pinsByOriginal(
    (await listStoredReviewExercises(db, [...items.keys()])).filter((e) => e.origin === 'pinned'),
  );
  // fillExercises keeps the generated objects, so each one is traced back to its item.
  const itemOf = new Map<SessionExercise, number>();
  const generators = Object.fromEntries(
    Object.entries(plugin.generators).map(([type, generate]) => [
      type,
      (item: Item, context: GeneratorContext) => {
        const made = generate(item, context).map(
          (e) => pins.get(questionKey(e as SessionExercise)) ?? e,
        );
        for (const e of made) itemOf.set(e as SessionExercise, item.id);
        return made;
      },
    ]),
  );
  const exercises = fillExercises(
    { ...plugin, generators },
    {
      sectionLevel: unit.level_code,
      taughtItems,
      sentences: await q.listSentencesByIds(
        db,
        pool.map((s) => s.id),
      ),
    },
    [...items.values()],
    [],
    CHALLENGE_RECIPE,
    LESSON_MIN_EXERCISES,
    LESSON_MAX_EXERCISES,
    true,
    new Set(),
  );
  // shortcut: the path offers a challenge by pool size, so a pool whose sentences make too few
  // exercises shows the node and then answers 409; build on the path too if that happens in content.
  if (exercises.length < LESSON_MIN_EXERCISES) {
    throw new AppError('conflict', 'This unit does not have enough exercises for a challenge yet', {
      exercises: exercises.length,
      required: LESSON_MIN_EXERCISES,
    });
  }
  return unitChallengeStateSchema.parse({
    challenge: true,
    exercises,
    itemIds: exercises.map((e) => itemOf.get(e)!),
  });
}

/** FR-057: a unit challenge session (its state is marked `challenge`; a test-out's is not). */
export const isChallenge = (session: LessonSessionRow) =>
  session.unit_id !== null && Object.hasOwn(session.state, 'challenge');

/**
 * FR-057, FR-050: the learner's unexpired challenge session for the unit, or a new one. Only a
 * unit the path offers a challenge for (completed, with enough challenging sentences) can start
 * one; the challenge is never required for anything, so starting it changes no progress.
 */
export async function startChallenge(
  db: Pool,
  userId: ScopedUserId,
  unitId: number,
  challengeMinSentences: number,
): Promise<UnitChallengeSession> {
  const unit = await q.findUnit(db, unitId);
  if (!unit) throw new AppError('not_found', 'Unit not found');
  const path = await getPath(db, userId, unit.course_id, false, challengeMinSentences);
  const pathUnit = path.sections.flatMap((s) => s.units).find((u) => u.id === unitId);
  if (!pathUnit) throw new AppError('not_found', 'Unit not found');
  if (!pathUnit.challengeAvailable) {
    throw new AppError('conflict', 'This unit offers no challenge');
  }
  if (!(await q.isEnrolled(db, userId, unit.course_id))) {
    throw new AppError('conflict', 'Not enrolled in this course');
  }

  const row = await withTransaction(db, async (client) => {
    await q.lockUnitSessions(client, userId, unitId);
    const resumed = await q.resumeOpenUnitSession(
      client,
      userId,
      unitId,
      true,
      SESSION_RESUME_HOURS,
    );
    if (resumed) return resumed;
    // Only this unit's pool is needed, so only it counts as completed here.
    const units = path.sections.flatMap((s) =>
      s.units.map((u) => ({
        id: u.id,
        levelCode: s.levelCode,
        lessonIds: u.lessons.map((l) => l.id),
        completed: u.id === unitId,
      })),
    );
    const pool = (await challengePools(client, unit.course_id, units)).get(unitId) ?? [];
    return q.insertUnitSession(
      client,
      userId,
      unitId,
      await buildChallengeState(client, unit, pool),
      SESSION_RESUME_HOURS,
    );
  });
  const state = unitChallengeStateSchema.parse(row.state);
  return {
    id: row.id,
    challenge: true,
    unitId,
    unitTitle: unit.title,
    expiresAt: row.expires_at.toISOString(),
    sectionLevel: unit.level_code,
    plugin: unit.plugin,
    exercises: state.exercises,
    answers: state.answers,
  };
}

/**
 * FR-058, NFR-20: completes a unit challenge inside `completeSession`'s transaction: re-graded
 * like a lesson, 1.5 times a lesson's XP, and answers on the learner's due items applied as review
 * answers. It writes no lesson progress or unit completion, so unlocking never depends on it.
 */
export async function completeChallenge(
  finishing: Finishing,
  challengeMinSentences: number,
): Promise<UnitChallengeCompletion> {
  const { client, userId, session, body } = finishing;
  const unit = await q.findUnit(client, session.unit_id!);
  if (!unit) throw new AppError('not_found', 'Unit not found');
  const { exercises, itemIds } = unitChallengeStateSchema.parse(session.state);
  const plugin = languagePlugins.get(unit.plugin);
  const graded = gradeAll(exercises, body.responses, plugin);
  const accuracy = accuracyOf(graded);

  const xp = await awardChallengeXp(client, {
    userId,
    courseId: unit.course_id,
    unitId: unit.id,
    accuracy,
  });
  await reviewDueItems(finishing, { exercises, itemIds, graded, plugin });
  await q.deleteSession(client, session.id);
  // FR-169: a challenge is not a lesson or a unit; only its XP can reach the daily goal or streak.
  await grantEarnedBoosters(client, userId, xp.xpEarned, []);
  // FR-165: a challenge changes what a review does (answers, stages) plus XP; last, as above.
  const achievements = await evaluateAchievements(client, userId, REVIEW_METRICS, unit.course_id);
  return {
    unitId: unit.id,
    accuracy,
    ...xp,
    path: await getPath(client, userId, unit.course_id, false, challengeMinSentences),
    achievements,
  };
}
