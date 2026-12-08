import type { Pool } from 'pg';
import { STUDY_LIST_ITEMS_MAX, STUDY_LISTS_MAX } from '@manabi/core';
import type {
  CreateStudyListRequest,
  StudyListDetail,
  StudyListList,
  StudyListSummary,
} from '@manabi/core';
import type { Queryable } from '../../db/db';
import { withTransaction } from '../../db/db';
import { AppError } from '../../errors';
import { isEnrolled } from '../lessons/queries';
import { toItem } from '../lessons/service';
import * as q from './queries';

// A learner's own study lists (FR-250): private, per course. Another learner's list is not found.

const NOT_FOUND = 'Study list not found';
const DUPLICATE_NAME = 'You already have a list with this name';

const toSummary = (row: q.StudyListRow): StudyListSummary => ({
  id: row.id,
  name: row.name,
  itemCount: row.item_count,
  learnedCount: row.learned_count,
});

/** A duplicate name (the unique (user, course, lower(name)) index) is a conflict with a clear message. */
async function uniqueName<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (err) {
    if ((err as { code?: string }).code === '23505') throw new AppError('conflict', DUPLICATE_NAME);
    throw err;
  }
}

async function summary(db: Queryable, userId: number, listId: number) {
  const row = await q.findStudyList(db, userId, listId);
  if (!row) throw new AppError('not_found', NOT_FOUND);
  return row;
}

export async function listStudyLists(
  db: Pool,
  userId: number,
  courseId: number,
): Promise<StudyListList> {
  return { lists: (await q.listStudyLists(db, userId, courseId)).map(toSummary) };
}

/** FR-250: a new list in an enrolled course, up to STUDY_LISTS_MAX per learner and course. */
export async function createStudyList(
  db: Pool,
  userId: number,
  body: CreateStudyListRequest,
): Promise<StudyListSummary> {
  if (!(await isEnrolled(db, userId, body.courseId))) {
    throw new AppError('conflict', 'Not enrolled in this course');
  }
  return withTransaction(db, async (client) => {
    await q.lockCourseLists(client, userId, body.courseId);
    if ((await q.countStudyLists(client, userId, body.courseId)) >= STUDY_LISTS_MAX) {
      throw new AppError(
        'conflict',
        `You can keep up to ${STUDY_LISTS_MAX} lists per course; delete one to make a new one`,
      );
    }
    const { id } = await uniqueName(q.insertStudyList(client, userId, body.courseId, body.name));
    return toSummary(await summary(client, userId, id));
  });
}

export async function renameStudyList(
  db: Pool,
  userId: number,
  listId: number,
  name: string,
): Promise<StudyListSummary> {
  if (!(await uniqueName(q.renameStudyList(db, userId, listId, name)))) {
    throw new AppError('not_found', NOT_FOUND);
  }
  return toSummary(await summary(db, userId, listId));
}

export async function deleteStudyList(db: Pool, userId: number, listId: number): Promise<void> {
  if (!(await q.deleteStudyList(db, userId, listId))) throw new AppError('not_found', NOT_FOUND);
}

/** FR-250: the list with its items; an unlearned item says where the path teaches it. */
export async function getStudyList(
  db: Pool,
  userId: number,
  listId: number,
): Promise<StudyListDetail> {
  const row = await summary(db, userId, listId);
  const items = await q.listStudyListItems(db, userId, listId);
  return {
    ...toSummary(row),
    courseId: row.course_id,
    items: items.map((i) => ({
      item: toItem(i),
      stage: i.stage,
      learned: i.stage !== null,
      taughtIn:
        i.stage === null && i.level_code_taught !== null
          ? {
              levelCode: i.level_code_taught,
              unitTitle: i.unit_title!,
              lessonTitle: i.lesson_title!,
            }
          : null,
    })),
  };
}

/**
 * FR-250: adds an active item of the list's course; adding it again changes nothing. The list row
 * is locked, so STUDY_LIST_ITEMS_MAX holds under concurrent adds.
 */
export async function addStudyListItem(
  db: Pool,
  userId: number,
  listId: number,
  itemKey: string,
): Promise<void> {
  await withTransaction(db, async (client) => {
    const list = await q.lockStudyList(client, userId, listId);
    if (!list) throw new AppError('not_found', NOT_FOUND);
    const item = await q.findCourseItem(client, list.course_id, itemKey);
    if (!item) throw new AppError('not_found', "Item not found in this list's course");
    if (await q.hasStudyListItem(client, list.id, item.id)) return;
    if (list.items >= STUDY_LIST_ITEMS_MAX) {
      throw new AppError(
        'conflict',
        `A list can hold up to ${STUDY_LIST_ITEMS_MAX} items; remove some or make another list`,
      );
    }
    await q.insertStudyListItem(client, list.id, item.id);
  });
}

/** FR-250: removes the item from the list; removing one that is not there changes nothing. */
export async function removeStudyListItem(
  db: Pool,
  userId: number,
  listId: number,
  itemKey: string,
): Promise<void> {
  await summary(db, userId, listId);
  await q.deleteStudyListItem(db, listId, itemKey);
}
