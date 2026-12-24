import type { SentenceCredit, Tile } from '@manabi/core';
import type { Queryable } from '../../db/db';
import { query, queryOne } from '../../db/db';
import type { ItemLinkKind } from '@manabi/core';
import type { ItemRow, JsonObject } from '../content/rows';

// Hand-written SQL for the library (FR-075, FR-092, FR-102; SDD section 8). Item `data` is read
// merged with `overrides` (DR-09), the same shallow merge the content service applies.

export interface LibraryItemRow {
  id: number;
  key: string;
  type: string;
  level_code: string | null;
  data: JsonObject;
  /** FR-102: the learner's lowest facet stage; null when not started. */
  stage: number | null;
}

const STAGE = `LEFT JOIN LATERAL (
    SELECT min(p.stage)::int AS stage FROM item_progress p
     WHERE p.user_id = $1 AND p.item_id = i.id) s ON true`;
const ITEM = `i.id, i.key, i.type, i.level_code, i.data || i.overrides AS data, s.stage`;

export interface ItemFilters {
  courseId: number;
  userId: number;
  type: string | null;
  level: string | null;
  strokeCount: number | null;
  radical: string | null;
  /** A LIKE pattern over `search_text`, already escaped. */
  pattern: string | null;
  notStarted: boolean;
  /** Inclusive stage range, or null. */
  stages: readonly [number, number] | null;
  afterId: number | null;
  limit: number;
}

export function listItems(db: Queryable, f: ItemFilters): Promise<LibraryItemRow[]> {
  return query<LibraryItemRow>(
    db,
    `SELECT ${ITEM}
       FROM items i ${STAGE}
      WHERE i.course_id = $2 AND i.archived_at IS NULL
        AND ($3::text IS NULL OR i.type = $3)
        AND ($4::text IS NULL OR i.level_code = $4)
        AND ($5::int IS NULL OR i.stroke_count = $5)
        AND ($6::text IS NULL OR i.radical = $6)
        AND ($7::text IS NULL OR i.search_text LIKE $7)
        AND (NOT $8::boolean OR s.stage IS NULL)
        AND ($9::int IS NULL OR s.stage BETWEEN $9 AND $10)
        AND ($11::bigint IS NULL OR i.id > $11)
      ORDER BY i.id
      LIMIT $12`,
    [
      f.userId,
      f.courseId,
      f.type,
      f.level,
      f.strokeCount,
      f.radical,
      f.pattern,
      f.notStarted,
      f.stages?.[0] ?? null,
      f.stages?.[1] ?? null,
      f.afterId,
      f.limit,
    ],
  );
}

/** FR-140: a course's kanji whose lowest facet stage for the learner is 4 or above. */
export function listLearnedKanji(
  db: Queryable,
  userId: number,
  courseId: number,
): Promise<{ key: string }[]> {
  return query(
    db,
    `SELECT i.key FROM items i
      WHERE i.course_id = $2 AND i.type = 'kanji' AND i.archived_at IS NULL
        AND (SELECT min(p.stage) FROM item_progress p
              WHERE p.user_id = $1 AND p.item_id = i.id) >= 4
      ORDER BY i.id`,
    [userId, courseId],
  );
}

export function findItem(
  db: Queryable,
  userId: number,
  key: string,
): Promise<(LibraryItemRow & { course_id: number; taught: boolean; note: string | null }) | null> {
  return queryOne(
    db,
    `SELECT ${ITEM}, i.course_id,
            (SELECT n.body FROM user_notes n WHERE n.user_id = $1 AND n.item_id = i.id) AS note,
            EXISTS (SELECT 1 FROM lesson_items li
                      JOIN lessons l ON l.id = li.lesson_id AND l.status = 'published'
                                    AND l.archived_at IS NULL
                      JOIN units u ON u.id = l.unit_id AND u.status = 'published'
                                  AND u.archived_at IS NULL
                      JOIN sections s ON s.id = u.section_id AND s.archived_at IS NULL
                     WHERE li.item_id = i.id) AS taught
       FROM items i ${STAGE} WHERE i.key = $2 AND i.archived_at IS NULL`,
    [userId, key],
  );
}

