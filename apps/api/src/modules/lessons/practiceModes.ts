import type { Pool } from 'pg';
import {
  DRAWING_EXERCISE_TYPES,
  DRILL_EXERCISES,
  practiceModeSessionSchema,
  practiceModeStateSchema,
} from '@manabi/core';
import type {
  DrillState,
  PracticeMode,
  PracticeModeCompletion,
  PracticeModeList,
  PracticeModeSession,
  PracticeModeStart,
} from '@manabi/core';
import { withTransaction } from '../../db/db';
import type { Queryable } from '../../db/db';
import { AppError } from '../../errors';
import { languagePlugins } from '../../plugins';
import type { ScopedUserId } from '../auth/service';
import { findCourse } from '../courses/queries';
import { getLessonPath } from '../courses/service';
import type { LessonPath } from '../courses/service';
import { finishPractice, practisedCourse } from './completion';
import type { Finishing } from './completion';
import { drawingOn, toItem, withSessionClips } from './exercises';
import * as q from './queries';

// The practice modes a language plugin offers (FR-246, FR-249).

/** FR-246: the language plugin of a course the learner is enrolled in; 404 otherwise. */
export async function enrolledCourse(db: Queryable, userId: number, courseId: number) {
  const course = await findCourse(db, courseId);
  if (!course || !(await q.isEnrolled(db, userId, courseId))) {
    throw new AppError('not_found', 'Course not found');
  }
  return { course, plugin: languagePlugins.forCourse(course) };
}

/**
 * Owner decision on #290: nothing is locked. A mode whose recommended unit the learner has not
 * reached (every lesson in it still locked) says where the path recommends it.
 */
function modeBeyond(path: LessonPath, mode: PracticeMode): DrillState['beyond'] {
  const { levelCode, unit: n } = mode.recommendedFrom;
  // #449: a level can span several sections; its units are counted across them.
  const unit = path.sections.filter((s) => s.levelCode === levelCode).flatMap((s) => s.units)[
    n - 1
  ];
  // shortcut: a recommended unit the path does not have (yet) shows no notice; name the section alone if learners start such a drill unprepared.
  if (!unit || unit.lessons.some((l) => l.state !== 'locked')) return null;
  return { levelCode, unitTitle: unit.title };
}

/** FR-246: the course's practice modes, in the plugin's order; none when the plugin has none. */
export async function listPracticeModes(
  db: Pool,
  userId: ScopedUserId,
  courseId: number,
): Promise<PracticeModeList> {
  const { plugin } = await enrolledCourse(db, userId, courseId);
  const modes = plugin.practiceModes ?? [];
  if (modes.length === 0) return { modes: [] };
  const path = await getLessonPath(db, userId, courseId);
  return {
    modes: await Promise.all(
      modes.map(async (mode) => {
        const learned = await learnedOptions(db, userId, courseId, mode);
        return {
          id: mode.id,
          title: mode.title,
          description: mode.description,
          beyond: modeBeyond(path, mode),
          options: (mode.options ?? []).map((o) => ({
            id: o.id,
            label: o.label,
            // FR-268: a choice that nothing teaches is not marked as not learned.
            learned: o.ticked !== undefined || learned.has(o.id),
            ticked: o.ticked ?? learned.has(o.id),
          })),
        };
      }),
    ),
  };
}

/**
 * FR-249 (owner decision on #289): the ids of the mode's options whose teaching item (a grammar
 * point) the learner has learned, which the picker ticks by default. Nothing is locked.
 */
async function learnedOptions(
  db: Queryable,
  userId: number,
  courseId: number,
  mode: PracticeMode,
): Promise<Set<string>> {
  const options = mode.options ?? [];
  const keys = options.flatMap((o) => o.teachingItemKey ?? []);
  if (keys.length === 0) return new Set();
  const learned = new Set(
    (await q.listLearnedItemKeys(db, userId, courseId, keys)).map((r) => r.key),
  );
  return new Set(
    options.filter((o) => o.teachingItemKey && learned.has(o.teachingItemKey)).map((o) => o.id),
  );
}

/** FR-249, FR-266: the most candidate items a mode is given (learned ones first). */
const PRACTICE_CANDIDATES = 1000;

/**
 * FR-246, FR-050: the learner's unexpired session on the course's practice mode, or a new one
 * with the exercises the plugin generates. They are stored, so completion re-grades the same ones.
 */
