import type { Pool } from 'pg';
import {
  lessonRecipes,
  SECTION_TEST_OUT_EXERCISES,
  sectionTestOutStateSchema,
  STROKE_TRACE_TYPE,
  TEST_OUT_EXERCISES,
  TEST_OUT_PASS_ACCURACY,
  TEST_OUT_RESUME_HOURS,
  testOutStateSchema,
  unitOrSectionTestOutCompletionSchema,
} from '@manabi/core';
import type {
  Item,
  LessonType,
  SectionTestOutCompletion,
  SectionTestOutSession,
  SectionTestOutState,
  SessionExercise,
  TestOutCompletion,
  TestOutCompletionRequest,
  TestOutSession,
  TestOutState,
} from '@manabi/core';
import { withTransaction } from '../../db/db';
import type { Queryable } from '../../db/db';
import { AppError } from '../../errors';
import { languagePlugins } from '../../plugins';
import {
  evaluateAchievements,
  recordDrawnCharacters,
  TEST_OUT_METRICS,
} from '../achievements/service';
import type { ScopedUserId } from '../auth/service';
import type { ExerciseRow } from '../content/rows';
import { getPath, grantEarnedBoosters, recordTestOut } from '../courses/service';
import { createReviewEntries } from '../reviews/service';
import { isChallenge } from './challenges';
import { accuracyOf, completeOnce, drawnItemKeys, gradeAll, withSavedAnswers } from './completion';
import { drawingOn, fillExercises, inTurn, shuffled, toItem } from './exercises';
import * as q from './queries';
import type { LessonSessionRow } from './rows';

// Unit and section test-outs (FR-024, FR-259, FR-260).

/** FR-024: 20 exercises drawn from the unit's items. */
async function buildTestOutState(
  db: Queryable,
  unit: q.UnitContextRow,
  drawing: boolean,
): Promise<TestOutState> {
  return testOutStateSchema.parse({
    exercises: await testOutExercises(db, unit, [unit.id], TEST_OUT_EXERCISES, drawing, 'unit'),
  });
}

/**
 * FR-259: 40 exercises drawn from the items of the section's units still to finish, the units in
 * turn, so every one of them is tested. They are picked at random, so a second try differs.
 */
async function buildSectionTestOutState(
  db: Queryable,
  section: q.UnitContextRow,
  unitIds: number[],
  drawing: boolean,
): Promise<SectionTestOutState> {
  const count = SECTION_TEST_OUT_EXERCISES;
  return sectionTestOutStateSchema.parse({
    unitIds,
    exercises: await testOutExercises(db, section, unitIds, count, drawing, 'section'),
  });
}

/** In random order, with the exercise types in turn. */
function mixedTypes(exercises: readonly ExerciseRow[]): ExerciseRow[] {
  const byType = new Map<string, ExerciseRow[]>();
  for (const e of shuffled(exercises)) byType.set(e.type, [...(byType.get(e.type) ?? []), e]);
  return inTurn([...byType.values()]);
}

/**
 * A test-out's exercises, built like a lesson's: the stored exercises of the units' lessons, the
 * units in turn, then the generators of every lesson type in the units over all of their items.
 * One unit's exercises come from its lessons in turn. In a section a unit gets only a few, so they
 * are random ones of different types.
 */
async function testOutExercises(
  db: Queryable,
  { plugin: pluginId, course_id: courseId, level_code: levelCode }: q.UnitContextRow,
  unitIds: readonly number[],
  count: number,
  drawing: boolean,
  of: 'unit' | 'section',
): Promise<SessionExercise[]> {
  const plugin = languagePlugins.get(pluginId);
  const types = new Set<LessonType>();
  const seenItems = new Set<number>();
  const stored: ExerciseRow[][] = [];
  const items: Item[][] = [];
  let lastLessonId: number | undefined;
  for (const unitId of unitIds) {
    const unitStored: ExerciseRow[][] = [];
    const unitItems: Item[] = [];
    for (const lesson of await q.listUnitLessons(db, unitId)) {
      types.add(lesson.type);
      lastLessonId = lesson.id;
      for (const row of await q.listLessonItems(db, lesson.id)) {
        if (!seenItems.has(row.id)) unitItems.push(toItem(row));
        seenItems.add(row.id);
      }
      unitStored.push(await q.listStoredExercises(db, lesson.id));
    }
    stored.push(of === 'section' ? mixedTypes(unitStored.flat()) : inTurn(unitStored));
    items.push(of === 'section' ? shuffled(unitItems) : unitItems);
  }
  const newItems = inTurn(items);
  const taughtItems =
    lastLessonId === undefined ? [] : (await q.listTaughtItems(db, lastLessonId)).map(toItem);
  const taughtIds = taughtItems.map((i) => i.id);
  const exercises = fillExercises(
    plugin,
    {
      sectionLevel: levelCode,
      taughtItems,
      sentences: await q.listSentences(
        db,
        courseId,
        levelCode,
        newItems.map((i) => i.id),
        taughtIds,
      ),
    },
    newItems,
    inTurn(stored),
    // A guided trace (EX-11) tests nothing a test-out should: it shows every stroke.
    [...new Set([...types].flatMap((type) => lessonRecipes[type]))].filter(
      (type) => type !== STROKE_TRACE_TYPE,
    ),
    count,
    count,
    drawing,
    await q.listStrokeItemKeys(db, taughtIds),
  );
  if (exercises.length < count) {
    throw new AppError('conflict', `This ${of} does not have enough exercises for a test-out yet`, {
      exercises: exercises.length,
      required: count,
    });
  }
  return exercises;
}

