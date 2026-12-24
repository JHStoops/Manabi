import type { LessonType, PublishStatus } from '@manabi/core';
import type { Queryable } from '../../db/db';
import { insertReturning, query, queryOne } from '../../db/db';
import type { LessonRow, SectionRow, UnitRow } from '../content/rows';

// Hand-written, parameterized SQL for the course editor (FR-220, FR-225). Nothing here
// writes to a progress table.

/** The course's active sections in order, each with its number of active units. */
export function listSectionsWithCounts(
  db: Queryable,
  courseId: number,
): Promise<(SectionRow & { unit_count: number })[]> {
  return query(
    db,
    `SELECT s.*, (SELECT count(*)::int FROM units u
                   WHERE u.section_id = s.id AND u.archived_at IS NULL) AS unit_count
       FROM sections s WHERE s.course_id = $1 AND s.archived_at IS NULL ORDER BY s.position`,
    [courseId],
  );
}

/** The section's active units in order, each with its number of active lessons. */
export function listUnitsWithCounts(
  db: Queryable,
  sectionId: number,
): Promise<(UnitRow & { lesson_count: number })[]> {
  return query(
    db,
    `SELECT u.*, (SELECT count(*)::int FROM lessons l
                   WHERE l.unit_id = u.id AND l.archived_at IS NULL) AS lesson_count
       FROM units u WHERE u.section_id = $1 AND u.archived_at IS NULL ORDER BY u.position`,
    [sectionId],
  );
}

/** The unit's active lessons in order. */
export function listUnitLessons(db: Queryable, unitId: number): Promise<LessonRow[]> {
  return query<LessonRow>(
    db,
    `SELECT * FROM lessons WHERE unit_id = $1 AND archived_at IS NULL ORDER BY position`,
    [unitId],
  );
}

type WithCourse = { course_id: number; course_title: string };
type WithSection = WithCourse & { section_title: string };

/** An active section, with its course. */
export function findSection(db: Queryable, id: number): Promise<(SectionRow & WithCourse) | null> {
  return queryOne(
    db,
    `SELECT s.*, c.title AS course_title
       FROM sections s JOIN courses c ON c.id = s.course_id
      WHERE s.id = $1 AND s.archived_at IS NULL`,
    [id],
  );
}

/** An active unit in an active section, with its section and course. */
export function findUnit(db: Queryable, id: number): Promise<(UnitRow & WithSection) | null> {
  return queryOne(
    db,
    `SELECT u.*, s.course_id, s.title AS section_title, c.title AS course_title
       FROM units u JOIN sections s ON s.id = u.section_id JOIN courses c ON c.id = s.course_id
      WHERE u.id = $1 AND u.archived_at IS NULL AND s.archived_at IS NULL`,
    [id],
  );
}

/** An active lesson in an active unit and section. */
export function findLesson(db: Queryable, id: number): Promise<LessonRow | null> {
  return queryOne(
    db,
    `SELECT l.*
       FROM lessons l JOIN units u ON u.id = l.unit_id JOIN sections s ON s.id = u.section_id
      WHERE l.id = $1 AND l.archived_at IS NULL AND u.archived_at IS NULL
        AND s.archived_at IS NULL`,
    [id],
  );
}

// New rows go after every sibling, archived ones included, since archived rows keep their slot.
// The parent row lock serializes concurrent adds so they cannot compute the same position.

export async function insertSection(
  db: Queryable,
  s: { courseId: number; key: string; title: string; levelCode: string },
): Promise<void> {
  await db.query('SELECT 1 FROM courses WHERE id = $1 FOR UPDATE', [s.courseId]);
  await insertReturning(
    db,
    `INSERT INTO sections (course_id, key, position, title, level_code)
     VALUES ($1, $2, (SELECT coalesce(max(position) + 1, 0) FROM sections WHERE course_id = $1),
             $3, $4)
     RETURNING id`,
    [s.courseId, s.key, s.title, s.levelCode],
  );
}

export async function insertUnit(
  db: Queryable,
  u: { sectionId: number; key: string; title: string },
): Promise<void> {
  await db.query('SELECT 1 FROM sections WHERE id = $1 FOR UPDATE', [u.sectionId]);
  await insertReturning(
    db,
    `INSERT INTO units (section_id, key, position, title)
     VALUES ($1, $2, (SELECT coalesce(max(position) + 1, 0) FROM units WHERE section_id = $1), $3)
     RETURNING id`,
    [u.sectionId, u.key, u.title],
  );
}

export async function insertLesson(
  db: Queryable,
  l: { unitId: number; key: string; type: LessonType; title: string; rounds: number },
): Promise<void> {
  await db.query('SELECT 1 FROM units WHERE id = $1 FOR UPDATE', [l.unitId]);
  await insertReturning(
    db,
    `INSERT INTO lessons (unit_id, key, position, type, title, rounds)
     VALUES ($1, $2, (SELECT coalesce(max(position) + 1, 0) FROM lessons WHERE unit_id = $1),
             $3, $4, $5)
     RETURNING id`,
    [l.unitId, l.key, l.type, l.title, l.rounds],
  );
}

// Updates leave a field unchanged when its value is null.

export async function updateSection(
  db: Queryable,
  id: number,
  s: { title?: string; levelCode?: string },
): Promise<void> {
  await query(
    db,
    `UPDATE sections SET title = coalesce($2, title), level_code = coalesce($3, level_code),
            updated_at = now()
      WHERE id = $1`,
    [id, s.title ?? null, s.levelCode ?? null],
  );
}