export async function startPracticeModeSession(
  db: Pool,
  userId: ScopedUserId,
  courseId: number,
  modeId: string,
  body: PracticeModeStart,
): Promise<PracticeModeSession> {
  const { course, plugin } = await enrolledCourse(db, userId, courseId);
  const mode = plugin.practiceModes?.find((m) => m.id === modeId);
  if (!mode) throw new AppError('not_found', 'Practice mode not found');
  // FR-249: a mode with options needs a pick of known ones; a mode without takes none.
  const options = mode.options ?? [];
  const ids = body?.options;
  if (options.length === 0 && ids) {
    throw new AppError('bad_request', 'This practice mode takes no options');
  }
  if (options.length > 0 && !ids) throw new AppError('bad_request', 'Pick at least one option');
  const unknown = ids?.filter((id) => !options.some((o) => o.id === id)) ?? [];
  if (unknown.length > 0) {
    throw new AppError('bad_request', 'Unknown practice mode options', { unknown });
  }
  // In the mode's order, so the same pick in any order resumes the same session.
  const picked = options.filter((o) => ids?.includes(o.id));
  const learned = await learnedOptions(db, userId, courseId, mode);
  const unlearned = picked.filter((o) => o.ticked === undefined && !learned.has(o.id));
  const path = await getLessonPath(db, userId, courseId);
  let beyond = modeBeyond(path, mode);
  // FR-267: the levels with a lesson open or done.
  const levels = [
    ...new Set(
      path.sections
        .filter((s) => s.units.some((u) => u.lessons.some((l) => l.state !== 'locked')))
        .map((s) => s.levelCode),
    ),
  ];
  // Owner decision on #289: a picked option not learned yet says where the path teaches it.
  // shortcut: an option whose teaching item no published lesson teaches shows no notice (its
  // card still teaches it); name the section alone if that turns out confusing.
  if (!beyond && unlearned.length > 0) {
    const keys = unlearned.flatMap((o) => o.teachingItemKey ?? []);
    const place = keys.length > 0 ? await q.findFirstPathPlace(db, courseId, keys) : null;
    beyond = place && { levelCode: place.level_code, unitTitle: place.unit_title };
  }
  const pickedIds = picked.map((o) => o.id);
  const row = await withTransaction(db, async (client) => {
    await q.lockPracticeModeSessions(client, userId, courseId, mode.id);
    const resumed = await q.resumeOpenPracticeModeSession(
      client,
      userId,
      courseId,
      mode.id,
      pickedIds,
    );
    if (resumed) return resumed;
    // Only a new session loads candidates and generates.
    const itemTypes = [...new Set(picked.flatMap((o) => o.itemTypes))];
    const context = {
      levels,
      options: picked.map((o) => ({
        id: o.id,
        learned: o.ticked !== undefined || learned.has(o.id),
      })),
      items: mode.learnedItemTypes
        ? (
            await q.listLearnedItems(
              client,
              userId,
              courseId,
              mode.learnedItemTypes,
              PRACTICE_CANDIDATES,
            )
          ).map((r) => ({ item: toItem(r), learned: true }))
        : itemTypes.length > 0
          ? (
              await q.listPracticeCandidates(
                client,
                userId,
                courseId,
                itemTypes,
                PRACTICE_CANDIDATES,
              )
            ).map((r) => ({ item: toItem(r), learned: r.learned }))
          : [],
    };
    const generated = mode.generate(mode.exercises ?? DRILL_EXERCISES, context);
    const cards = generated.cards;
    // FR-074: drawing exercises drop out when the learner has drawing off.
    // shortcut: the session is then shorter by the dropped ones, not refilled; refill if it feels thin.
    const exercises = (await drawingOn(client, userId))
      ? generated.exercises
      : generated.exercises.filter((e) => !DRAWING_EXERCISE_TYPES.includes(e.type));
    // FR-266: a mode on learned items has none to ask about yet.
    if (exercises.length === 0) {
      // FR-074: a mode of drawing alone is empty when the learner has drawing off.
      throw new AppError(
        'conflict',
        generated.exercises.length > 0
          ? 'This practice is all drawing. Turn on drawing exercises in your settings, then come back.'
          : 'Nothing you have learned so far suits this practice. Do a lesson first, then come back.',
      );
    }
    return q.insertPracticeModeSession(
      client,
      userId,
      courseId,
      mode.id,
      practiceModeStateSchema.parse({
        practiceMode: true,
        // FR-041: not reached on the path yet, so the plugin's cards teach first. A mode with
        // options (FR-249) only has cards for picked options not learned, always shown, and a mode
        // may teach things the path never does (FR-267).
        teachingCards: beyond || picked.length > 0 || mode.alwaysTeach ? cards : [],
        exercises,
        beyond,
        options: pickedIds,
      }),
    );
  });
  const state = practiceModeStateSchema.parse(row.state);
  return practiceModeSessionSchema.parse({
    ...state,
    exercises: withSessionClips(row.id, state.exercises),
    id: row.id,
    courseId,
    modeId: mode.id,
    modeTitle: mode.title,
    expiresAt: row.expires_at.toISOString(),
    plugin: course.plugin,
  });
}

/**
 * FR-246, NFR-20: completes a practice mode session inside `completeSession`'s transaction:
 * re-graded like a lesson, drill XP (reason `drill`, no ref_id: no item is practised). Owner
 * decision on #290: no review answers, review entries or path progress.
 */
export async function completePracticeMode(finishing: Finishing): Promise<PracticeModeCompletion> {
  const { exercises } = practiceModeStateSchema.parse(finishing.session.state);
  const done = await finishPractice(finishing, {
    ...(await practisedCourse(finishing)),
    exercises,
  });
  return { modeId: finishing.session.practice_mode!, ...done };
}
