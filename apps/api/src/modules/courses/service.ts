import type { Pool } from 'pg';
import {
  XP_RULES,
  boostedXp,
  grantBoosters,
  learnerSettingsSchema,
  lessonStates,
  lessonXpReasons,
  levelForXp,
  unitChallengePool,
  unitChallengeXp,
} from '@manabi/core';
import type {
  BoosterTrigger,
  Course,
  CourseList,
  CourseListEntry,
  CoursePath,
  XpReason,
} from '@manabi/core';
import type { Queryable } from '../../db/db';
import { withTransaction } from '../../db/db';
import { AppError } from '../../errors';
import type { CourseRow } from '../content/rows';
import type { AuthContext, ScopedUserId } from '../auth/service';
import { dayBoosterTriggers, lockUserStats, recordXpForStreak } from '../stats/service';
import * as q from './queries';

// Courses, enrollment and the learning path (FR-020 to FR-023). Every query is scoped to the
// caller's own user id, so a learner only ever sees their own progress (NFR-14).

function toCourse(row: CourseRow): Course {
  return {
    id: row.id,
    key: row.key,
    targetLang: row.target_lang,
    baseLang: row.base_lang,
    plugin: row.plugin,
    title: row.title,
    status: row.status,
  };
}

/** FR-023: published courses (admins also see drafts, marked by status), marking the caller's enrollments and active course. */
export async function listCourses(db: Pool, auth: AuthContext): Promise<CourseList> {
  const { activeCourseId } = learnerSettingsSchema.parse(auth.user.settings);
  const rows = await q.listCourses(db, auth.userId, auth.user.role === 'admin');
  return {
    courses: rows.map((row) => ({
      ...toCourse(row),
      enrolled: row.enrolled,
      active: row.id === activeCourseId,
    })),
  };
}

/** FR-023: enrolls the caller (once) and makes the course their active one. */
export async function enroll(
  db: Pool,
  userId: ScopedUserId,
  courseId: number,
): Promise<CourseListEntry> {
  const course = await q.findCourse(db, courseId);
  if (!course || course.status !== 'published') {
    throw new AppError('not_found', 'Course not found');
  }
  await withTransaction(db, async (client) => {
    await q.insertEnrollment(client, userId, courseId);
    await q.setActiveCourse(client, userId, courseId);
  });
  return { ...toCourse(course), enrolled: true, active: true };
}

/**
 * FR-020 to FR-022: the course path with the caller's lesson states. FR-057: a completed unit
 * offers its challenge when its pool has at least `challengeMinSentences` sentences.
 */
export async function getPath(
  db: Queryable,
  userId: ScopedUserId,
  courseId: number,
  preview: boolean,
  challengeMinSentences: number,
): Promise<CoursePath> {
  const course = await q.findCourse(db, courseId);
  if (!course || (course.status !== 'published' && !preview)) {
    throw new AppError('not_found', 'Course not found');
  }
  const rows = await q.listPathRows(db, courseId, userId, preview);

  const units: q.PathRow[][] = [];
  for (const row of rows) {
    const unit = units.at(-1);
    if (unit?.[0]!.unit_id === row.unit_id) unit.push(row);
    else units.push([row]);
  }
  const states = lessonStates(
    units.map((lessons) => ({
      testedOut: lessons[0]!.unit_tested_out,
      completed: lessons[0]!.unit_completed,
      lessons: lessons.map((l) => ({ completed: l.completed })),
    })),
  );

  const pools = await challengePools(
    db,
    courseId,
    units.map((lessons) => ({
      id: lessons[0]!.unit_id,
      levelCode: lessons[0]!.level_code,
      lessonIds: lessons.map((l) => l.lesson_id),
      completed: lessons[0]!.unit_completed,
    })),
  );
  const challenged = pools.size > 0 ? await q.listChallengedUnitIds(db, userId, courseId) : null;

  const sections: CoursePath['sections'] = [];
  units.forEach((lessons, k) => {
    const first = lessons[0]!;
    if (sections.at(-1)?.id !== first.section_id) {
      sections.push({
        id: first.section_id,
        key: first.section_key,
        title: first.section_title,
        levelCode: first.level_code,
        testOutAvailable: false,
        units: [],
      });
    }
    sections.at(-1)!.units.push({
      id: first.unit_id,
      key: first.unit_key,
      title: first.unit_title,
      status: first.unit_status,
      // FR-024: open (its first lesson is not locked), not finished, and a lesson still to do.
      testOutAvailable:
        !first.unit_completed &&
        states[k]![0] !== 'locked' &&
        states[k]!.some((state) => state !== 'completed'),
      challengeAvailable: (pools.get(first.unit_id)?.length ?? 0) >= challengeMinSentences,
      challengeCompleted: challenged?.has(first.unit_id) ?? false,
      lessons: lessons.map((l, i) => ({
        id: l.lesson_id,
        key: l.lesson_key,
        type: l.lesson_type,
        title: l.lesson_title,
        status: l.lesson_status,
        state: states[k]![i]!,
        // FR-257: a completed lesson has done them all, also when the pack added rounds since; an
        // open one still has a round to play, also when the pack took some away.
        rounds: l.rounds,
        roundsDone: l.completed ? l.rounds : Math.min(l.rounds_done, l.rounds - 1),
      })),
    });
  });
  // FR-259: the section is open where its first unit still to finish is, and has another after it.
  // One unit left has its own test-out.
  const finished = new Set(units.filter((u) => u[0]!.unit_completed).map((u) => u[0]!.unit_id));
  for (const section of sections) {
    const left = section.units.filter((u) => !finished.has(u.id));
    section.testOutAvailable = left.length > 1 && left[0]!.lessons[0]!.state !== 'locked';
  }
  return { course: toCourse(course), sections };
}

