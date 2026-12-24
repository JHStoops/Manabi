import type { Pool, PoolClient } from 'pg';
import type {
  CourseLevel,
  CreateLessonRequest,
  CreateSectionRequest,
  CreateUnitRequest,
  SectionLevel,
  UnitLevel,
  UpdateLessonRequest,
  UpdateSectionRequest,
  UpdateUnitRequest,
} from '@manabi/core';
import { defaultLessonRounds } from '@manabi/core';
import type { Queryable } from '../../db/db';
import { withTransaction } from '../../db/db';
import { AppError } from '../../errors';
import { deferPositionChecks } from '../content/queries';
import { findCourse } from '../courses/queries';
import * as q from './queries';

// The editor of a course's sections, units and lessons (FR-220, FR-225, #520, Product Spec
// section 11). Every change returns the level it changed. Nothing here writes to a progress table, so publishing, reordering or deleting
// never changes a learner's progress; content with progress is archived instead of deleted.

/** FR-220: a course and its active sections in order. */
export async function getCourseLevel(db: Queryable, id: number): Promise<CourseLevel> {
  const course = (await findCourse(db, id)) ?? notFound('Course');
  return {
    course: {
      id: course.id,
      key: course.key,
      targetLang: course.target_lang,
      baseLang: course.base_lang,
      plugin: course.plugin,
      title: course.title,
      status: course.status,
    },
    sections: (await q.listSectionsWithCounts(db, id)).map((s) => ({
      id: s.id,
      courseId: s.course_id,
      key: s.key,
      position: s.position,
      title: s.title,
      levelCode: s.level_code,
      unitCount: s.unit_count,
    })),
  };
}

/** FR-220: a section and its active units in order, drafts included. */
export async function getSectionLevel(db: Queryable, id: number): Promise<SectionLevel> {
  const section = (await q.findSection(db, id)) ?? notFound('Section');
  return {
    course: { id: section.course_id, title: section.course_title },
    section: { id, title: section.title },
    units: (await q.listUnitsWithCounts(db, id)).map((u) => ({
      id: u.id,
      sectionId: u.section_id,
      key: u.key,
      position: u.position,
      title: u.title,
      status: u.status,
      lessonCount: u.lesson_count,
    })),
  };
}

/** FR-220: a unit and its active lessons in order, drafts included. */
export async function getUnitLevel(db: Queryable, id: number): Promise<UnitLevel> {
  const unit = (await q.findUnit(db, id)) ?? notFound('Unit');
  return {
    course: { id: unit.course_id, title: unit.course_title },
    section: { id: unit.section_id, title: unit.section_title },
    unit: { id, title: unit.title },
    lessons: (await q.listUnitLessons(db, id)).map((l) => ({
      id: l.id,
      unitId: l.unit_id,
      key: l.key,
      position: l.position,
      type: l.type,
      title: l.title,
      status: l.status,
    })),
  };
}

/** Runs a change in one transaction, then reads the level whose id it returns. */
async function change<Level>(
  pool: Pool,
  read: (db: Queryable, id: number) => Promise<Level>,
  fn: (db: PoolClient) => Promise<number>,
): Promise<Level> {
  try {
    const id = await withTransaction(pool, fn);
    return await read(pool, id);
  } catch (err) {
    const { code, constraint } = err as { code?: string; constraint?: string };
    // Only the key constraints (sections_key_key, ...) mean a slug clash; position clashes propagate.
    if (code === '23505' && /^(sections|units|lessons)_key_key$/.test(constraint ?? '')) {
      throw new AppError('conflict', 'That key is already used', { field: 'slug' });
    }
    throw err;
  }
}

/** Moves `id` to index `position` among its active siblings; archived ones stay after them. */
async function move(
  db: Queryable,
  siblings: { id: number; archived: boolean }[],
  id: number,
  position: number,
  save: (db: Queryable, ids: number[]) => Promise<void>,
): Promise<void> {
  const active = siblings.filter((s) => !s.archived && s.id !== id).map((s) => s.id);
  active.splice(Math.min(position, active.length), 0, id);
  await deferPositionChecks(db);
  await save(db, [...active, ...siblings.filter((s) => s.archived).map((s) => s.id)]);
}

