import type {
  CharacterPracticeState,
  ComponentState,
  DrillState,
  LessonSessionState,
  ListeningState,
  LessonType,
  PracticeModeState,
  CompletionResponse,
  SectionTestOutState,
  SentenceCredit,
  StoryState,
  StudyListState,
  TestOutState,
  TopicState,
  UnitChallengeState,
} from '@manabi/core';
import { TEST_OUT_RESUME_HOURS } from '@manabi/core';
import type { Queryable } from '../../db/db';
import { insertReturning, query, queryOne } from '../../db/db';
import type { ExerciseRow, ItemRow, SentenceRow } from '../content/rows';
import type { LessonSessionRow } from './rows';

// Hand-written, parameterized SQL for lesson sessions (FR-041, FR-048, FR-050, FR-056).

/** A lesson with what building its session needs from its section and course. */
export interface LessonContextRow {
  id: number;
  type: LessonType;
  title: string;
  course_id: number;
  plugin: string;
  level_code: string;
  /** FR-257: how many rounds the lesson is played in. */
  rounds: number;
}

export function findLesson(db: Queryable, lessonId: number): Promise<LessonContextRow | null> {
  return queryOne<LessonContextRow>(
    db,
    `SELECT l.id, l.type, l.title, l.rounds, s.course_id, c.plugin, s.level_code
       FROM lessons l
       JOIN units u ON u.id = l.unit_id
       JOIN sections s ON s.id = u.section_id
       JOIN courses c ON c.id = s.course_id
      WHERE l.id = $1`,
    [lessonId],
  );
}

/** Serializes start-or-resume per learner and lesson, so a double start makes one session. */
export async function lockLessonSessions(db: Queryable, userId: number, lessonId: number) {
  await query(db, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
    `lesson_session:${userId}:${lessonId}`,
  ]);
}

/**
 * FR-050: the learner's newest unexpired session for the lesson, kept for another 24 hours from
 * now, since the 24 hours count from when the learner last came back to it.
 */
export function resumeOpenSession(
  db: Queryable,
  userId: number,
  lessonId: number,
): Promise<LessonSessionRow | null> {
  return queryOne<LessonSessionRow>(
    db,
    `UPDATE lesson_sessions
        SET expires_at = now() + interval '24 hours', updated_at = now()
      WHERE id = (SELECT id FROM lesson_sessions
                   WHERE user_id = $1 AND lesson_id = $2 AND expires_at > now()
                   ORDER BY id DESC
                   LIMIT 1)
      RETURNING *`,
    [userId, lessonId],
  );
}

/** FR-024: a unit with what building its test-out needs from its section and course. */
export interface UnitContextRow {
  id: number;
  title: string;
  course_id: number;
  plugin: string;
  level_code: string;
}

export function findUnit(db: Queryable, unitId: number): Promise<UnitContextRow | null> {
  return queryOne<UnitContextRow>(
    db,
    `SELECT u.id, u.title, s.course_id, c.plugin, s.level_code
       FROM units u
       JOIN sections s ON s.id = u.section_id
       JOIN courses c ON c.id = s.course_id
      WHERE u.id = $1`,
    [unitId],
  );
}

/** FR-259: a section with what building its test-out needs, shaped like a unit. */
export function findSection(db: Queryable, sectionId: number): Promise<UnitContextRow | null> {
  return queryOne<UnitContextRow>(
    db,
    `SELECT s.id, s.title, s.course_id, c.plugin, s.level_code
       FROM sections s JOIN courses c ON c.id = s.course_id
      WHERE s.id = $1`,
    [sectionId],
  );
}

/** FR-259: the section's units on the path that the learner has not finished, in path order. */
export async function listUnfinishedUnitIds(
  db: Queryable,
  userId: number,
  sectionId: number,
): Promise<number[]> {
  const rows = await query<{ id: number }>(
    db,
    `SELECT u.id FROM units u
      WHERE u.section_id = $2 AND u.status = 'published' AND u.archived_at IS NULL
        AND EXISTS (SELECT 1 FROM lessons l
                     WHERE l.unit_id = u.id AND l.status = 'published' AND l.archived_at IS NULL)
        AND NOT EXISTS (SELECT 1 FROM unit_completions uc
                         WHERE uc.user_id = $1 AND uc.unit_id = u.id)
      ORDER BY u.position`,
    [userId, sectionId],
  );
  return rows.map((r) => r.id);
}

/** Serializes section test-out start-or-resume per learner and section, so two starts make one. */
export async function lockSectionSessions(db: Queryable, userId: number, sectionId: number) {
  await query(db, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
    `section_session:${userId}:${sectionId}`,
  ]);
}

/** FR-259, FR-260: the learner's newest unexpired test-out of the section, kept another hour. */
export function resumeOpenSectionSession(
  db: Queryable,
  userId: number,
  sectionId: number,
): Promise<LessonSessionRow | null> {
  return queryOne<LessonSessionRow>(
    db,
    `UPDATE lesson_sessions
        SET expires_at = now() + make_interval(hours => $3), updated_at = now()
      WHERE id = (SELECT id FROM lesson_sessions
                   WHERE user_id = $1 AND section_id = $2 AND expires_at > now()
                   ORDER BY id DESC
                   LIMIT 1)
      RETURNING *`,
    [userId, sectionId, TEST_OUT_RESUME_HOURS],
  );
}

/** FR-259, FR-260: a new section test-out session, resumable for `TEST_OUT_RESUME_HOURS`. */
export function insertSectionSession(
  db: Queryable,
  userId: number,
  sectionId: number,
  state: SectionTestOutState,
): Promise<LessonSessionRow> {
  return insertReturning<LessonSessionRow>(
    db,
    `INSERT INTO lesson_sessions (user_id, section_id, state, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(hours => $4))
     RETURNING *`,
    [userId, sectionId, state, TEST_OUT_RESUME_HOURS],
  );
}