/** A path unit, in path order, as `challengePools` reads it. */
export interface ChallengeUnit {
  id: number;
  levelCode: string;
  lessonIds: readonly number[];
  completed: boolean;
}

/**
 * FR-057: the challenge pool of every completed unit among `units` (the path's units in order),
 * by unit id. The items taught by the end of a unit are those of its lessons and every earlier
 * one on the path. Nothing is read when no unit is completed.
 */
export async function challengePools(
  db: Queryable,
  courseId: number,
  units: readonly ChallengeUnit[],
): Promise<Map<number, q.ChallengeSentenceRow[]>> {
  const pools = new Map<number, q.ChallengeSentenceRow[]>();
  if (!units.some((u) => u.completed)) return pools;
  const levels = await q.listCourseLevels(db, courseId);
  const candidates = (await q.listChallengeSentences(db, courseId)).map((row) => ({
    row,
    itemIds: row.item_ids,
    vocabLevelCode: row.vocab_level_code,
    grammarLevelCode: row.grammar_level_code,
    challengeOverride: row.challenge_override,
  }));
  const itemsOf = new Map<number, number[]>();
  const lessonIds = units.flatMap((u) => u.lessonIds);
  for (const link of await q.listLessonItemIds(db, lessonIds)) {
    itemsOf.set(link.lesson_id, [...(itemsOf.get(link.lesson_id) ?? []), link.item_id]);
  }
  const taughtItemIds = new Set<number>();
  for (const unit of units) {
    const unitItemIds = new Set(unit.lessonIds.flatMap((id) => itemsOf.get(id) ?? []));
    for (const id of unitItemIds) taughtItemIds.add(id);
    if (!unit.completed) continue;
    const pool = unitChallengePool(candidates, {
      levels,
      sectionLevel: unit.levelCode,
      unitItemIds,
      taughtItemIds,
    });
    pools.set(
      unit.id,
      pool.map((c) => c.row),
    );
  }
  return pools;
}

/** The learner's course XP after an award (FR-162), for the results screen. */
export interface XpAward {
  /** XP earned by this award (or these awards). */
  xpEarned: number;
  totalXp: number;
  level: number;
}

/**
 * Issue #359: a learner's progress transactions lock the course enrollment first, then
 * user_stats, then item_progress rows. The enrollment lock always comes first, so it serializes
 * a learner's progress transactions in one course; items belong to one course, so transactions
 * in different courses share only user_stats, which none of them holds while waiting on another
 * course's rows. The award paths (awardXp, recordXpForStreak, the booster step) take enrollment
 * and user_stats in that order; recordTestOut takes both up front, since a pass on a finished
 * unit awards nothing yet writes item_progress before the booster step. A review answer, which
 * writes item_progress before it awards XP or runs the booster step, calls this first. Not
 * enrolled: only user_stats is locked, and the award itself then fails as usual.
 *
 * Trade-off (review of #359): a dataset import that edits items (syncEditedItemFacets) holds
 * their item_progress rows until it commits. A review answer on such an item waits for it, as
 * it did before, but now holds the enrollment and user_stats while it waits, so the learner's
 * other completions queue behind it too. Imports are rare and admin-started, the wait ends when
 * the import commits, and a lock_timeout would instead fail the answer and make the learner redo
 * it, so no timeout is set. Revisit if imports ever run during busy study hours.
 */
