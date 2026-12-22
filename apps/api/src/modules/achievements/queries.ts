import type { Queryable } from '../../db/db';
import { query, queryOne } from '../../db/db';
import { MANUAL_LOG_TYPES } from '../reviews/queries';
import { inWeek } from '../social/queries';
import type { Week } from '../social/queries';

// Hand-written, parameterized SQL for achievements (FR-165, SDD section 7): the seeded
// definitions, the learner's unlocks, and one query per metric family. Every metric reads tables
// the progress transaction has already written, so it sees that transaction's own changes.
// #272: `perLanguage` is the list of per-language metric families (core's PER_LANGUAGE_FAMILIES);
// their unlocks carry a language, the others have none (NULL). A language's metrics count all of
// its courses together (per language, not per course: owner decision on #272).

export interface DefinitionRow {
  key: string;
  group_key: string;
  metric: string;
  threshold: number;
  title: string;
  /** The language the unlock is (or would be) in; null for an account-wide definition. */
  language: string | null;
}

/** The language (target_lang) and plugin code of a course. */
export function courseLanguage(
  db: Queryable,
  courseId: number,
): Promise<{ language: string; plugin: string } | null> {
  return queryOne(db, `SELECT target_lang AS language, plugin FROM courses WHERE id = $1`, [
    courseId,
  ]);
}

/**
 * Definitions whose metric is in one of the families given that the learner has not earned yet:
 * per-language ones in `language`, account-wide ones at all.
 */
export function listUnearnedDefinitions(
  db: Queryable,
  userId: number,
  families: readonly string[],
  language: string,
  perLanguage: readonly string[],
): Promise<DefinitionRow[]> {
  return query(
    db,
    `SELECT a.key, a.group_key, a.metric, a.threshold, a.title, l.language
       FROM achievements a
      CROSS JOIN LATERAL (SELECT CASE WHEN split_part(a.metric, ':', 1) = ANY ($4::text[])
                                      THEN $3 END AS language) l
      WHERE split_part(a.metric, ':', 1) = ANY ($2::text[])
        AND NOT EXISTS (SELECT 1 FROM user_achievements ua
                         WHERE ua.user_id = $1 AND ua.achievement_key = a.key
                           AND ua.language IS NOT DISTINCT FROM l.language)
      ORDER BY a.group_key, a.threshold, a.key`,
    [userId, families, language, perLanguage],
  );
}

/**
 * FR-165: records an unlock once (per language for a per-language one). Returns false when the
 * learner already had it (a concurrent transaction, or a repeat), so the caller celebrates only
 * what this transaction inserted.
 */
export async function insertUserAchievement(
  db: Queryable,
  userId: number,
  key: string,
  language: string | null,
): Promise<boolean> {
  const rows = await query(
    db,
    `INSERT INTO user_achievements (user_id, achievement_key, language) VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING RETURNING achievement_key`,
    [userId, key, language],
  );
  return rows.length === 1;
}

export interface UserAchievementListRow extends DefinitionRow {
  /** The plugin code of a course in `language`; null for an account-wide definition. */
  plugin: string | null;
  earned_at: Date | null;
  seen_at: Date | null;
}

/**
 * GET /me/achievements: every account-wide definition, and every per-language one for each
 * language the learner is enrolled in or has an unlock in, with the learner's unlock if any.
 */
export function listForUser(
  db: Queryable,
  userId: number,
  perLanguage: readonly string[],
): Promise<UserAchievementListRow[]> {
  return query(
    db,
    `WITH langs AS (
       SELECT DISTINCT ON (c.target_lang) c.target_lang AS language, c.plugin
         FROM courses c
        WHERE c.target_lang IN (SELECT co.target_lang FROM enrollments e
                                  JOIN courses co ON co.id = e.course_id
                                 WHERE e.user_id = $1
                                UNION
                                SELECT ua.language FROM user_achievements ua
                                 WHERE ua.user_id = $1)
        ORDER BY c.target_lang, c.id)
     SELECT a.key, a.group_key, a.metric, a.threshold, a.title, l.language, l.plugin,
            ua.earned_at, ua.seen_at
       FROM achievements a
       LEFT JOIN langs l ON split_part(a.metric, ':', 1) = ANY ($2::text[])
       LEFT JOIN user_achievements ua
              ON ua.user_id = $1 AND ua.achievement_key = a.key
             AND ua.language IS NOT DISTINCT FROM l.language
      WHERE l.language IS NOT NULL OR NOT split_part(a.metric, ':', 1) = ANY ($2::text[])
      ORDER BY l.language NULLS FIRST, a.group_key, a.threshold, a.key`,
    [userId, perLanguage],
  );
}