/** FR-024: the unit's visible (published, active) lessons in path order. */
export function listUnitLessons(
  db: Queryable,
  unitId: number,
): Promise<{ id: number; type: LessonType }[]> {
  return query(
    db,
    `SELECT id, type FROM lessons
      WHERE unit_id = $1 AND status = 'published' AND archived_at IS NULL
      ORDER BY position`,
    [unitId],
  );
}

/** Serializes unit session start-or-resume per learner and unit, so two starts make one. */
export async function lockUnitSessions(db: Queryable, userId: number, unitId: number) {
  await query(db, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
    `unit_session:${userId}:${unitId}`,
  ]);
}

/**
 * FR-024, FR-057, FR-050, FR-260: the learner's newest unexpired test-out (or, with `challenge`,
 * unit challenge) for the unit, kept `hours` more. A challenge's state is marked `challenge`.
 */
export function resumeOpenUnitSession(
  db: Queryable,
  userId: number,
  unitId: number,
  challenge: boolean,
  hours: number,
): Promise<LessonSessionRow | null> {
  return queryOne<LessonSessionRow>(
    db,
    `UPDATE lesson_sessions
        SET expires_at = now() + make_interval(hours => $4), updated_at = now()
      WHERE id = (SELECT id FROM lesson_sessions
                   WHERE user_id = $1 AND unit_id = $2 AND expires_at > now()
                     AND (state ? 'challenge') = $3
                   ORDER BY id DESC
                   LIMIT 1)
      RETURNING *`,
    [userId, unitId, challenge, hours],
  );
}

/** FR-024, FR-057, FR-050, FR-260: a new test-out or challenge session, resumable for `hours`. */
export function insertUnitSession(
  db: Queryable,
  userId: number,
  unitId: number,
  state: TestOutState | UnitChallengeState,
  hours: number,
): Promise<LessonSessionRow> {
  return insertReturning<LessonSessionRow>(
    db,
    `INSERT INTO lesson_sessions (user_id, unit_id, state, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(hours => $4))
     RETURNING *`,
    [userId, unitId, state, hours],
  );
}

/**
 * FR-094: an active item, the first published lesson in path order that teaches it (null when
 * none does), that lesson's unit title and section level, and whether the learner has learned it
 * (it has review entries, written when its lesson or unit test-out was completed).
 */
export function findDrillItem(
  db: Queryable,
  userId: number,
  key: string,
): Promise<
  | (ItemRow & {
      lesson_id: number | null;
      unit_title: string | null;
      section_level: string | null;
      learned: boolean;
    })
  | null
> {
  return queryOne(
    db,
    `SELECT i.*, t.lesson_id, t.unit_title, t.section_level,
            EXISTS (SELECT 1 FROM item_progress p
                     WHERE p.user_id = $1 AND p.item_id = i.id) AS learned
       FROM items i
       LEFT JOIN LATERAL (
         SELECT l.id AS lesson_id, u.title AS unit_title, s.level_code AS section_level
           FROM lesson_items li
           JOIN lessons l ON l.id = li.lesson_id AND l.status = 'published'
                         AND l.archived_at IS NULL
           JOIN units u ON u.id = l.unit_id AND u.status = 'published' AND u.archived_at IS NULL
           JOIN sections s ON s.id = u.section_id AND s.archived_at IS NULL
          WHERE li.item_id = i.id
          ORDER BY s.position, u.position, l.position
          LIMIT 1) t ON true
       -- #383: a draft course's items cannot be drilled.
       JOIN courses c ON c.id = i.course_id AND c.status = 'published'
      WHERE i.key = $2 AND i.archived_at IS NULL`,
    [userId, key],
  );
}

/** Serializes drill start-or-resume per learner and item, so two starts make one. */
export async function lockItemSessions(db: Queryable, userId: number, itemId: number) {
  await query(db, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
    `item_session:${userId}:${itemId}`,
  ]);
}

/** FR-094, FR-050: the learner's newest unexpired drill on the item, kept 24 more hours. */
export function resumeOpenItemSession(
  db: Queryable,
  userId: number,
  itemId: number,
): Promise<LessonSessionRow | null> {
  return queryOne<LessonSessionRow>(
    db,
    `UPDATE lesson_sessions
        SET expires_at = now() + interval '24 hours', updated_at = now()
      WHERE id = (SELECT id FROM lesson_sessions
                   WHERE user_id = $1 AND item_id = $2 AND expires_at > now()
                   ORDER BY id DESC
                   LIMIT 1)
      RETURNING *`,
    [userId, itemId],
  );
}

/** FR-094, FR-050: a new drill session, resumable for 24 hours. */
export function insertItemSession(
  db: Queryable,
  userId: number,
  itemId: number,
  state: DrillState,
): Promise<LessonSessionRow> {
  return insertReturning<LessonSessionRow>(
    db,
    `INSERT INTO lesson_sessions (user_id, item_id, state, expires_at)
     VALUES ($1, $2, $3, now() + interval '24 hours')
     RETURNING *`,
    [userId, itemId, state],
  );
}

/** FR-245: an active topic, with its course's language plugin. */
export interface TopicContextRow {
  id: number;
  key: string;
  title: string;
  course_id: number;
  plugin: string;
}

const TOPIC = `SELECT t.id, t.key, t.title, t.course_id, c.plugin
       FROM topics t JOIN courses c ON c.id = t.course_id`;

export function findTopic(db: Queryable, key: string): Promise<TopicContextRow | null> {
  // #383: a draft course's topics cannot be started.
  return queryOne(
    db,
    `${TOPIC} WHERE t.key = $1 AND t.archived_at IS NULL AND c.status = 'published'`,
    [key],
  );
}

