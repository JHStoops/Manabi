import type { DictionaryData } from '@manabi/core';
import type { DictionaryImport } from '@manabi/importers';
import type { ExampleSentenceRow } from '../library/queries';
import type { Queryable } from '../../db/db';
import { query } from '../../db/db';

// Hand-written SQL for the full dictionary (FR-263, FR-264). It never touches a progress table.

export interface DictionaryCounts {
  added: number;
  updated: number;
}

/**
 * Upserts entries by their dataset id and replaces the search forms of those that changed; an
 * identical entry is not written. `forms` and `meanings` are already folded.
 */
export async function upsertEntries(
  db: Queryable,
  courseId: number,
  entries: DictionaryImport[],
): Promise<DictionaryCounts> {
  const [row] = await query<DictionaryCounts>(
    db,
    `WITH t AS (
       SELECT * FROM jsonb_to_recordset($2::jsonb) AS t (
         "sourceId" text, written text, reading text, data jsonb, common boolean, crude boolean,
         characters text[], forms text[], meanings text[])
     ), upserted AS (
       INSERT INTO dictionary_entries AS e (course_id, source_id, written, reading, data, common,
         crude, characters, meanings, meaning_words)
       SELECT $1, "sourceId", written, reading, data, common, crude, characters, meanings,
         to_tsvector('simple', array_to_string(meanings, ' '))
       FROM t
       ON CONFLICT (course_id, source_id) DO UPDATE SET written = EXCLUDED.written,
         reading = EXCLUDED.reading, data = EXCLUDED.data, common = EXCLUDED.common,
         crude = EXCLUDED.crude, characters = EXCLUDED.characters, meanings = EXCLUDED.meanings,
         meaning_words = EXCLUDED.meaning_words
       WHERE (e.written, e.reading, e.data, e.common, e.crude, e.characters, e.meanings)
         IS DISTINCT FROM (EXCLUDED.written, EXCLUDED.reading, EXCLUDED.data, EXCLUDED.common,
           EXCLUDED.crude, EXCLUDED.characters, EXCLUDED.meanings)
       RETURNING e.id, e.source_id, xmax = 0 AS inserted
     ), wanted AS (
       SELECT DISTINCT u.id, f.form FROM upserted u JOIN t ON t."sourceId" = u.source_id
       CROSS JOIN unnest(t.forms) AS f (form)
     ), dropped AS (
       DELETE FROM dictionary_forms d USING upserted u
       WHERE d.entry_id = u.id AND NOT u.inserted
         AND NOT EXISTS (SELECT 1 FROM wanted w WHERE w.id = d.entry_id AND w.form = d.form)
     ), stored AS (
       INSERT INTO dictionary_forms (entry_id, form) SELECT id, form FROM wanted
       ON CONFLICT DO NOTHING
     )
     SELECT count(*) FILTER (WHERE inserted)::int AS added,
       count(*) FILTER (WHERE NOT inserted)::int AS updated
     FROM upserted`,
    [courseId, JSON.stringify(entries)],
  );
  return row!;
}

/**
 * Deletes the course's entries that the dataset no longer has, with their clip rows (FR-263).
 * Returns how many entries.
 * shortcut: their clip files stay on the media volume (a few KB each); remove them here once a
 * dataset update drops many played entries.
 */
export async function deleteEntriesExcept(
  db: Queryable,
  courseId: number,
  sourceIds: string[],
): Promise<number> {
  const [row] = await query<{ removed: number }>(
    db,
    `WITH removed AS (
       DELETE FROM dictionary_entries e WHERE e.course_id = $1
         AND NOT EXISTS (SELECT 1 FROM unnest($2::text[]) AS k (id) WHERE k.id = e.source_id)
       RETURNING e.id),
     clips AS (
       DELETE FROM audio_assets a USING removed r
        WHERE a.owner_type = 'entry' AND a.owner_id = r.id)
     SELECT count(*)::int AS removed FROM removed`,
    [courseId, sourceIds],
  );
  return row!.removed;
}

/**
 * Refreshes the planner's statistics for `linkItems`. Autovacuum cannot see the rows of an open
 * import: if it runs in the middle of one, it records both tables as empty, and the join below then
 * compares every word with every entry (minutes instead of a moment).
 */
