import type { Queryable } from '../../db/db';
import { query, queryOne } from '../../db/db';
import type { ItemRow } from '../content/rows';

// Hand-written SQL for study by topic (FR-245, SDD section 8). Topic sessions live in the lessons
// module, with the other sessions.

export interface TopicRow {
  id: number;
  key: string;
  course_id: number;
  title: string;
  icon: string;
  learned: number;
  total: number;
}

const TOPIC = `SELECT t.id, t.key, t.course_id, t.title, t.icon,
         count(i.id) FILTER (WHERE EXISTS (SELECT 1 FROM item_progress p
                                            WHERE p.user_id = $1 AND p.item_id = i.id))::int
           AS learned,
         count(i.id)::int AS total
    FROM topics t
    JOIN enrollments e ON e.course_id = t.course_id AND e.user_id = $1
    JOIN courses c ON c.id = t.course_id AND c.status = 'published' -- #383: not a draft's topics
    LEFT JOIN item_topics it ON it.topic_id = t.id
    LEFT JOIN items i ON i.id = it.item_id AND i.archived_at IS NULL
   WHERE t.archived_at IS NULL`;

/** FR-245: the active topics of the learner's enrolled courses, with learned and total words. */
export function listTopics(db: Queryable, userId: number): Promise<TopicRow[]> {
  return query(
    db,
    `${TOPIC}
     GROUP BY t.id
     ORDER BY t.course_id, t.position`,
    [userId],
  );
}

/** FR-245: one active topic of an enrolled course, as listTopics counts it. */
export function findTopic(db: Queryable, userId: number, key: string): Promise<TopicRow | null> {
  return queryOne(db, `${TOPIC} AND t.key = $2 GROUP BY t.id`, [userId, key]);
}

/**
 * FR-245: the topic's active words, with the learner's lowest facet stage and whether a published
 * lesson teaches each, in item order.
 */
export function listTopicWords(
  db: Queryable,
  userId: number,
  topicId: number,
): Promise<(ItemRow & { stage: number | null; taught: boolean })[]> {
  return query(
    db,
    `SELECT i.*,
            (SELECT min(p.stage)::int FROM item_progress p
              WHERE p.user_id = $1 AND p.item_id = i.id) AS stage,
            EXISTS (SELECT 1 FROM lesson_items li
                      JOIN lessons l ON l.id = li.lesson_id AND l.status = 'published'
                                    AND l.archived_at IS NULL
                      JOIN units u ON u.id = l.unit_id AND u.status = 'published'
                                  AND u.archived_at IS NULL
                      JOIN sections s ON s.id = u.section_id AND s.archived_at IS NULL
                     WHERE li.item_id = i.id) AS taught
       FROM item_topics it
       JOIN items i ON i.id = it.item_id AND i.archived_at IS NULL
      WHERE it.topic_id = $2
      ORDER BY i.id`,
    [userId, topicId],
  );
}