/** A topic session's topic, archived or not (the session may outlive it). */
export function findTopicById(db: Queryable, id: number): Promise<TopicContextRow | null> {
  return queryOne(db, `${TOPIC} WHERE t.id = $1`, [id]);
}

/**
 * FR-245, FR-248: a practice item with the first published lesson that teaches it in path order
 * (as for a drill), that lesson's unit title and section level, whether the learner has learned
 * the item (has review entries) and whether a facet of it is due now.
 */
export type PracticeItemRow = ItemRow & {
  lesson_id: number;
  unit_title: string;
  section_level: string;
  learned: boolean;
  due: boolean;
};

const PRACTICE_ITEM = `SELECT i.*, t.lesson_id, t.unit_title, t.section_level,
            EXISTS (SELECT 1 FROM item_progress p
                     WHERE p.user_id = $1 AND p.item_id = i.id) AS learned,
            EXISTS (SELECT 1 FROM item_progress p
                     WHERE p.user_id = $1 AND p.item_id = i.id AND p.due_at <= now()) AS due`;
const FIRST_LESSON = `JOIN LATERAL (
         SELECT l.id AS lesson_id, u.title AS unit_title, s.level_code AS section_level,
                s.position AS s_pos, u.position AS u_pos, l.position AS l_pos
           FROM lesson_items li
           JOIN lessons l ON l.id = li.lesson_id AND l.status = 'published'
                         AND l.archived_at IS NULL
           JOIN units u ON u.id = l.unit_id AND u.status = 'published' AND u.archived_at IS NULL
           JOIN sections s ON s.id = u.section_id AND s.archived_at IS NULL
          WHERE li.item_id = i.id
          ORDER BY s.position, u.position, l.position
          LIMIT 1) t ON true`;

/** FR-245: the topic's active words that a published lesson teaches, in path order. */
export function listTopicPracticeWords(
  db: Queryable,
  userId: number,
  topicId: number,
): Promise<PracticeItemRow[]> {
  return query(
    db,
    `${PRACTICE_ITEM}
       FROM item_topics it
       JOIN items i ON i.id = it.item_id AND i.archived_at IS NULL
       ${FIRST_LESSON}
      WHERE it.topic_id = $2
      ORDER BY t.s_pos, t.u_pos, t.l_pos, i.id`,
    [userId, topicId],
  );
}

/**
 * FR-248: the course's active items with this component (`items.radical`) that a published
 * lesson teaches, in path order.
 */
export function listComponentPracticeItems(
  db: Queryable,
  userId: number,
  courseId: number,
  component: string,
): Promise<PracticeItemRow[]> {
  return query(
    db,
    `${PRACTICE_ITEM}
       FROM items i
       ${FIRST_LESSON}
      WHERE i.course_id = $2 AND i.radical = $3 AND i.archived_at IS NULL
      ORDER BY t.s_pos, t.u_pos, t.l_pos, i.id`,
    [userId, courseId, component],
  );
}

/**
 * FR-252: the course's active items of this type the learner has learned (review entries) that a
 * published lesson teaches, in path order.
 */
export function listLearnedPracticeItems(
  db: Queryable,
  userId: number,
  courseId: number,
  itemType: string,
): Promise<PracticeItemRow[]> {
  return query(
    db,
    `${PRACTICE_ITEM}
       FROM items i
       ${FIRST_LESSON}
      WHERE i.course_id = $2 AND i.type = $3 AND i.archived_at IS NULL
        AND EXISTS (SELECT 1 FROM item_progress p WHERE p.user_id = $1 AND p.item_id = i.id)
      ORDER BY t.s_pos, t.u_pos, t.l_pos, i.id`,
    [userId, courseId, itemType],
  );
}

/** FR-254: the level codes of the course's sections, to check a listening session's levels. */
export async function listCourseLevels(db: Queryable, courseId: number): Promise<string[]> {
  const rows = await query<{ level_code: string }>(
    db,
    `SELECT DISTINCT level_code FROM sections WHERE course_id = $1 AND archived_at IS NULL`,
    [courseId],
  );
  return rows.map((r) => r.level_code);
}

/**
 * FR-254: up to `limit` of the course's active words that a published lesson first teaches in
 * one of these section levels, the learner's learned ones first, at random within each.
 */
export function listListeningItems(
  db: Queryable,
  userId: number,
  courseId: number,
  levels: readonly string[],
  limit: number,
): Promise<PracticeItemRow[]> {
  return query(
    db,
    // Candidates: due words, then other learned, then unlearned, at random within each group; the
    // outer query puts them in path order, so the session's beyond notice names the earliest.
    `SELECT * FROM (
       ${PRACTICE_ITEM}, t.s_pos, t.u_pos, t.l_pos
         FROM items i
         ${FIRST_LESSON}
        WHERE i.course_id = $2 AND i.type = 'word' AND i.archived_at IS NULL
          AND t.section_level = ANY($3::text[])
        ORDER BY due DESC, learned DESC, random()
        LIMIT $4) c
      ORDER BY s_pos, u_pos, l_pos, id`,
    [userId, courseId, levels, limit],
  );
}

/** Serializes topic session start-or-resume per learner and topic, so two starts make one. */
export async function lockTopicSessions(db: Queryable, userId: number, topicId: number) {
  await query(db, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
    `topic_session:${userId}:${topicId}`,
  ]);
}

/** FR-245, FR-050: the learner's newest unexpired session on the topic, kept 24 more hours. */
export function resumeOpenTopicSession(
  db: Queryable,
  userId: number,
  topicId: number,
): Promise<LessonSessionRow | null> {
  return queryOne<LessonSessionRow>(
    db,
    `UPDATE lesson_sessions
        SET expires_at = now() + interval '24 hours', updated_at = now()
      WHERE id = (SELECT id FROM lesson_sessions
                   WHERE user_id = $1 AND topic_id = $2 AND expires_at > now()
                   ORDER BY id DESC
                   LIMIT 1)
      RETURNING *`,
    [userId, topicId],
  );
}