export async function analyzeForLinks(db: Queryable): Promise<void> {
  await query(db, 'ANALYZE items, dictionary_entries');
}

/** Links the course's words to the entries they came from. */
export async function linkItems(
  db: Queryable,
  courseId: number,
  links: { key: string; entryId: string }[],
): Promise<void> {
  await query(
    db,
    `INSERT INTO dictionary_items (item_id, entry_id)
     SELECT i.id, e.id FROM unnest($2::text[], $3::text[]) AS t (key, source_id)
     JOIN items i ON i.key = t.key AND i.course_id = $1
     JOIN dictionary_entries e ON e.course_id = $1 AND e.source_id = t.source_id
     ON CONFLICT (item_id) DO UPDATE SET entry_id = EXCLUDED.entry_id
       WHERE dictionary_items.entry_id <> EXCLUDED.entry_id`,
    [courseId, links.map((l) => l.key), links.map((l) => l.entryId)],
  );
}

export interface EntryRow {
  id: number;
  source_id: string;
  written: string;
  reading: string;
  data: DictionaryData;
  common: boolean;
  item_id: number | null;
  item_key: string | null;
  item_level: string | null;
  /** The search matched one of its forms exactly. */
  exact_form: boolean;
}

// `hits` holds entry ids with a rank. Each gets the easiest course word it stands for, then the order of FR-263: how well the
// search matched, course words by level, common words, and the dataset's order. `$1` is the course,
// `$2` whether to keep common words only, `$3` the limit and `$4` the offset.
const PAGE = `
  SELECT e.id, e.source_id, e.written, e.reading, e.data, e.common, w.id AS item_id, w.key AS item_key,
         w.level_code AS item_level, h.rank <= 0 AS exact_form
    FROM hits h
    JOIN dictionary_entries e ON e.id = h.id
    LEFT JOIN LATERAL (
      SELECT i.id, i.key, i.level_code, l.position
        FROM dictionary_items d
        JOIN items i ON i.id = d.item_id AND i.archived_at IS NULL
        LEFT JOIN levels l ON l.level_code = i.level_code
       WHERE d.entry_id = e.id
       ORDER BY l.position NULLS LAST, i.id LIMIT 1) w ON true
   WHERE e.course_id = $1 AND (NOT e.crude OR h.rank <= 0)
     AND (NOT $2::boolean OR e.common OR w.key IS NOT NULL)
   ORDER BY h.rank, w.position NULLS LAST, w.key IS NULL, e.common DESC, e.id
   LIMIT $3 OFFSET $4`;
const LEVELS = `levels AS MATERIALIZED (
    SELECT level_code, min(position) AS position FROM sections
     WHERE course_id = $1 AND archived_at IS NULL GROUP BY level_code)`;

export interface PageOptions {
  courseId: number;
  commonOnly: boolean;
  limit: number;
  offset: number;
}

/**
 * FR-263: entries matching a search, best first: a word written or read just so, then any form exactly (a
 * search for the Spanish como finds como before comer); a whole meaning, one of the first
 * listed before the others; the start of a form; every word of the search in the meanings; and
 * the same with the last word unfinished. `forms` and `meaning` are folded. A wholly crude entry
 * is found by its exact form only.
 */
export function searchEntries(
  db: Queryable,
  o: PageOptions & { forms: string[]; meaning: string; text: string },
): Promise<EntryRow[]> {
  // The last word counts as unfinished from 3 letters on: most words start with an "a" or a "to".
  const unfinished = /[^\s]{3}$/.test(o.text);
  return query(
    db,
    `WITH ${LEVELS}, words AS (
       SELECT q, CASE WHEN $8::boolean AND q::text <> '' THEN (q::text || ':*')::tsquery END AS start
         FROM plainto_tsquery('simple', $7) AS q
     ), hits AS (
       SELECT id, min(rank) AS rank FROM (
         SELECT f.entry_id AS id, CASE WHEN f.form = s.form THEN 0 ELSE 3 END AS rank
           FROM unnest($5::text[]) AS s (form)
           -- Everything that starts with the form, as a range the index can use.
           JOIN dictionary_forms f ON f.form ~>=~ s.form AND f.form ~<~ (s.form || chr(1114111))
         UNION ALL
         SELECT e.id, -1 FROM unnest($5::text[]) AS s (form)
           JOIN dictionary_forms f ON f.form = s.form
           JOIN dictionary_entries e ON e.id = f.entry_id
            AND lower($7) IN (lower(e.written), lower(e.reading))
         UNION ALL
         SELECT id, CASE WHEN array_position(meanings, $6) <= 3 THEN 1 ELSE 2 END
           FROM dictionary_entries WHERE meanings @> ARRAY[$6::text]
         UNION ALL
         SELECT e.id, 4 FROM words, dictionary_entries e WHERE e.meaning_words @@ words.q
         UNION ALL
         SELECT e.id, 5 FROM words, dictionary_entries e WHERE e.meaning_words @@ words.start
       ) found
       GROUP BY id
     ) ${PAGE}`,
    [o.courseId, o.commonOnly, o.limit, o.offset, o.forms, o.meaning, o.text, unfinished],
  );
}

