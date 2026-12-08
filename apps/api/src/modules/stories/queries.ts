import type { Tile } from '@manabi/core';
import type { Queryable } from '../../db/db';
import { query, queryOne } from '../../db/db';
import type { ItemRow } from '../content/rows';

// Hand-written SQL for short stories (FR-253, SDD section 8). Question sessions live in the
// lessons module, with the other sessions.

export interface StoryRow {
  id: number;
  key: string;
  course_id: number;
  plugin: string;
  title: string;
  icon: string | null;
  level_code: string;
  /** The recommended unit's title, when the learner has not finished that unit. */
  beyond_unit: string | null;
  sentence_count: number;
  position: number;
  question_count: number;
  source: string;
  licence: string;
  url: string | null;
}

const STORY = `SELECT st.id, st.key, st.course_id, c.plugin, st.title, st.icon, sec.level_code,
         CASE WHEN uc.unit_id IS NULL THEN u.title END AS beyond_unit,
         (SELECT count(*)::int FROM sentences s
           WHERE s.story_id = st.id AND s.archived_at IS NULL) AS sentence_count,
         coalesce(sp.position, 0) AS position,
         jsonb_array_length(st.questions) AS question_count,
         st.source, st.licence, st.url
    FROM stories st
    JOIN enrollments e ON e.course_id = st.course_id AND e.user_id = $1
    JOIN courses c ON c.id = st.course_id
    JOIN units u ON u.id = st.recommended_unit_id
    JOIN sections sec ON sec.id = u.section_id
    LEFT JOIN unit_completions uc ON uc.unit_id = u.id AND uc.user_id = $1
    LEFT JOIN story_progress sp ON sp.story_id = st.id AND sp.user_id = $1
   WHERE st.archived_at IS NULL
     AND EXISTS (SELECT 1 FROM sentences s WHERE s.story_id = st.id AND s.archived_at IS NULL)`;

/** FR-253: the active stories of the learner's enrolled courses, in path order. */
export function listStories(db: Queryable, userId: number): Promise<StoryRow[]> {
  return query(db, `${STORY} ORDER BY st.course_id, sec.position, u.position, st.key`, [userId]);
}

/** FR-253: one active story of an enrolled course, as listStories gives it. */
export function findStory(db: Queryable, userId: number, key: string): Promise<StoryRow | null> {
  return queryOne(db, `${STORY} AND st.key = $2`, [userId, key]);
}

export interface StorySentenceRow {
  id: number;
  text: string;
  translation: string;
  tokens: Tile[];
  story_paragraph: number;
}

/** FR-253: the story's active sentences in reading order. */
export function listStorySentences(db: Queryable, storyId: number): Promise<StorySentenceRow[]> {
  return query(
    db,
    `SELECT id, text, translation, tokens, story_paragraph FROM sentences
      WHERE story_id = $1 AND archived_at IS NULL
      ORDER BY story_position`,
    [storyId],
  );
}

/** FR-140: the story's active items whose lowest facet stage for the learner is 4 or above. */
export function listLearnedStoryItems(
  db: Queryable,
  userId: number,
  storyId: number,
): Promise<ItemRow[]> {
  return query(
    db,
    `SELECT i.* FROM items i
      WHERE i.archived_at IS NULL
        AND EXISTS (SELECT 1 FROM sentence_items si JOIN sentences s ON s.id = si.sentence_id
                     WHERE si.item_id = i.id AND s.story_id = $2 AND s.archived_at IS NULL)
        AND (SELECT min(p.stage) FROM item_progress p
              WHERE p.user_id = $1 AND p.item_id = i.id) >= 4
      ORDER BY i.id`,
    [userId, storyId],
  );
}

/** FR-253: keeps the furthest position read, at most the story's sentence count. */
export async function saveProgress(
  db: Queryable,
  userId: number,
  storyId: number,
  position: number,
  sentenceCount: number,
): Promise<number> {
  const row = await queryOne<{ position: number }>(
    db,
    `INSERT INTO story_progress (user_id, story_id, position)
     VALUES ($1, $2, LEAST($3::int, $4::int))
     ON CONFLICT (user_id, story_id) DO UPDATE
       SET position = LEAST(GREATEST(story_progress.position, EXCLUDED.position), $4::int),
           updated_at = now()
     RETURNING position`,
    [userId, storyId, position, sentenceCount],
  );
  return row!.position;
}