export async function updateUnit(
  db: Queryable,
  id: number,
  u: { title?: string; status?: PublishStatus },
): Promise<void> {
  await query(
    db,
    `UPDATE units SET title = coalesce($2, title), status = coalesce($3, status),
            updated_at = now()
      WHERE id = $1`,
    [id, u.title ?? null, u.status ?? null],
  );
}

export async function updateLesson(
  db: Queryable,
  id: number,
  l: { title?: string; type?: LessonType; status?: PublishStatus; rounds?: number },
): Promise<void> {
  await query(
    db,
    `UPDATE lessons SET title = coalesce($2, title), type = coalesce($3, type),
            status = coalesce($4, status),
            -- FR-257: a new type brings its own number of rounds; the same type keeps the pack's.
            rounds = CASE WHEN $3 <> type THEN coalesce($5, rounds) ELSE rounds END,
            updated_at = now()
      WHERE id = $1`,
    [id, l.title ?? null, l.type ?? null, l.status ?? null, l.rounds ?? null],
  );
}

// Reordering: the sibling ids, active first in position order and archived ones after them, and
// a statement that numbers them 0, 1, 2... in the given order. Callers defer the position
// constraints (deferPositionChecks) for the swap.

type Sibling = { id: number; archived: boolean };

export function listSectionSiblings(db: Queryable, courseId: number): Promise<Sibling[]> {
  return query(
    db,
    `SELECT id, archived_at IS NOT NULL AS archived FROM sections WHERE course_id = $1
      ORDER BY archived_at IS NOT NULL, position`,
    [courseId],
  );
}

export function listUnitSiblings(db: Queryable, sectionId: number): Promise<Sibling[]> {
  return query(
    db,
    `SELECT id, archived_at IS NOT NULL AS archived FROM units WHERE section_id = $1
      ORDER BY archived_at IS NOT NULL, position`,
    [sectionId],
  );
}

export function listLessonSiblings(db: Queryable, unitId: number): Promise<Sibling[]> {
  return query(
    db,
    `SELECT id, archived_at IS NOT NULL AS archived FROM lessons WHERE unit_id = $1
      ORDER BY archived_at IS NOT NULL, position`,
    [unitId],
  );
}

export async function setSectionPositions(db: Queryable, ids: number[]): Promise<void> {
  await query(
    db,
    `UPDATE sections s SET position = o.n - 1, updated_at = now()
       FROM unnest($1::bigint[]) WITH ORDINALITY AS o (id, n) WHERE s.id = o.id`,
    [ids],
  );
}

export async function setUnitPositions(db: Queryable, ids: number[]): Promise<void> {
  await query(
    db,
    `UPDATE units u SET position = o.n - 1, updated_at = now()
       FROM unnest($1::bigint[]) WITH ORDINALITY AS o (id, n) WHERE u.id = o.id`,
    [ids],
  );
}

export async function setLessonPositions(db: Queryable, ids: number[]): Promise<void> {
  await query(
    db,
    `UPDATE lessons l SET position = o.n - 1, updated_at = now()
       FROM unnest($1::bigint[]) WITH ORDINALITY AS o (id, n) WHERE l.id = o.id`,
    [ids],
  );
}

// Deleting removes the row with its lessons' exercises and lesson items. Progress tables refer
// to lessons and units with ON DELETE RESTRICT, so the caller runs these in a savepoint and
// archives instead when they fail (FR-225).

export async function deleteSection(db: Queryable, id: number): Promise<void> {
  await query(
    db,
    `DELETE FROM exercises WHERE lesson_id IN
       (SELECT l.id FROM lessons l JOIN units u ON u.id = l.unit_id WHERE u.section_id = $1)`,
    [id],
  );
  await query(
    db,
    `DELETE FROM lessons WHERE unit_id IN (SELECT id FROM units WHERE section_id = $1)`,
    [id],
  );
  await query(db, `DELETE FROM units WHERE section_id = $1`, [id]);
  await query(db, `DELETE FROM sections WHERE id = $1`, [id]);
}

export async function deleteUnit(db: Queryable, id: number): Promise<void> {
  await query(
    db,
    `DELETE FROM exercises WHERE lesson_id IN (SELECT id FROM lessons WHERE unit_id = $1)`,
    [id],
  );
  await query(db, `DELETE FROM lessons WHERE unit_id = $1`, [id]);
  await query(db, `DELETE FROM units WHERE id = $1`, [id]);
}

export async function deleteLesson(db: Queryable, id: number): Promise<void> {
  await query(db, `DELETE FROM exercises WHERE lesson_id = $1`, [id]);
  await query(db, `DELETE FROM lessons WHERE id = $1`, [id]);
}

export async function archiveSection(db: Queryable, id: number): Promise<void> {
  await query(db, `UPDATE sections SET archived_at = now(), updated_at = now() WHERE id = $1`, [
    id,
  ]);
}

export async function archiveUnit(db: Queryable, id: number): Promise<void> {
  await query(db, `UPDATE units SET archived_at = now(), updated_at = now() WHERE id = $1`, [id]);
}

export async function archiveLesson(db: Queryable, id: number): Promise<void> {
  await query(db, `UPDATE lessons SET archived_at = now(), updated_at = now() WHERE id = $1`, [id]);
}

export async function savepoint(db: Queryable): Promise<void> {
  await query(db, `SAVEPOINT authoring_delete`);
}

export async function rollbackToSavepoint(db: Queryable): Promise<void> {
  await query(db, `ROLLBACK TO SAVEPOINT authoring_delete`);
}