/**
 * FR-024, FR-260: the learner's unexpired test-out session for the unit, or a new one. Only a
 * unit the path offers a test-out for (open, not finished) can be started.
 */
export async function startTestOut(
  db: Pool,
  userId: ScopedUserId,
  unitId: number,
  challengeMinSentences: number,
): Promise<TestOutSession> {
  const unit = await q.findUnit(db, unitId);
  if (!unit) throw new AppError('not_found', 'Unit not found');
  const pathUnit = (
    await getPath(db, userId, unit.course_id, false, challengeMinSentences)
  ).sections
    .flatMap((s) => s.units)
    .find((u) => u.id === unitId);
  if (!pathUnit) throw new AppError('not_found', 'Unit not found');
  if (pathUnit.lessons[0]!.state === 'locked') {
    throw new AppError('forbidden', 'This unit is still locked');
  }
  if (!pathUnit.testOutAvailable) throw new AppError('conflict', 'This unit is already finished');
  if (!(await q.isEnrolled(db, userId, unit.course_id))) {
    throw new AppError('conflict', 'Not enrolled in this course');
  }

  const row = await withTransaction(db, async (client) => {
    await q.lockUnitSessions(client, userId, unitId);
    return (
      (await q.resumeOpenUnitSession(client, userId, unitId, false, TEST_OUT_RESUME_HOURS)) ??
      q.insertUnitSession(
        client,
        userId,
        unitId,
        await buildTestOutState(client, unit, await drawingOn(client, userId)),
        TEST_OUT_RESUME_HOURS,
      )
    );
  });
  return {
    id: row.id,
    unitId,
    unitTitle: unit.title,
    expiresAt: row.expires_at.toISOString(),
    sectionLevel: unit.level_code,
    plugin: unit.plugin,
    ...testOutStateSchema.parse(row.state),
  };
}

/**
 * FR-259, FR-260: the learner's unexpired test-out session for the section, or a new one over its
 * units not finished yet. Only a section the path offers a test-out for can be started.
 */
export async function startSectionTestOut(
  db: Pool,
  userId: ScopedUserId,
  sectionId: number,
  challengeMinSentences: number,
): Promise<SectionTestOutSession> {
  const section = await q.findSection(db, sectionId);
  if (!section) throw new AppError('not_found', 'Section not found');
  const pathSection = (
    await getPath(db, userId, section.course_id, false, challengeMinSentences)
  ).sections.find((s) => s.id === sectionId);
  if (!pathSection) throw new AppError('not_found', 'Section not found');
  if (pathSection.units[0]!.lessons[0]!.state === 'locked') {
    throw new AppError('forbidden', 'This section is still locked');
  }
  if (!pathSection.testOutAvailable) {
    throw new AppError('conflict', 'This section has fewer than two units left to test out of');
  }
  if (!(await q.isEnrolled(db, userId, section.course_id))) {
    throw new AppError('conflict', 'Not enrolled in this course');
  }

  const row = await withTransaction(db, async (client) => {
    await q.lockSectionSessions(client, userId, sectionId);
    return (
      (await q.resumeOpenSectionSession(client, userId, sectionId)) ??
      q.insertSectionSession(
        client,
        userId,
        sectionId,
        await buildSectionTestOutState(
          client,
          section,
          await q.listUnfinishedUnitIds(client, userId, sectionId),
          await drawingOn(client, userId),
        ),
      )
    );
  });
  return {
    id: row.id,
    sectionId,
    sectionTitle: section.title,
    expiresAt: row.expires_at.toISOString(),
    sectionLevel: section.level_code,
    plugin: section.plugin,
    ...sectionTestOutStateSchema.parse(row.state),
  };
}