export async function lockForProgress(
  db: Queryable,
  userId: number,
  courseId: number,
  at: Date = new Date(),
): Promise<void> {
  await q.lockEnrollmentForAward(db, userId, courseId, at);
  await lockUserStats(db, userId);
}

/**
 * FR-160, FR-162, FR-170, DR-05: appends one award, multiplied by any active booster, to the ledger and updates the enrollment's cached total
 * and level. Runs inside the caller's progress transaction (`db` is its client), so the award
 * commits or rolls back with the rest. The learner must be enrolled in the course.
 */
export async function awardXp(
  db: Queryable,
  award: { userId: number; courseId: number; refId: number | null; at?: Date } & (
    | { reason: XpReason }
    // FR-058: a challenge award's amount is a scaled lesson amount (`unitChallengeXp`).
    | { reason: 'unit_challenge'; baseAmount: number }
  ),
): Promise<XpAward> {
  const { userId, courseId, reason, refId } = award;
  const at = award.at ?? new Date();
  const enrollment = await q.lockEnrollmentForAward(db, userId, courseId, at);
  if (!enrollment) throw new AppError('conflict', 'Not enrolled in this course');
  const baseAmount = award.reason === 'unit_challenge' ? award.baseAmount : XP_RULES[award.reason];
  // FR-170: the booster active at the award's moment multiplies it; base and multiplier are kept.
  const booster = await q.findActiveBooster(db, userId, at);
  const multiplier = booster ? Number(booster.multiplier) : 1;
  const amount = boostedXp(baseAmount, multiplier);
  await q.insertXpEvent(db, {
    userId,
    courseId,
    baseAmount,
    multiplier,
    amount,
    reason,
    refId,
    earnedAt: at,
    localDate: enrollment.local_date,
  });
  // FR-163, FR-164: the day may now count toward the learner's streak.
  await recordXpForStreak(db, userId, enrollment.local_date);
  const totalXp = enrollment.total_xp + amount;
  const level = levelForXp(totalXp);
  await q.setEnrollmentXp(db, userId, courseId, totalXp, level);
  return { xpEarned: amount, totalXp, level };
}

/**
 * FR-169, SDD section 7: the booster step after a progress transaction's writes, inside it.
 * `triggers` are the ones the caller saw fire; the daily goal and a 7th streak day are found
 * from `xpEarned`, the transaction's XP. At most one booster is active (`grantBoosters`).
 */
export async function grantEarnedBoosters(
  db: Queryable,
  userId: number,
  xpEarned: number,
  triggers: readonly BoosterTrigger[],
  now = new Date(),
): Promise<void> {
  const all = [...triggers, ...(await dayBoosterTriggers(db, userId, xpEarned))];
  if (all.length === 0) return;
  const row = await q.findRunningBooster(db, userId, now);
  // `now` was taken before the user_stats lock: a booster another transaction started since (or
  // in the same millisecond) is replaced just after its start, never overlapping it.
  const at = row && row.started_at >= now ? new Date(row.started_at.getTime() + 1) : now;
  const active = row && {
    multiplier: Number(row.multiplier),
    reason: row.reason,
    startedAt: row.started_at,
    endsAt: row.ends_at,
  };
  const next = grantBoosters(active, all, at)!;
  if (row && next.startedAt === row.started_at) return q.setBoosterEnd(db, row.id, next.endsAt);
  // A higher booster replaces the running one: that one ends now, so the two never overlap.
  if (row) await q.setBoosterEnd(db, row.id, at);
  await q.insertBooster(db, { userId, ...next });
}

/**
 * FR-055, FR-160: XP for completing a lesson. The first completion earns new-lesson XP (plus the
 * accuracy bonus at 90% or better before the retry round); every later one earns replay XP. A
 * unit_review lesson's first completion earns `unit_review` XP instead, with no bonus (FR-160).
 * Which one is decided from the ledger, so it does not depend on when the caller writes
 * lesson_progress. Called inside the lesson-completion transaction (#37). `accuracy` is a whole
 * percentage, 0 to 100 (not a fraction), measured before the retry round.
 */