/** FR-245, FR-050: a new topic session, resumable for 24 hours. */
export function insertTopicSession(
  db: Queryable,
  userId: number,
  topicId: number,
  state: TopicState,
): Promise<LessonSessionRow> {
  return insertReturning<LessonSessionRow>(
    db,
    `INSERT INTO lesson_sessions (user_id, topic_id, state, expires_at)
     VALUES ($1, $2, $3, now() + interval '24 hours')
     RETURNING *`,
    [userId, topicId, state],
  );
}

/** FR-250: the learner's own study list, with its course's language plugin. */
export interface StudyListContextRow {
  id: number;
  name: string;
  course_id: number;
  plugin: string;
}

/** FR-250, NFR-14: the learner's own list; null for anyone else's. */
export function findStudyList(
  db: Queryable,
  userId: number,
  listId: number,
): Promise<StudyListContextRow | null> {
  return queryOne(
    db,
    `SELECT l.id, l.name, l.course_id, c.plugin
       FROM study_lists l JOIN courses c ON c.id = l.course_id
      WHERE l.id = $2 AND l.user_id = $1`,
    [userId, listId],
  );
}

/**
 * FR-250: the list's active items the learner has learned (has review entries for) and a
 * published lesson teaches, with that lesson (the first in path order, as for a drill) and
 * whether a facet is due now. Owner decision on #293 (2026-12-07): unlearned items are never
 * practised.
 */
export function listStudyListPracticeItems(
  db: Queryable,
  userId: number,
  listId: number,
): Promise<PracticeItemRow[]> {
  return query(
    db,
    `${PRACTICE_ITEM}
       FROM study_list_items sli
       JOIN items i ON i.id = sli.item_id AND i.archived_at IS NULL
       ${FIRST_LESSON}
      WHERE sli.list_id = $2
        AND EXISTS (SELECT 1 FROM item_progress p WHERE p.user_id = $1 AND p.item_id = i.id)
      ORDER BY sli.added_at, i.id`,
    [userId, listId],
  );
}

/** Serializes list session start-or-resume per learner and list, so two starts make one. */
export async function lockStudyListSessions(db: Queryable, userId: number, listId: number) {
  await query(db, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
    `study_list_session:${userId}:${listId}`,
  ]);
}

/** FR-250, FR-050: the learner's newest unexpired session on the list, kept 24 more hours. */
export function resumeOpenStudyListSession(
  db: Queryable,
  userId: number,
  listId: number,
): Promise<LessonSessionRow | null> {
  return queryOne<LessonSessionRow>(
    db,
    `UPDATE lesson_sessions
        SET expires_at = now() + interval '24 hours', updated_at = now()
      WHERE id = (SELECT id FROM lesson_sessions
                   WHERE user_id = $1 AND study_list_id = $2 AND expires_at > now()
                   ORDER BY id DESC
                   LIMIT 1)
      RETURNING *`,
    [userId, listId],
  );
}

/** FR-250, FR-050: a new list practice session, resumable for 24 hours. */
export function insertStudyListSession(
  db: Queryable,
  userId: number,
  listId: number,
  state: StudyListState,
): Promise<LessonSessionRow> {
  return insertReturning<LessonSessionRow>(
    db,
    `INSERT INTO lesson_sessions (user_id, study_list_id, state, expires_at)
     VALUES ($1, $2, $3, now() + interval '24 hours')
     RETURNING *`,
    [userId, listId, state],
  );
}

/** Serializes practice mode start-or-resume per learner, course and mode, so two starts make one. */
export async function lockPracticeModeSessions(
  db: Queryable,
  userId: number,
  courseId: number,
  mode: string,
) {
  await query(db, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
    `practice_mode_session:${userId}:${courseId}:${mode}`,
  ]);
}

/**
 * FR-246, FR-050: the learner's newest unexpired session on the mode with the same picked options
 * (FR-249; none for a mode without options), kept 24 more hours. Another pick starts a new one.
 */
export function resumeOpenPracticeModeSession(
  db: Queryable,
  userId: number,
  courseId: number,
  mode: string,
  options: readonly string[],
): Promise<LessonSessionRow | null> {
  return queryOne<LessonSessionRow>(
    db,
    `UPDATE lesson_sessions
        SET expires_at = now() + interval '24 hours', updated_at = now()
      WHERE id = (SELECT id FROM lesson_sessions
                   WHERE user_id = $1 AND course_id = $2 AND practice_mode = $3
                     AND COALESCE(state->'options', '[]'::jsonb) = $4::jsonb
                     AND expires_at > now()
                   ORDER BY id DESC
                   LIMIT 1)
      RETURNING *`,
    [userId, courseId, mode, JSON.stringify(options)],
  );
}

/** FR-249: which of these course items the learner has learned (has review entries for). */
export function listLearnedItemKeys(
  db: Queryable,
  userId: number,
  courseId: number,
  keys: readonly string[],
): Promise<{ key: string }[]> {
  return query(
    db,
    `SELECT i.key FROM items i
      WHERE i.course_id = $2 AND i.key = ANY($3::text[])
        AND EXISTS (SELECT 1 FROM item_progress p WHERE p.user_id = $1 AND p.item_id = i.id)`,
    [userId, courseId, keys],
  );
}

/**
 * FR-249: where the path first teaches any of these course items (published lessons, path
 * order), or null when no lesson teaches one.
 */