/**
 * FR-264: the entries written with a character, a course's own words by level first. Words whose
 * item links to the character's item are left out: its page lists them with their stage.
 */
export function listCharacterEntries(
  db: Queryable,
  o: PageOptions & { character: string },
): Promise<EntryRow[]> {
  return query(
    db,
    `WITH ${LEVELS}, linked AS (
       SELECT d.entry_id FROM items c
         JOIN item_links l ON l.to_item_id = c.id AND l.kind = 'contains'
         JOIN items i ON i.id = l.from_item_id AND i.archived_at IS NULL
         JOIN dictionary_items d ON d.item_id = i.id
        WHERE c.course_id = $1 AND c.archived_at IS NULL AND c.data ->> 'character' = $5
     ), hits AS (
       SELECT id, 1 AS rank FROM dictionary_entries
        WHERE characters @> ARRAY[$5::text] AND id NOT IN (SELECT entry_id FROM linked)
     ) ${PAGE}`,
    [o.courseId, o.commonOnly, o.limit, o.offset, o.character],
  );
}

/** One entry by its dataset id; undefined when the course has none. */
export async function findEntry(
  db: Queryable,
  courseId: number,
  sourceId: string,
): Promise<EntryRow | undefined> {
  const [row] = await query<EntryRow>(
    db,
    `WITH ${LEVELS}, hits AS (
       SELECT id, 0 AS rank FROM dictionary_entries WHERE course_id = $1 AND source_id = $5
     ) ${PAGE}`,
    [courseId, false, 1, 0, sourceId],
  );
  return row;
}

/**
 * Up to 5 sentences with a tile whose base is one of `forms`, filtered and ordered as the library's
 * examples are (see `listExampleSentences`).
 * shortcut: a tile's base is matched against the written form and spellings only, so a homograph
 * with another reading (上手 うわて and じょうず) can show the other word's sentences; match the
 * reading too when learners notice.
 */
export function listEntrySentences(
  db: Queryable,
  courseId: number,
  forms: string[],
): Promise<ExampleSentenceRow[]> {
  return query<ExampleSentenceRow>(
    db,
    `WITH levels AS (
       SELECT level_code, min(position) AS rank FROM sections
        WHERE course_id = $1 AND archived_at IS NULL
        GROUP BY level_code
     )
     SELECT s.id, s.text, s.translation, s.tokens,
            CASE WHEN s.source IS NOT NULL THEN jsonb_build_object('source', s.source,
              'attribution', s.attribution, 'edited', s.edited,
              'translationEdited', s.translation_edited) END AS credit
       FROM (SELECT DISTINCT m.id FROM unnest($2::text[]) AS f (form)
             -- One containment per form, so the GIN index on tokens can serve it.
             CROSS JOIN LATERAL (SELECT id FROM sentences
               WHERE tokens @> jsonb_build_array(jsonb_build_object('base', f.form))) m) hit
       JOIN sentences s ON s.id = hit.id
      WHERE s.course_id = $1 AND s.archived_at IS NULL AND s.story_id IS NULL
        AND s.review_status <> 'flagged'
        AND NOT coalesce(s.challenge_override,
              (SELECT rank FROM levels WHERE level_code = s.grammar_level_code)
              > coalesce((SELECT rank FROM levels WHERE level_code = s.vocab_level_code), -1),
              false)
      ORDER BY s.review_status = 'reviewed' DESC, char_length(s.text), s.id
      LIMIT 5`,
    [courseId, forms],
  );
}
