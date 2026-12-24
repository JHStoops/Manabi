import { z } from 'zod';
import { courseSchema, lessonTypeSchema } from './content';
import {
  idParamSchema,
  idSchema,
  levelCodeSchema,
  nonEmptyTextSchema,
  publishStatusSchema,
} from './primitives';

/** Course list, enrollment and the learning path (`/courses`; FR-020 to FR-023, SDD section 8). */

/** FR-020: a lesson's state on the learner's path. */
export const lessonStateSchema = z.enum(['locked', 'available', 'completed']);
export type LessonState = z.infer<typeof lessonStateSchema>;

/** One unit as the unlock rules see it; lessons in path order. */
export interface UnlockUnit {
  /** FR-024: a passed test-out completes the unit without its lessons. */
  testedOut: boolean;
  /** FR-232: the learner finished this unit once (a stored fact, unit_completions). */
  completed: boolean;
  lessons: { completed: boolean }[];
}

/**
 * FR-021, FR-232: each lesson's state, for units in path order (sections, then units).
 *
 * A unit unlocks when the one before it is finished: tested out, recorded as completed, or every
 * lesson completed. The recorded completion means lessons added to a finished unit later never
 * lock the next one. A unit the learner has already reached (any completion there or further on)
 * stays unlocked. Inside an unlocked unit a lesson is available when it is the first, follows a
 * completed lesson, or sits before a completed one (a lesson inserted behind the learner).
 */
export function lessonStates(units: readonly UnlockUnit[]): LessonState[][] {
  const reached = units.map(
    (u) => u.testedOut || u.completed || u.lessons.some((l) => l.completed),
  );
  let previousOpenAndFinished = true;
  return units.map((unit, k) => {
    const unlocked = previousOpenAndFinished || reached.slice(k).some(Boolean);
    const done = unit.lessons.map((l) => l.completed);
    previousOpenAndFinished = unlocked && (unit.testedOut || unit.completed || done.every(Boolean));
    return done.map((completed, i): LessonState => {
      if (completed) return 'completed';
      const open = unit.testedOut || i === 0 || done[i - 1] || done.slice(i + 1).some(Boolean);
      return unlocked && open ? 'available' : 'locked';
    });
  });
}

/** `/courses/:id/...`. */
export const courseIdParamsSchema = z.object({ id: idParamSchema });

/** `GET /courses/:id/path?preview=true`: an admin sees draft units and lessons too (FR-022). */
export const coursePathQuerySchema = z.object({ preview: z.enum(['true', 'false']).optional() });

/** FR-023: a published course with the caller's enrollment and whether it is the active one. */
export const courseListEntrySchema = courseSchema.extend({
  enrolled: z.boolean(),
  active: z.boolean(),
});
export type CourseListEntry = z.infer<typeof courseListEntrySchema>;

export const courseListSchema = z.object({ courses: z.array(courseListEntrySchema) });
export type CourseList = z.infer<typeof courseListSchema>;

// The path is the largest regular response (thousands of lessons), so it carries only what a client
// shows; stable keys stay on the server.
export const pathLessonSchema = z.object({
  id: idSchema,
  type: lessonTypeSchema,
  title: nonEmptyTextSchema,
  status: publishStatusSchema,
  state: lessonStateSchema,
  /** FR-257: how many rounds the lesson has, and how many of them the caller has done. */
  rounds: z.number().int().min(1),
  roundsDone: z.number().int().min(0),
});

export const pathUnitSchema = z.object({
  id: idSchema,
  title: nonEmptyTextSchema,
  status: publishStatusSchema,
  /** FR-024: the unit is open and not finished, so the learner may test out of it. */
  testOutAvailable: z.boolean(),
  /** FR-057: the unit is completed and has enough challenging sentences for a challenge. */
  challengeAvailable: z.boolean(),
  /** FR-058: the learner has completed the unit's challenge at least once. */
  challengeCompleted: z.boolean(),
  lessons: z.array(pathLessonSchema),
});

export const pathSectionSchema = z.object({
  id: idSchema,
  title: nonEmptyTextSchema,
  levelCode: levelCodeSchema,
  /** FR-259: the section is open and has at least two units not finished to test out of. */
  testOutAvailable: z.boolean(),
  units: z.array(pathUnitSchema),
});

/**
 * `GET /courses/:id/levels`: the level codes of the caller's path in section order, and the level
 * they are on (the first section not completed, else the last). For pickers that need no lessons.
 */
export const courseLevelsSchema = z.object({
  levels: z.array(levelCodeSchema),
  current: levelCodeSchema.nullable(),
});
export type CourseLevels = z.infer<typeof courseLevelsSchema>;

/** FR-020: `GET /courses/:id/path`, sections, units and lessons in order with the caller's state. */
export const coursePathSchema = z.object({
  course: courseSchema,
  sections: z.array(pathSectionSchema),
});
export type CoursePath = z.infer<typeof coursePathSchema>;