export function findFirstPathPlace(
  db: Queryable,
  courseId: number,
  keys: readonly string[],
): Promise<{ level_code: string; unit_title: string } | null> {
  return queryOne(
    db,
    `SELECT s.level_code, u.title AS unit_title
       FROM items i
       JOIN lesson_items li ON li.item_id = i.id
       JOIN lessons l ON l.id = li.lesson_id AND l.status = 'published' AND l.archived_at IS NULL
       JOIN units u ON u.id = l.unit_id AND u.status = 'published' AND u.archived_at IS NULL
       JOIN sections s ON s.id = u.section_id AND s.archived_at IS NULL
      WHERE i.course_id = $1 AND i.key = ANY($2::text[])
      ORDER BY s.position, u.position, l.position
      LIMIT 1`,
    [courseId, keys],
  );
}

/**
 * FR-249: up to `limit` active course items of these types for a practice mode to draw on, with
 * whether the learner has learned each (has review entries): learned first, then in path order
 * of their level's section (items of no section's level last), at random within each.
 */
// shortcut: a learner with more learned items than `limit` gets a random subset; page through
// them if a mode ever needs every one.
export function listPracticeCandidates(
  db: Queryable,
  userId: number,
  courseId: number,
  types: readonly string[],
  limit: number,
): Promise<(ItemRow & { learned: boolean })[]> {
  return query(
    db,
    `SELECT i.*,
            EXISTS (SELECT 1 FROM item_progress p
                     WHERE p.user_id = $1 AND p.item_id = i.id) AS learned,
            (SELECT min(s.position) FROM sections s
              WHERE s.course_id = i.course_id AND s.level_code = i.level_code
                AND s.archived_at IS NULL) AS level_position
       FROM items i
      WHERE i.course_id = $2 AND i.type = ANY($3::text[]) AND i.archived_at IS NULL
      ORDER BY learned DESC, level_position NULLS LAST, random()
      LIMIT $4`,
    [userId, courseId, types, limit],
  );
}

/** FR-266: up to `limit` active course items of these types the learner has learned, at random. */
export function listLearnedItems(
  db: Queryable,
  userId: number,
  courseId: number,
  types: readonly string[],
  limit: number,
): Promise<ItemRow[]> {
  return query(
    db,
    `SELECT i.* FROM items i
      WHERE i.course_id = $2 AND i.type = ANY($3::text[]) AND i.archived_at IS NULL
        AND EXISTS (SELECT 1 FROM item_progress p WHERE p.user_id = $1 AND p.item_id = i.id)
      ORDER BY random()
      LIMIT $4`,
    [userId, courseId, types, limit],
  );
}

/** FR-246, FR-050: a new practice mode session, resumable for 24 hours. */
export function insertPracticeModeSession(
  db: Queryable,
  userId: number,
  courseId: number,
  mode: string,
  // FR-248, FR-252, FR-254: component, character and listening sessions are stored as modes
  // `component:<c>`, `characters:<script>` and `listening:<levels>` (see lessons service).
  state: PracticeModeState | ComponentState | CharacterPracticeState | ListeningState,
): Promise<LessonSessionRow> {
  return insertReturning<LessonSessionRow>(
    db,
    `INSERT INTO lesson_sessions (user_id, course_id, practice_mode, state, expires_at)
     VALUES ($1, $2, $3, $4, now() + interval '24 hours')
     RETURNING *`,
    [userId, courseId, mode, state],
  );
}

/** FR-074: the learner's settings, which say whether sessions include drawing exercises. */
export function findSettings(db: Queryable, userId: number) {
  return queryOne<{ settings: unknown }>(db, `SELECT settings FROM users WHERE id = $1`, [userId]);
}

/** FR-023: whether the learner is enrolled in the course. */
export async function isEnrolled(db: Queryable, userId: number, courseId: number) {
  const row = await queryOne(
    db,
    `SELECT 1 AS enrolled FROM enrollments WHERE user_id = $1 AND course_id = $2`,
    [userId, courseId],
  );
  return row !== null;
}

/** FR-050: a new session, resumable for 24 hours. */
export function insertSession(
  db: Queryable,
  userId: number,
  lessonId: number,
  state: LessonSessionState,
): Promise<LessonSessionRow> {
  return insertReturning<LessonSessionRow>(
    db,
    `INSERT INTO lesson_sessions (user_id, lesson_id, state, expires_at)
     VALUES ($1, $2, $3, now() + interval '24 hours')
     RETURNING *`,
    [userId, lessonId, state],
  );
}

/** FR-041: the lesson's new items in lesson order. */
export function listLessonItems(db: Queryable, lessonId: number): Promise<ItemRow[]> {
  return query<ItemRow>(
    db,
    `SELECT i.* FROM lesson_items li JOIN items i ON i.id = li.item_id
      WHERE li.lesson_id = $1 AND i.archived_at IS NULL
      ORDER BY li.position`,
    [lessonId],
  );
}

/** FR-041 (#270): the lesson's authored refresher items in order (active items only). */
export function listLessonRefreshers(db: Queryable, lessonId: number): Promise<ItemRow[]> {
  return query<ItemRow>(
    db,
    `SELECT i.* FROM lesson_refresher_items r JOIN items i ON i.id = r.item_id
      WHERE r.lesson_id = $1 AND i.archived_at IS NULL
      ORDER BY r.position`,
    [lessonId],
  );
}

/** FR-072, FR-077: the keys of these items that have stroke data, so they can be drawn. */
export async function listStrokeItemKeys(db: Queryable, itemIds: readonly number[]) {
  const rows = await query<{ key: string }>(
    db,
    `SELECT i.key FROM stroke_data s JOIN items i ON i.id = s.item_id WHERE i.id = ANY($1::bigint[])`,
    [itemIds],
  );
  return new Set(rows.map((r) => r.key));
}

/**
 * Product Spec section 5: pairs of an item and an item that contains it (item links of kind
 * `contains`, such as a word and a kanji it uses), for these contained items, by container id.
 */