/**
 * FR-225: deletes the row, or archives it when progress refers to it (a completed lesson, an open
 * lesson session, a unit completion or an answer report: foreign keys with ON DELETE RESTRICT).
 */
export async function deleteOrArchive(
  db: Queryable,
  remove: () => Promise<void>,
  archive: () => Promise<void>,
): Promise<void> {
  await q.savepoint(db);
  try {
    await remove();
  } catch (err) {
    if ((err as { code?: string }).code !== '23503') throw err;
    await q.rollbackToSavepoint(db);
    await archive();
  }
}

function notFound(what: string): never {
  throw new AppError('not_found', `${what} not found`);
}

export function createSection(pool: Pool, courseId: number, body: CreateSectionRequest) {
  return change(pool, getCourseLevel, async (db) => {
    const course = (await findCourse(db, courseId)) ?? notFound('Course');
    await q.insertSection(db, { courseId, key: `${course.key}:${body.slug}`, ...body });
    return courseId;
  });
}

export function updateSection(pool: Pool, id: number, body: UpdateSectionRequest) {
  return change(pool, getCourseLevel, async (db) => {
    const section = (await q.findSection(db, id)) ?? notFound('Section');
    await q.updateSection(db, id, body);
    if (body.position !== undefined) {
      const siblings = await q.listSectionSiblings(db, section.course_id);
      await move(db, siblings, id, body.position, q.setSectionPositions);
    }
    return section.course_id;
  });
}

export function deleteSection(pool: Pool, id: number) {
  return change(pool, getCourseLevel, async (db) => {
    const section = (await q.findSection(db, id)) ?? notFound('Section');
    await deleteOrArchive(
      db,
      () => q.deleteSection(db, id),
      () => q.archiveSection(db, id),
    );
    return section.course_id;
  });
}

export function createUnit(pool: Pool, body: CreateUnitRequest) {
  return change(pool, getSectionLevel, async (db) => {
    const section = (await q.findSection(db, body.sectionId)) ?? notFound('Section');
    await q.insertUnit(db, { key: `${section.key}:${body.slug}`, ...body });
    return body.sectionId;
  });
}

export function updateUnit(pool: Pool, id: number, body: UpdateUnitRequest) {
  return change(pool, getSectionLevel, async (db) => {
    const unit = (await q.findUnit(db, id)) ?? notFound('Unit');
    await q.updateUnit(db, id, body);
    if (body.position !== undefined) {
      const siblings = await q.listUnitSiblings(db, unit.section_id);
      await move(db, siblings, id, body.position, q.setUnitPositions);
    }
    return unit.section_id;
  });
}

export function deleteUnit(pool: Pool, id: number) {
  return change(pool, getSectionLevel, async (db) => {
    const unit = (await q.findUnit(db, id)) ?? notFound('Unit');
    await deleteOrArchive(
      db,
      () => q.deleteUnit(db, id),
      () => q.archiveUnit(db, id),
    );
    return unit.section_id;
  });
}

export function createLesson(pool: Pool, body: CreateLessonRequest) {
  return change(pool, getUnitLevel, async (db) => {
    const unit = (await q.findUnit(db, body.unitId)) ?? notFound('Unit');
    await q.insertLesson(db, {
      key: `${unit.key}:${body.slug}`,
      ...body,
      rounds: defaultLessonRounds(body.type),
    });
    return body.unitId;
  });
}

export function updateLesson(pool: Pool, id: number, body: UpdateLessonRequest) {
  return change(pool, getUnitLevel, async (db) => {
    const lesson = (await q.findLesson(db, id)) ?? notFound('Lesson');
    await q.updateLesson(db, id, {
      ...body,
      rounds: body.type && defaultLessonRounds(body.type),
    });
    if (body.position !== undefined) {
      const siblings = await q.listLessonSiblings(db, lesson.unit_id);
      await move(db, siblings, id, body.position, q.setLessonPositions);
    }
    return lesson.unit_id;
  });
}

export function deleteLesson(pool: Pool, id: number) {
  return change(pool, getUnitLevel, async (db) => {
    const lesson = (await q.findLesson(db, id)) ?? notFound('Lesson');
    await deleteOrArchive(
      db,
      () => q.deleteLesson(db, id),
      () => q.archiveLesson(db, id),
    );
    return lesson.unit_id;
  });
}