export function listFacets(
  db: Queryable,
  userId: number,
  itemId: number,
): Promise<{ facet: string; stage: number; due_at: Date | null }[]> {
  return query(
    db,
    `SELECT facet, stage, due_at FROM item_progress
      WHERE user_id = $1 AND item_id = $2 ORDER BY facet`,
    [userId, itemId],
  );
}

export interface LinkRow extends LibraryItemRow {
  kind: ItemLinkKind;
  direction: 'outgoing' | 'incoming';
}

export function listLinks(db: Queryable, userId: number, itemId: number): Promise<LinkRow[]> {
  return query<LinkRow>(
    db,
    `SELECT l.kind, CASE WHEN l.from_item_id = $2 THEN 'outgoing' ELSE 'incoming' END AS direction,
            ${ITEM}
       FROM item_links l
       JOIN items i
         ON i.id = CASE WHEN l.from_item_id = $2 THEN l.to_item_id ELSE l.from_item_id END
       ${STAGE}
      WHERE (l.from_item_id = $2 OR l.to_item_id = $2) AND i.archived_at IS NULL
      ORDER BY l.kind, direction, i.id`,
    [userId, itemId],
  );
}

export interface ExampleSentenceRow {
  id: number;
  text: string;
  translation: string;
  tokens: Tile[];
  credit: SentenceCredit | null;
}

/**
 * Up to 5 sentences using the item, a word containing it (a kanji's words) or, for a grammar
 * point, detecting it. Flagged and challenging sentences are left out; reviewed ones come first,
 * then the shortest. "Challenging" is derived as the Tatoeba importer does (FR-236): the grammar
 * level ranks above the vocabulary level by section order, a sentence with no counted words
 * ranking below every level, unless the author overrode it.
 * shortcut: the OR over grammar and sentence_items filters all the course's sentences; split it
 * into two indexed branches if item detail nears NFR-01's 300 ms.
 */
export function listExampleSentences(
  db: Queryable,
  item: { id: number; key: string; course_id: number },
): Promise<ExampleSentenceRow[]> {
  return query<ExampleSentenceRow>(
    db,
    `WITH levels AS (
       SELECT level_code, min(position) AS rank FROM sections
        WHERE course_id = $1 AND archived_at IS NULL
        GROUP BY level_code
     ), uses AS (
       SELECT $2::bigint AS item_id
       UNION SELECT l.from_item_id FROM item_links l JOIN items w ON w.id = l.from_item_id
              WHERE l.to_item_id = $2 AND l.kind = 'contains' AND w.archived_at IS NULL
     ), candidates AS (
       -- By index, one kind at a time: an OR of the two would scan every sentence (NFR-01).
       SELECT si.sentence_id AS id FROM sentence_items si JOIN uses u ON u.item_id = si.item_id
       UNION SELECT id FROM sentences WHERE grammar ? $3
     )
     -- FR-239: the source credit shown with each sentence.
     SELECT s.id, s.text, s.translation, s.tokens,
            CASE WHEN s.source IS NOT NULL THEN jsonb_build_object('source', s.source,
              'attribution', s.attribution, 'edited', s.edited,
              'translationEdited', s.translation_edited) END AS credit
       FROM candidates c
       JOIN sentences s ON s.id = c.id
      WHERE s.course_id = $1 AND s.archived_at IS NULL AND s.story_id IS NULL
        AND s.review_status <> 'flagged'
        AND NOT coalesce(s.challenge_override,
              (SELECT rank FROM levels WHERE level_code = s.grammar_level_code)
              > coalesce((SELECT rank FROM levels WHERE level_code = s.vocab_level_code), -1),
              false)
      ORDER BY s.review_status = 'reviewed' DESC, char_length(s.text), s.id
      LIMIT 5`,
    [item.course_id, item.id, item.key],
  );
}

// Library fields (search terms, stroke count, radical) are stored on the item at every write.

