import type { Queryable } from '../../db/db';
import { insertReturning, query, queryOne } from '../../db/db';
import type { ItemRow } from '../content/rows';

// Hand-written SQL for study lists (FR-250, SDD section 8). Every statement is scoped to the
// learner's own lists (NFR-14). List practice sessions live in the lessons module.

export interface StudyListRow {
  id: number;
  course_id: number;
  name: string;
  item_count: number;
  learned_count: number;
}

const LIST = `SELECT l.id, l.course_id, l.name,
         count(i.id)::int AS item_count,
         count(i.id) FILTER (
           WHERE EXISTS (SELECT 1 FROM item_progress p WHERE p.user_id = $1 AND p.item_id = i.id)
             AND EXISTS (SELECT 1 FROM lesson_items x
                           JOIN lessons ls ON ls.id = x.lesson_id AND ls.status = 'published'
                                          AND ls.archived_at IS NULL
                           JOIN units u ON u.id = ls.unit_id AND u.status = 'published'
                                       AND u.archived_at IS NULL
                           JOIN sections s ON s.id = u.section_id AND s.archived_at IS NULL
                          WHERE x.item_id = i.id))::int AS learned_count
    FROM study_lists l
    LEFT JOIN study_list_items li ON li.list_id = l.id
    LEFT JOIN items i ON i.id = li.item_id AND i.archived_at IS NULL
   WHERE l.user_id = $1`;

/**
 * FR-250: the learner's lists for a course, by name, with active item counts and the count of
 * learned items practice can use (a published lesson teaches them, as in listStudyListPracticeItems).
 */
export function listStudyLists(
  db: Queryable,
  userId: number,
  courseId: number,
): Promise<StudyListRow[]> {
  return query(db, `${LIST} AND l.course_id = $2 GROUP BY l.id ORDER BY l.name, l.id`, [
    userId,
    courseId,
  ]);
}

/** FR-250: one of the learner's lists, counted as in listStudyLists; null for anyone else's. */
export function findStudyList(
  db: Queryable,
  userId: number,
  listId: number,
): Promise<StudyListRow | null> {
  return queryOne(db, `${LIST} AND l.id = $2 GROUP BY l.id`, [userId, listId]);
}

/** Serializes list creation per learner and course, so the list limit holds. */
export async function lockCourseLists(db: Queryable, userId: number, courseId: number) {
  await query(db, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
    `study_lists:${userId}:${courseId}`,
  ]);
}

export async function countStudyLists(db: Queryable, userId: number, courseId: number) {
  const row = await queryOne<{ n: number }>(
    db,
    `SELECT count(*)::int AS n FROM study_lists WHERE user_id = $1 AND course_id = $2`,
    [userId, courseId],
  );
  return row!.n;
}

/** FR-250: a new list; a duplicate name for the learner and course raises 23505. */
export function insertStudyList(
  db: Queryable,
  userId: number,
  courseId: number,
  name: string,
): Promise<{ id: number }> {
  return insertReturning(
    db,
    `INSERT INTO study_lists (user_id, course_id, name) VALUES ($1, $2, $3) RETURNING id`,
    [userId, courseId, name],
  );
}

/** FR-250: renames the learner's list; null when it is not theirs. A duplicate raises 23505. */
export function renameStudyList(
  db: Queryable,
  userId: number,
  listId: number,
  name: string,
): Promise<{ id: number } | null> {
  return queryOne(
    db,
    `UPDATE study_lists SET name = $3, updated_at = now()
      WHERE id = $2 AND user_id = $1 RETURNING id`,
    [userId, listId, name],
  );
}

/** FR-250: deletes the learner's list, its items and its open session; whether it was theirs. */
export async function deleteStudyList(db: Queryable, userId: number, listId: number) {
  const rows = await query(
    db,
    `DELETE FROM study_lists WHERE id = $2 AND user_id = $1 RETURNING id`,
    [userId, listId],
  );
  return rows.length > 0;
}

/**
 * Locks the learner's list row, so item adds on it run one at a time and the item limit holds.
 * Null when the list is not theirs.
 */
export function lockStudyList(
  db: Queryable,
  userId: number,
  listId: number,
): Promise<{ id: number; course_id: number; items: number } | null> {
  return queryOne(
    db,
    `SELECT l.id, l.course_id,
            (SELECT count(*)::int FROM study_list_items li
               JOIN items i ON i.id = li.item_id AND i.archived_at IS NULL
              WHERE li.list_id = l.id) AS items
       FROM study_lists l
      WHERE l.id = $2 AND l.user_id = $1
      FOR UPDATE`,
    [userId, listId],
  );
}

/** FR-250: an active item of the course, by key. */
export function findCourseItem(
  db: Queryable,
  courseId: number,
  key: string,
): Promise<{ id: number } | null> {
  return queryOne(
    db,
    `SELECT id FROM items WHERE course_id = $1 AND key = $2 AND archived_at IS NULL`,
    [courseId, key],
  );
}

/** Whether the list already holds the item. */
export async function hasStudyListItem(db: Queryable, listId: number, itemId: number) {
  const row = await queryOne(
    db,
    `SELECT 1 AS found FROM study_list_items WHERE list_id = $1 AND item_id = $2`,
    [listId, itemId],
  );
  return row !== null;
}

/** FR-250: adds the item to the list; adding it again changes nothing. */
export async function insertStudyListItem(db: Queryable, listId: number, itemId: number) {
  await query(
    db,
    `INSERT INTO study_list_items (list_id, item_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [listId, itemId],
  );
}

/** FR-250: removes the item (by key) from the list; removing one not there changes nothing. */
export async function deleteStudyListItem(db: Queryable, listId: number, itemKey: string) {
  await query(
    db,
    `DELETE FROM study_list_items li USING items i
      WHERE li.list_id = $1 AND i.id = li.item_id AND i.key = $2`,
    [listId, itemKey],
  );
}

/**
 * FR-250: the list's active items, oldest added first, with the learner's lowest facet stage and
 * the first published lesson in path order that teaches each (null when none does).
 */
export function listStudyListItems(
  db: Queryable,
  userId: number,
  listId: number,
): Promise<
  (ItemRow & {
    stage: number | null;
    level_code_taught: string | null;
    unit_title: string | null;
    lesson_title: string | null;
  })[]
> {
  return query(
    db,
    `SELECT i.*,
            (SELECT min(p.stage)::int FROM item_progress p
              WHERE p.user_id = $1 AND p.item_id = i.id) AS stage,
            t.level_code_taught, t.unit_title, t.lesson_title
       FROM study_list_items li
       JOIN items i ON i.id = li.item_id AND i.archived_at IS NULL
       LEFT JOIN LATERAL (
         SELECT s.level_code AS level_code_taught, u.title AS unit_title, l.title AS lesson_title
           FROM lesson_items x
           JOIN lessons l ON l.id = x.lesson_id AND l.status = 'published'
                         AND l.archived_at IS NULL
           JOIN units u ON u.id = l.unit_id AND u.status = 'published' AND u.archived_at IS NULL
           JOIN sections s ON s.id = u.section_id AND s.archived_at IS NULL
          WHERE x.item_id = i.id
          ORDER BY s.position, u.position, l.position
          LIMIT 1) t ON true
      WHERE li.list_id = $2
      ORDER BY li.added_at, i.id`,
    [userId, listId],
  );
}