export function listContainingLinks(
  db: Queryable,
  itemIds: readonly number[],
): Promise<{ item_id: number; container_id: number }[]> {
  return query(
    db,
    `SELECT to_item_id AS item_id, from_item_id AS container_id
       FROM item_links
      WHERE kind = 'contains' AND to_item_id = ANY($1::bigint[])
      ORDER BY from_item_id`,
    [itemIds],
  );
}

/**
 * FR-041 (#256): the learner's lowest SRS stage on each of these items they have met, for items
 * at or below `maxStage`, lowest first (then by item id).
 */
export function listLowStageItems(
  db: Queryable,
  userId: number,
  itemIds: readonly number[],
  maxStage: number,
): Promise<{ item_id: number; stage: number }[]> {
  return query(
    db,
    `SELECT item_id, min(stage)::int AS stage
       FROM item_progress
      WHERE user_id = $1 AND item_id = ANY($2::bigint[])
      GROUP BY item_id
     HAVING min(stage) <= $3
      ORDER BY stage, item_id`,
    [userId, itemIds, maxStage],
  );
}

/**
 * FR-048: the items taught in this lesson and every lesson before it on the path (active and
 * published, as the learner sees the path).
 */
export function listTaughtItems(db: Queryable, lessonId: number): Promise<ItemRow[]> {
  return query<ItemRow>(
    db,
    `WITH cur AS (
       SELECT s.course_id, s.position AS sp, u.position AS up, l.position AS lp
         FROM lessons l
         JOIN units u ON u.id = l.unit_id
         JOIN sections s ON s.id = u.section_id
        WHERE l.id = $1
     )
     SELECT DISTINCT i.*
       FROM cur
       JOIN sections s ON s.course_id = cur.course_id AND s.archived_at IS NULL
       JOIN units u ON u.section_id = s.id AND u.archived_at IS NULL
       JOIN lessons l ON l.unit_id = u.id AND l.archived_at IS NULL
       JOIN lesson_items li ON li.lesson_id = l.id
       JOIN items i ON i.id = li.item_id AND i.archived_at IS NULL
      WHERE (s.position, u.position, l.position) <= (cur.sp, cur.up, cur.lp)
        AND (l.id = $1 OR (u.status = 'published' AND l.status = 'published'))
      ORDER BY i.id`,
    [lessonId],
  );
}

/**
 * FR-040 (#68): the items taught up to the lesson (as `listTaughtItems`), most recently taught
 * first: a listening lesson's unit's items, then earlier ones.
 */
export async function listTaughtItemIdsRecentFirst(
  db: Queryable,
  lessonId: number,
): Promise<number[]> {
  const rows = await query<{ id: number }>(
    db,
    `WITH cur AS (
       SELECT s.course_id, s.position AS sp, u.position AS up, l.position AS lp
         FROM lessons l
         JOIN units u ON u.id = l.unit_id
         JOIN sections s ON s.id = u.section_id
        WHERE l.id = $1
     )
     SELECT li.item_id AS id
       FROM cur
       JOIN sections s ON s.course_id = cur.course_id AND s.archived_at IS NULL
       JOIN units u ON u.section_id = s.id AND u.archived_at IS NULL
       JOIN lessons l ON l.unit_id = u.id AND l.archived_at IS NULL
       JOIN lesson_items li ON li.lesson_id = l.id
       JOIN items i ON i.id = li.item_id AND i.archived_at IS NULL
      WHERE (s.position, u.position, l.position) <= (cur.sp, cur.up, cur.lp)
        AND (l.id = $1 OR (u.status = 'published' AND l.status = 'published'))
      GROUP BY li.item_id
      ORDER BY max(ARRAY[s.position, u.position, l.position]) DESC, li.item_id`,
    [lessonId],
  );
  return rows.map((r) => r.id);
}

/** SDD section 6: the lesson's active stored exercises (authored and pinned), pinned first. */
export function listStoredExercises(db: Queryable, lessonId: number): Promise<ExerciseRow[]> {
  return query<ExerciseRow>(
    db,
    `SELECT * FROM exercises
      WHERE lesson_id = $1 AND origin IN ('authored', 'pinned') AND archived_at IS NULL
      ORDER BY origin = 'pinned' DESC, position, id`,
    [lessonId],
  );
}

type LessonSentenceRow = Pick<SentenceRow, 'id' | 'text' | 'tokens' | 'translation' | 'grammar'> & {
  credit: SentenceCredit | null;
};

/** The most sentences `listSentences` returns. */
const LESSON_SENTENCES = 100;

/** `listSentences` for one way a sentence can belong to the items: `$5` limits it, `$4` is its own. */
const lessonSentencesSql = (belongs: string) => `WITH levels AS (
       SELECT level_code, min(position) AS rank
         FROM sections
        WHERE course_id = $1 AND archived_at IS NULL
        GROUP BY level_code
     ), allowed AS (
       SELECT level_code FROM levels
        WHERE rank <= (SELECT rank FROM levels WHERE level_code = $2)
     )
     -- FR-239: the source credit teaching cards show with an example.
     SELECT s.id, s.text, s.tokens, s.translation, s.grammar,
            CASE WHEN s.source IS NOT NULL THEN jsonb_build_object('source', s.source,
              'attribution', s.attribution, 'edited', s.edited,
              'translationEdited', s.translation_edited) END AS credit
       FROM sentences s
      WHERE s.course_id = $1 AND s.archived_at IS NULL AND s.story_id IS NULL
        AND s.challenge_override IS NOT TRUE
        AND (s.vocab_level_code IS NULL OR s.vocab_level_code IN (SELECT level_code FROM allowed))
        AND (s.grammar_level_code IS NULL
             OR s.grammar_level_code IN (SELECT level_code FROM allowed))
        AND ${belongs}
        AND NOT EXISTS (SELECT 1 FROM sentence_items si
                         WHERE si.sentence_id = s.id AND si.item_id <> ALL ($3::bigint[]))
      ORDER BY s.id
      LIMIT $5`;