export async function awardLessonXp(
  db: Queryable,
  userId: number,
  lessonId: number,
  accuracy: number,
  lessonType: string,
  at?: Date,
): Promise<XpAward> {
  const courseId = await q.findLessonCourseId(db, lessonId);
  if (courseId === null) throw new AppError('not_found', 'Lesson not found');
  // Lock the enrollment before reading the ledger, so two concurrent completions of the same
  // lesson cannot both see no first-completion event; awardXp re-locks the row, which is a no-op.
  if (!(await q.lockEnrollmentForAward(db, userId, courseId, at ?? new Date()))) {
    throw new AppError('conflict', 'Not enrolled in this course');
  }
  const isUnitReview = lessonType === 'unit_review';
  // Either first-completion reason counts, whatever the lesson's type is now (it may have been changed).
  const first =
    !(await q.hasXpEvent(db, userId, courseId, 'lesson_new', lessonId)) &&
    !(await q.hasXpEvent(db, userId, courseId, 'unit_review', lessonId));
  let result: XpAward | undefined;
  let xpEarned = 0;
  for (const reason of lessonXpReasons(first, accuracy, isUnitReview)) {
    result = await awardXp(db, { userId, courseId, reason, refId: lessonId, at });
    xpEarned += result.xpEarned;
  }
  return { ...result!, xpEarned };
}

/**
 * FR-058: XP for completing a unit challenge: the lesson awards scaled by 1.5, all with reason
 * `unit_challenge` and the unit as ref_id; whether it is the first completion comes from the
 * ledger. Called inside the completion transaction.
 */
export async function awardChallengeXp(
  db: Queryable,
  award: { userId: number; courseId: number; unitId: number; accuracy: number },
): Promise<XpAward> {
  const { userId, courseId, unitId, accuracy } = award;
  const at = new Date();
  // Locked before the ledger is read, as in awardLessonXp, so two completions see one first.
  if (!(await q.lockEnrollmentForAward(db, userId, courseId, at))) {
    throw new AppError('conflict', 'Not enrolled in this course');
  }
  const first = !(await q.hasXpEvent(db, userId, courseId, 'unit_challenge', unitId));
  let result: XpAward | undefined;
  let xpEarned = 0;
  for (const baseAmount of unitChallengeXp(first, accuracy)) {
    result = await awardXp(db, {
      userId,
      courseId,
      reason: 'unit_challenge',
      baseAmount,
      refId: unitId,
      at,
    });
    xpEarned += result.xpEarned;
  }
  return { ...result!, xpEarned };
}

/**
 * FR-024, FR-259, FR-021: the XP side of a finished test-out of a unit or a section, inside its
 * transaction. A pass records the tested units as finished by test-out and makes one award
 * (`refId` is the unit or section). Units already finished (by their lessons or an earlier pass)
 * are left alone, with no award when that is all of them, and a fail changes nothing. Returns the
 * course XP either way.
 */
export async function recordTestOut(
  db: Queryable,
  award: {
    userId: number;
    courseId: number;
    unitIds: readonly number[];
    passed: boolean;
    reason: 'test_out' | 'section_test_out';
    refId: number;
  },
): Promise<XpAward> {
  const { userId, courseId, unitIds, passed, reason, refId } = award;
  const at = new Date();
  const enrollment = await q.lockEnrollmentForAward(db, userId, courseId, at);
  if (!enrollment) throw new AppError('conflict', 'Not enrolled in this course');
  // Issue #359: user_stats before the caller writes item_progress (`lockForProgress`).
  await lockUserStats(db, userId);
  // The completion row is the once-only guard: a concurrent second pass waits on it, then skips.
  let finished = false;
  for (const unitId of passed ? unitIds : []) {
    if (await q.insertUnitCompletion(db, userId, unitId, true)) finished = true;
  }
  if (finished) return awardXp(db, { userId, courseId, reason, refId, at });
  return { xpEarned: 0, totalXp: enrollment.total_xp, level: levelForXp(enrollment.total_xp) };
}

/**
 * DR-04: recomputes every enrollment's total_xp and level from the ledger (`manabi rebuild-xp`).
 * Returns how many enrollments were rebuilt.
 */
export function rebuildXpTotals(db: Pool): Promise<number> {
  return withTransaction(db, async (client) => {
    await q.lockEnrollments(client);
    const rows = await q.sumXpByEnrollment(client);
    for (const row of rows) {
      await q.setEnrollmentXp(
        client,
        row.user_id,
        row.course_id,
        row.total_xp,
        levelForXp(row.total_xp),
      );
    }
    return rows.length;
  });
}