/** FR-165: marks celebrations as shown; ones already seen or not earned are left alone. */
export async function markSeen(
  db: Queryable,
  userId: number,
  unlocks: readonly { key: string; language: string | null }[],
) {
  await query(
    db,
    `UPDATE user_achievements ua SET seen_at = now()
       FROM unnest($2::text[], $3::text[]) AS s(key, language)
      WHERE ua.user_id = $1 AND ua.achievement_key = s.key
        AND ua.language IS NOT DISTINCT FROM s.language AND ua.seen_at IS NULL`,
    [userId, unlocks.map((u) => u.key), unlocks.map((u) => u.language)],
  );
}

/**
 * FR-165: serializes a learner's achievement evaluations. A transaction sees only its own
 * uncommitted writes, so two concurrent progress transactions could each count one short of a
 * threshold (99 reviews today) and both miss it; waiting here makes the second one's metric
 * queries see the first one's committed rows.
 */
export async function lockLearnerAchievements(db: Queryable, userId: number) {
  await query(db, `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
    `achievements:${userId}`,
  ]);
}

/** FR-165: records the characters drawn from memory in a completed lesson (once each). */
export async function insertDrawnCharacters(
  db: Queryable,
  userId: number,
  itemKeys: readonly string[],
) {
  if (itemKeys.length === 0) return;
  await query(
    db,
    `INSERT INTO drawn_characters (user_id, item_id)
     SELECT $1, i.id FROM items i WHERE i.key = ANY ($2::text[])
     ON CONFLICT DO NOTHING`,
    [userId, itemKeys],
  );
}

// Metric values, one query per family.

const valueOf = async (db: Queryable, sql: string, params: unknown[]): Promise<number> =>
  (await queryOne<{ n: number }>(db, sql, params))!.n;

/** streak_days: the current streak (user_stats is kept in the same transaction). */
export function streakDays(db: Queryable, userId: number): Promise<number> {
  return valueOf(
    db,
    `SELECT COALESCE((SELECT current_streak FROM user_stats WHERE user_id = $1), 0)::int AS n`,
    [userId],
  );
}

/**
 * familiar_items:<role>: unarchived items of the role's types (`itemTypes`) in the language's
 * courses with every facet at stage 4 (Familiar) or above. An item whose last manual move was a
 * retire from below stage 4 does not count: retiring alone is not knowing it (owner decision on
 * #78). The manual types are literals, not a parameter, so the planner can use the partial index
 * review_log_manual_idx (migration 0025, #341).
 */
export function familiarItems(
  db: Queryable,
  userId: number,
  language: string,
  itemTypes: readonly string[],
): Promise<number> {
  return valueOf(
    db,
    `SELECT count(*)::int AS n FROM (
       SELECT p.item_id FROM item_progress p
         JOIN items i ON i.id = p.item_id
         JOIN courses co ON co.id = i.course_id
        WHERE p.user_id = $1 AND co.target_lang = $2 AND i.type = ANY ($3::text[])
          AND i.archived_at IS NULL
        GROUP BY p.item_id
       HAVING min(p.stage) >= 4
          AND NOT EXISTS (
            SELECT 1 FROM (SELECT r.exercise_type, r.stage_before FROM review_log r
                            WHERE r.user_id = $1 AND r.item_id = p.item_id
                              AND r.exercise_type IN ('manual_reset', 'manual_retire')
                            ORDER BY r.id DESC LIMIT 1) last
             WHERE last.exercise_type = 'manual_retire' AND last.stage_before < 4)) familiar`,
    [userId, language, itemTypes],
  );
}

/** learned_items:<role>: unarchived items of the role's types in the language, in reviews. */
export function learnedItems(
  db: Queryable,
  userId: number,
  language: string,
  itemTypes: readonly string[],
): Promise<number> {
  return valueOf(
    db,
    `SELECT count(DISTINCT p.item_id)::int AS n FROM item_progress p
       JOIN items i ON i.id = p.item_id
       JOIN courses co ON co.id = i.course_id
      WHERE p.user_id = $1 AND co.target_lang = $2 AND i.type = ANY ($3::text[])
        AND i.archived_at IS NULL`,
    [userId, language, itemTypes],
  );
}

/**
 * sections_completed: sections the learner has finished (every published, unarchived unit, with
 * at least one such unit) in published courses of the language they are enrolled in.
 */
export function sectionsCompleted(
  db: Queryable,
  userId: number,
  language: string,
): Promise<number> {
  return valueOf(
    db,
    `SELECT count(*)::int AS n FROM sections s
         JOIN enrollments e ON e.course_id = s.course_id AND e.user_id = $1
         JOIN courses co ON co.id = s.course_id AND co.status = 'published'
        WHERE co.target_lang = $2 AND s.archived_at IS NULL
          AND EXISTS (SELECT 1 FROM units u
                       WHERE u.section_id = s.id AND u.archived_at IS NULL
                         AND u.status = 'published')
          AND NOT EXISTS (
            SELECT 1 FROM units u
             WHERE u.section_id = s.id AND u.archived_at IS NULL AND u.status = 'published'
               AND NOT EXISTS (SELECT 1 FROM unit_completions c
                                WHERE c.user_id = $1 AND c.unit_id = u.id))`,
    [userId, language],
  );
}

/**
 * levels_completed (#449): levels, in published courses of the language the learner is enrolled in,
 * whose every active section is finished as `sectionsCompleted` counts it. A level with a section
 * that has no published unit yet is not finished.
 */
export function levelsCompleted(db: Queryable, userId: number, language: string): Promise<number> {
  return valueOf(
    db,
    `SELECT count(*)::int AS n FROM (
       SELECT 1 FROM sections s
         JOIN enrollments e ON e.course_id = s.course_id AND e.user_id = $1
         JOIN courses co ON co.id = s.course_id AND co.status = 'published'
        WHERE co.target_lang = $2 AND s.archived_at IS NULL
        GROUP BY s.course_id, s.level_code
       HAVING bool_and(
                EXISTS (SELECT 1 FROM units u
                         WHERE u.section_id = s.id AND u.archived_at IS NULL
                           AND u.status = 'published')
                AND NOT EXISTS (
                  SELECT 1 FROM units u
                   WHERE u.section_id = s.id AND u.archived_at IS NULL AND u.status = 'published'
                     AND NOT EXISTS (SELECT 1 FROM unit_completions c
                                      WHERE c.user_id = $1 AND c.unit_id = u.id)))) l`,
    [userId, language],
  );
}

/** perfect_lessons: lessons completed with 100% accuracy at least once. */
export function perfectLessons(db: Queryable, userId: number): Promise<number> {
  return valueOf(
    db,
    `SELECT count(*)::int AS n FROM lesson_progress WHERE user_id = $1 AND best_accuracy = 100`,
    [userId],
  );
}

/** reviews_in_day: review answers on the learner's current local date (users.time_zone); manual
 * resets and retires are not answers (#78). */
export function reviewsInDay(db: Queryable, userId: number): Promise<number> {
  return valueOf(
    db,
    `SELECT count(*)::int AS n FROM review_log r
       JOIN users u ON u.id = r.user_id
      WHERE r.user_id = $1
        AND r.answered_at >= ((now() AT TIME ZONE u.time_zone)::date::timestamp
                              AT TIME ZONE u.time_zone)
        AND r.exercise_type <> ALL($2::text[])`,
    [userId, MANUAL_LOG_TYPES],
  );
}

/**
 * xp_in_week: XP earned this week, across courses. The week is the leaderboard's (FR-180), from
 * social's `weekOf`, with the same bounds (issue #361).
 */
export function xpInWeek(db: Queryable, userId: number, week: Week): Promise<number> {
  return valueOf(
    db,
    `SELECT COALESCE(sum(x.amount), 0)::int AS n FROM xp_events x
      WHERE x.user_id = $1 AND ${inWeek('$2', '$3')}`,
    [userId, week.start, week.timeZone],
  );
}

/**
 * characters_drawn: distinct characters of the language drawn from memory in lessons; every
 * drawn character counts (Japanese: kana and kanji, owner decision on #272).
 */
export function charactersDrawn(db: Queryable, userId: number, language: string): Promise<number> {
  return valueOf(
    db,
    `SELECT count(*)::int AS n FROM drawn_characters d
       JOIN items i ON i.id = d.item_id
       JOIN courses co ON co.id = i.course_id
      WHERE d.user_id = $1 AND co.target_lang = $2`,
    [userId, language],
  );
}