const LINKED_SENTENCES_SQL = lessonSentencesSql(
  `EXISTS (SELECT 1 FROM sentence_items si
             WHERE si.sentence_id = s.id AND si.item_id = ANY ($4::bigint[]))`,
);
const GRAMMAR_SENTENCES_SQL = lessonSentencesSql(
  `s.grammar ?| $4::text[] AND s.id <> ALL ($6::bigint[])`,
);

/**
 * FR-056, FR-048: sentences of the lesson's items (linked by a tile, or a grammar point detected in
 * them) that generators and teaching cards may use. Vocabulary and grammar
 * levels are both at or below the section's level (a null level has nothing above it), ranking
 * levels by the course's section order; not marked challenging; and every linked item taught.
 * Product Spec section 6: a grammar point's examples are sentences it was detected in; sentences
 * linked by a tile come first, so a common point cannot crowd them out.
 * NFR-02: two queries, as one with an OR of the two would test every sentence of the course.
 * shortcut: capped at 100 sentences for NFR-02; pick by relevance when generators need more.
 */
export async function listSentences(
  db: Queryable,
  courseId: number,
  levelCode: string,
  lessonItems: readonly { id: number; key: string }[],
  taughtItemIds: readonly number[],
): Promise<LessonSentenceRow[]> {
  const linked = await query<LessonSentenceRow>(db, LINKED_SENTENCES_SQL, [
    courseId,
    levelCode,
    taughtItemIds,
    lessonItems.map((i) => i.id),
    LESSON_SENTENCES,
  ]);
  if (linked.length === LESSON_SENTENCES) return linked;
  const detected = await query<LessonSentenceRow>(db, GRAMMAR_SENTENCES_SQL, [
    courseId,
    levelCode,
    taughtItemIds,
    lessonItems.map((i) => i.key),
    LESSON_SENTENCES - linked.length,
    linked.map((s) => s.id),
  ]);
  return [...linked, ...detected];
}

/**
 * FR-051: locks the learner's session for completion; null for anyone else's (NFR-14). An expired
 * session still completes while its row exists: expiry (FR-050) only limits resuming.
 */
export function lockOwnSession(
  db: Queryable,
  userId: number,
  sessionId: number,
): Promise<LessonSessionRow | null> {
  return queryOne<LessonSessionRow>(
    db,
    `SELECT * FROM lesson_sessions
      WHERE id = $1 AND user_id = $2
      FOR UPDATE`,
    [sessionId, userId],
  );
}

/**
 * FR-260, FR-262: saves an answer of a session in progress and keeps the session another `hours`.
 * An answer already saved for the exercise stays.
 */
export async function saveSessionAnswer(
  db: Queryable,
  sessionId: number,
  index: number,
  response: CompletionResponse,
  hours: number,
) {
  await query(
    db,
    `UPDATE lesson_sessions
        SET state = jsonb_set(state, '{answers}',
                              jsonb_build_object($2::text, $3::jsonb)
                                || COALESCE(state->'answers', '{}'::jsonb)),
            expires_at = now() + make_interval(hours => $4),
            updated_at = now()
      WHERE id = $1`,
    [sessionId, String(index), JSON.stringify(response), hours],
  );
}

/** The language plugin of the course a session of any kind belongs to. */
export function findSessionPlugin(
  db: Queryable,
  sessionId: number,
): Promise<{ plugin: string } | null> {
  return queryOne(
    db,
    `SELECT c.plugin
       FROM lesson_sessions x
       LEFT JOIN lessons l ON l.id = x.lesson_id
       LEFT JOIN units u ON u.id = COALESCE(x.unit_id, l.unit_id)
       LEFT JOIN sections s ON s.id = COALESCE(x.section_id, u.section_id)
       LEFT JOIN items i ON i.id = x.item_id
       LEFT JOIN topics t ON t.id = x.topic_id
       LEFT JOIN stories st ON st.id = x.story_id
       LEFT JOIN study_lists sl ON sl.id = x.study_list_id
       JOIN courses c ON c.id = COALESCE(x.course_id, s.course_id, i.course_id, t.course_id,
                                         st.course_id, sl.course_id)
      WHERE x.id = $1`,
    [sessionId],
  );
}

/** FR-247 (#394): the state of the learner's own session, completed or not. */
export function findOwnSessionState(
  db: Queryable,
  userId: number,
  sessionId: number,
): Promise<{ state: unknown } | null> {
  return queryOne(db, `SELECT state FROM lesson_sessions WHERE id = $1 AND user_id = $2`, [
    sessionId,
    userId,
  ]);
}

/** FR-051: a completed session is used up, so it cannot be completed again. */
export async function deleteSession(db: Queryable, sessionId: number) {
  await query(db, `DELETE FROM lesson_sessions WHERE id = $1`, [sessionId]);
}

/** FR-020, FR-055: records a completion, keeping the first date and the best accuracy. */
export async function upsertLessonProgress(
  db: Queryable,
  userId: number,
  lessonId: number,
  accuracy: number,
) {
  await query(
    db,
    `INSERT INTO lesson_progress (user_id, lesson_id, completed_at, best_accuracy)
     VALUES ($1, $2, now(), $3)
     ON CONFLICT (user_id, lesson_id) DO UPDATE
       SET best_accuracy = GREATEST(lesson_progress.best_accuracy, EXCLUDED.best_accuracy),
           times_completed = lesson_progress.times_completed + 1`,
    [userId, lessonId, accuracy],
  );
}

/**
 * FR-257: counts one more finished round of a lesson the learner has not completed yet, and
 * returns how many are done; null for a completed lesson, whose replays count no rounds.
 */