/** What a test-out session tests: its unit, or the units its section's state names (FR-259). */
async function testedOutOf(client: Queryable, session: LessonSessionRow | null) {
  if (session?.section_id) {
    const context = await q.findSection(client, session.section_id);
    if (!context) throw new AppError('not_found', 'Section not found');
    const { exercises, unitIds } = sectionTestOutStateSchema.parse(session.state);
    const reason = 'section_test_out' as const;
    return { context, exercises, unitIds, reason, result: { sectionId: context.id } };
  }
  if (!session?.unit_id || isChallenge(session)) {
    throw new AppError('not_found', 'Test-out session not found');
  }
  const context = await q.findUnit(client, session.unit_id);
  if (!context) throw new AppError('not_found', 'Unit not found');
  const { exercises } = testOutStateSchema.parse(session.state);
  const reason = 'test_out' as const;
  return { context, exercises, unitIds: [context.id], reason, result: { unitId: context.id } };
}

/** A unit or section test-out; a unit challenge is none. */
export const isTestOut = (session: LessonSessionRow) =>
  session.section_id !== null || (session.unit_id !== null && !isChallenge(session));

/**
 * FR-024, FR-259, FR-021, FR-052, NFR-20: completes a unit or section test-out in one transaction,
 * re-graded on the server. At 85% or better the units tested are finished by test-out (their
 * lessons open, the next unit unlocks) and it earns test-out XP; below, nothing changes. Either
 * way the session is used up.
 */
export async function completeTestOut(
  db: Pool,
  userId: ScopedUserId,
  sessionId: number,
  body: TestOutCompletionRequest,
  idempotencyKey: string | undefined,
  srsIntervalHours: readonly number[],
  challengeMinSentences: number,
): Promise<TestOutCompletion | SectionTestOutCompletion> {
  return completeOnce(
    db,
    userId,
    idempotencyKey,
    { testOutSessionId: sessionId, body },
    (saved) =>
      unitOrSectionTestOutCompletionSchema.parse({ achievements: [], ...(saved as object) }),
    async (client) => {
      const session = await q.lockOwnSession(client, userId, sessionId);
      const { context, exercises, unitIds, reason, result } = await testedOutOf(client, session);
      const plugin = languagePlugins.get(context.plugin);
      const graded = gradeAll(exercises, withSavedAnswers(session, body).responses, plugin);
      const accuracy = accuracyOf(graded);
      // #382: pass on the exact ratio; the rounded accuracy is for display (11/13 rounds to 85).
      const answered = graded.filter((g) => g !== null);
      const passed =
        answered.length > 0 &&
        answered.filter(Boolean).length * 100 >= TEST_OUT_PASS_ACCURACY * answered.length;

      const xp = await recordTestOut(client, {
        userId,
        courseId: context.course_id,
        unitIds,
        passed,
        reason,
        refId: context.id,
      });
      // FR-110: a pass puts the units' items into reviews, as completing their lessons would.
      for (const unitId of passed ? unitIds : []) {
        for (const lesson of await q.listUnitLessons(client, unitId)) {
          await createReviewEntries(
            client,
            userId,
            lesson.type,
            await q.listLessonItems(client, lesson.id),
            plugin,
            srsIntervalHours,
          );
        }
      }
      // FR-165: a failed test-out changes no progress, its drawings included.
      if (passed) await recordDrawnCharacters(client, userId, drawnItemKeys(exercises, graded));
      await q.deleteSession(client, sessionId);
      // FR-169: a pass that finished a unit (and so earned test-out XP) completes it.
      await grantEarnedBoosters(
        client,
        userId,
        xp.xpEarned,
        xp.xpEarned > 0 ? ['unit_complete'] : [],
      );
      // FR-165: last, so every metric sees this completion's writes.
      const achievements = await evaluateAchievements(
        client,
        userId,
        TEST_OUT_METRICS,
        context.course_id,
      );

      return {
        ...result,
        accuracy,
        passed,
        ...xp,
        path: await getPath(client, userId, context.course_id, false, challengeMinSentences),
        achievements,
      };
    },
  );
}
