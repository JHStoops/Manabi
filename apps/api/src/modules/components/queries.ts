import type { Queryable } from '../../db/db';
import { query } from '../../db/db';
import type { ItemRow } from '../content/rows';

// Hand-written SQL for study by component (FR-248, SDD section 8). A component is the radical the
// course plugin stores on a character item (`items.radical`, FR-075); its family is the course's
// active items with it. Component sessions live in the lessons module, with the other sessions.

const LEARNED = `EXISTS (SELECT 1 FROM item_progress p WHERE p.user_id = $1 AND p.item_id = i.id)`;

/** FR-248: the course's components with at least 2 active family members, largest first. */
export function listComponents(
  db: Queryable,
  userId: number,
  courseId: number,
): Promise<{ component: string; learned: number; total: number }[]> {
  return query(
    db,
    `SELECT i.radical AS component,
            count(*) FILTER (WHERE ${LEARNED})::int AS learned,
            count(*)::int AS total
       FROM items i
      WHERE i.course_id = $2 AND i.radical IS NOT NULL AND i.archived_at IS NULL
      GROUP BY i.radical
     HAVING count(*) >= 2
      ORDER BY count(*) DESC, i.radical`,
    [userId, courseId],
  );
}

/**
 * FR-248: the component's active family in the course, with the learner's lowest facet stage,
 * whether they learned each and whether a published lesson teaches each, in item order.
 */
export function listFamily(
  db: Queryable,
  userId: number,
  courseId: number,
  component: string,
): Promise<(ItemRow & { stage: number | null; learned: boolean; taught: boolean })[]> {
  return query(
    db,
    `SELECT i.*,
            (SELECT min(p.stage)::int FROM item_progress p
              WHERE p.user_id = $1 AND p.item_id = i.id) AS stage,
            ${LEARNED} AS learned,
            EXISTS (SELECT 1 FROM lesson_items li
                      JOIN lessons l ON l.id = li.lesson_id AND l.status = 'published'
                                    AND l.archived_at IS NULL
                      JOIN units u ON u.id = l.unit_id AND u.status = 'published'
                                  AND u.archived_at IS NULL
                      JOIN sections s ON s.id = u.section_id AND s.archived_at IS NULL
                     WHERE li.item_id = i.id) AS taught
       FROM items i
      WHERE i.course_id = $2 AND i.radical = $3 AND i.archived_at IS NULL
      ORDER BY i.id`,
    [userId, courseId, component],
  );
}