export async function recordLessonRound(
  db: Queryable,
  userId: number,
  lessonId: number,
): Promise<number | null> {
  const row = await queryOne<{ rounds_done: number }>(
    db,
    `INSERT INTO lesson_rounds (user_id, lesson_id, rounds_done)
     SELECT $1, $2, 1
      WHERE NOT EXISTS (SELECT 1 FROM lesson_progress WHERE user_id = $1 AND lesson_id = $2)
     ON CONFLICT (user_id, lesson_id) DO UPDATE
       SET rounds_done = LEAST(lesson_rounds.rounds_done + 1, 6), updated_at = now()
     RETURNING rounds_done`,
    [userId, lessonId],
  );
  return row?.rounds_done ?? null;
}

/** FR-257: a completed lesson is in lesson_progress, so its count of rounds goes. */
export async function deleteLessonRounds(db: Queryable, userId: number, lessonId: number) {
  await query(db, `DELETE FROM lesson_rounds WHERE user_id = $1 AND lesson_id = $2`, [
    userId,
    lessonId,
  ]);
}

/**
 * FR-021, FR-232: records the lesson's unit as finished once every visible (published, active)
 * lesson in it is completed. Insert-only; a unit finished before keeps its first completion.
 * Returns whether this call finished the unit (FR-169).
 */
export async function insertUnitCompletionIfDone(
  db: Queryable,
  userId: number,
  lessonId: number,
): Promise<boolean> {
  const rows = await query(
    db,
    `INSERT INTO unit_completions (user_id, unit_id)
     SELECT $1, l.unit_id FROM lessons l
      WHERE l.id = $2
        AND NOT EXISTS (
          SELECT 1 FROM lessons o
           WHERE o.unit_id = l.unit_id AND o.archived_at IS NULL AND o.status = 'published'
             AND NOT EXISTS (SELECT 1 FROM lesson_progress p
                              WHERE p.user_id = $1 AND p.lesson_id = o.id))
     ON CONFLICT DO NOTHING
     RETURNING unit_id`,
    [userId, lessonId],
  );
  return rows.length > 0;
}

/** FR-052: serializes requests carrying the same learner's Idempotency-Key. */
export async function lockIdempotencyKey(db: Queryable, userId: number, key: string) {
  await query(db, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
    `idempotency:${userId}:${key}`,
  ]);
}

/** FR-052: a request already applied under this key, and the response it got. */
export function findIdempotencyKey(
  db: Queryable,
  userId: number,
  key: string,
): Promise<{ request_hash: string; response: unknown } | null> {
  return queryOne(
    db,
    `SELECT request_hash, response FROM idempotency_keys WHERE user_id = $1 AND key = $2`,
    [userId, key],
  );
}

export async function insertIdempotencyKey(
  db: Queryable,
  userId: number,
  key: string,
  requestHash: string,
  response: object,
) {
  await query(
    db,
    `INSERT INTO idempotency_keys (user_id, key, request_hash, response) VALUES ($1, $2, $3, $4)`,
    [userId, key, requestHash, response],
  );
}

/** FR-058: these items, active or not (a challenge's items, for their review facets). */
export function listItemsByIds(db: Queryable, itemIds: readonly number[]): Promise<ItemRow[]> {
  return query<ItemRow>(db, `SELECT * FROM items WHERE id = ANY($1::bigint[])`, [itemIds]);
}

/** FR-057: these sentences, with what generators use. */
export function listSentencesByIds(
  db: Queryable,
  sentenceIds: readonly number[],
): Promise<Pick<SentenceRow, 'id' | 'text' | 'tokens' | 'translation' | 'grammar'>[]> {
  return query(
    db,
    `SELECT id, text, tokens, translation, grammar FROM sentences
      WHERE id = ANY($1::bigint[]) ORDER BY id`,
    [sentenceIds],
  );
}

/** FR-253: an active story, with its course's language plugin and its questions. */
export interface StoryContextRow {
  id: number;
  key: string;
  title: string;
  course_id: number;
  plugin: string;
  questions: { prompt: string; answer: string; wrong: string[] }[];
}

const STORY = `SELECT st.id, st.key, st.title, st.course_id, c.plugin, st.questions
       FROM stories st JOIN courses c ON c.id = st.course_id`;

export function findStory(db: Queryable, key: string): Promise<StoryContextRow | null> {
  return queryOne(db, `${STORY} WHERE st.key = $1 AND st.archived_at IS NULL`, [key]);
}

/** A story session's story, archived or not (the session may outlive it). */
export function findStoryById(db: Queryable, id: number): Promise<StoryContextRow | null> {
  return queryOne(db, `${STORY} WHERE st.id = $1`, [id]);
}

/** Serializes story session start-or-resume per learner and story, so two starts make one. */
export async function lockStorySessions(db: Queryable, userId: number, storyId: number) {
  await query(db, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
    `story_session:${userId}:${storyId}`,
  ]);
}

/** FR-253, FR-050: the learner's newest unexpired session on the story, kept 24 more hours. */
export function resumeOpenStorySession(
  db: Queryable,
  userId: number,
  storyId: number,
): Promise<LessonSessionRow | null> {
  return queryOne<LessonSessionRow>(
    db,
    `UPDATE lesson_sessions
        SET expires_at = now() + interval '24 hours', updated_at = now()
      WHERE id = (SELECT id FROM lesson_sessions
                   WHERE user_id = $1 AND story_id = $2 AND expires_at > now()
                   ORDER BY id DESC
                   LIMIT 1)
      RETURNING *`,
    [userId, storyId],
  );
}

/** FR-253, FR-050: a new story session, resumable for 24 hours. */
export function insertStorySession(
  db: Queryable,
  userId: number,
  storyId: number,
  state: StoryState,
): Promise<LessonSessionRow> {
  return insertReturning<LessonSessionRow>(
    db,
    `INSERT INTO lesson_sessions (user_id, story_id, state, expires_at)
     VALUES ($1, $2, $3, now() + interval '24 hours')
     RETURNING *`,
    [userId, storyId, state],
  );
}