export function listItemsForLibraryFields(
  db: Queryable,
  courseId: number,
  keys: readonly string[] | null,
  onlyMissing: boolean,
): Promise<{ id: number; type: string; data: JsonObject }[]> {
  return query(
    db,
    `SELECT id, type, data || overrides AS data FROM items
      WHERE course_id = $1 AND ($2::text[] IS NULL OR key = ANY ($2))
        AND (NOT $3::boolean OR search_text IS NULL)`,
    [courseId, keys, onlyMissing],
  );
}

export async function setLibraryFields(
  db: Queryable,
  rows: readonly {
    id: number;
    searchText: string;
    strokeCount: number | null;
    radical: string | null;
  }[],
): Promise<void> {
  if (rows.length === 0) return;
  await query(
    db,
    `UPDATE items SET search_text = t.search_text, stroke_count = t.stroke_count, radical = t.radical
       FROM unnest($1::bigint[], $2::text[], $3::smallint[], $4::text[])
            AS t (id, search_text, stroke_count, radical)
      WHERE items.id = t.id
        AND (items.search_text, items.stroke_count, items.radical)
            IS DISTINCT FROM (t.search_text, t.stroke_count, t.radical)`,
    [
      rows.map((r) => r.id),
      rows.map((r) => r.searchText),
      rows.map((r) => r.strokeCount),
      rows.map((r) => r.radical),
    ],
  );
}

/** Courses with items whose library fields were never written (existing items at migration). */
export function listCoursesMissingLibraryFields(db: Queryable): Promise<{ id: number }[]> {
  return query(
    db,
    `SELECT id FROM courses c
      WHERE EXISTS (SELECT 1 FROM items i WHERE i.course_id = c.id AND i.search_text IS NULL)`,
  );
}

/** FR-093: items of visible courses of the plugin; admins also see drafts, as in the library. */
const DEFINABLE = `JOIN courses c ON c.id = i.course_id AND c.plugin = $2
                     AND (c.status = 'published' OR $3)
                   WHERE i.archived_at IS NULL`;

/** FR-093: the active items with these ids. */
export function listDefinableItems(
  db: Queryable,
  ids: readonly number[],
  plugin: string,
  drafts: boolean,
): Promise<ItemRow[]> {
  return query<ItemRow>(db, `SELECT i.* FROM items i ${DEFINABLE} AND i.id = ANY($1::bigint[])`, [
    ids,
    plugin,
    drafts,
  ]);
}

/**
 * FR-093: per lookup key, the first active item (by id) filed under it: the item with that key,
 * or for a key ending in `:` (a prefix), the items whose keys start with it.
 * shortcut: a prefix key scans the plugin's items (exact keys use the unique index); plugins
 * send prefixes for single tiles only. Add a text_pattern_ops index on items.key if it gets slow.
 */
export function findItemsByKeys(
  db: Queryable,
  keys: readonly string[],
  plugin: string,
  drafts: boolean,
): Promise<(ItemRow & { lookup: string })[]> {
  return query<ItemRow & { lookup: string }>(
    db,
    `SELECT DISTINCT ON (k.lookup) k.lookup, i.*
       FROM (SELECT k.lookup, i.id
               FROM unnest($1::text[]) AS k(lookup) JOIN items i ON i.key = k.lookup
             UNION ALL
             SELECT k.lookup, i.id
               FROM unnest($1::text[]) AS k(lookup)
               JOIN items i ON right(k.lookup, 1) = ':' AND starts_with(i.key, k.lookup)) k
       JOIN items i ON i.id = k.id
       ${DEFINABLE}
      ORDER BY k.lookup, i.id`,
    [keys, plugin, drafts],
  );
}

/** FR-076: saves the learner's note on the item. */
export async function upsertNote(
  db: Queryable,
  userId: number,
  itemId: number,
  body: string,
): Promise<void> {
  await query(
    db,
    `INSERT INTO user_notes (user_id, item_id, body) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, item_id) DO UPDATE SET body = EXCLUDED.body, updated_at = now()`,
    [userId, itemId, body],
  );
}

/** FR-076: clears the learner's note on the item. */
export async function deleteNote(db: Queryable, userId: number, itemId: number): Promise<void> {
  await query(db, `DELETE FROM user_notes WHERE user_id = $1 AND item_id = $2`, [userId, itemId]);
}
