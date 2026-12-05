import type { Queryable } from '../../db/db';
import { query, queryOne } from '../../db/db';

// Capacity dataset for the load script (#84, NFR-06). Every statement builds its rows with
// generate_series, so 5 million review-log rows take one statement instead of 5 million.

export interface SeedSizes {
  users: number;
  items: number;
  /** Lessons each learner has completed; their items are in that learner's reviews. */
  learnedLessons: number;
  reviewLogRows: number;
}

/** Words per lesson, and lessons per unit. */
export const ITEMS_PER_LESSON = 5;
export const LESSONS_PER_UNIT = 10;

// 46 hiragana; three of them spell a distinct kana-only word for each n below 46^3.
const KANA =
  'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん';

export async function hasUsers(db: Queryable): Promise<boolean> {
  const row = await queryOne<{ any: boolean }>(db, 'SELECT EXISTS (SELECT 1 FROM users) AS any');
  return row!.any;
}

/** A published course with one N5 section, its units and vocabulary lessons; returns its id. */
export async function insertCourse(db: Queryable, lessons: number): Promise<number> {
  const row = await queryOne<{ id: number }>(
    db,
    `WITH c AS (
       INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('ja-en', 'ja', 'en', 'ja', 'Japanese (load test)', 'published') RETURNING id
     ), s AS (
       INSERT INTO sections (course_id, key, position, title, level_code)
       SELECT id, 'perf:n5', 0, 'N5', 'N5' FROM c RETURNING id
     )
     INSERT INTO units (section_id, key, position, title, status)
     SELECT s.id, 'perf:u' || n, n, 'Unit ' || (n + 1), 'published'
       FROM s, generate_series(0, ceil($1::numeric / $2)::int - 1) AS n
     RETURNING (SELECT id FROM c) AS id`,
    [lessons, LESSONS_PER_UNIT],
  );
  await query(
    db,
    `INSERT INTO lessons (unit_id, key, position, type, title, status)
     SELECT u.id, 'perf:l' || n, n % $2, 'vocabulary', 'Lesson ' || (n + 1), 'published'
       FROM generate_series(0, $1 - 1) AS n
       JOIN units u ON u.key = 'perf:u' || (n / $2)`,
    [lessons, LESSONS_PER_UNIT],
  );
  return row!.id;
}

/** `count` kana-only N5 words, five to a lesson in order. */
export async function insertItems(db: Queryable, courseId: number, count: number): Promise<void> {
  await query(
    db,
    `WITH w AS (
       SELECT n, substr($3, n % 46 + 1, 1) || substr($3, n / 46 % 46 + 1, 1)
                 || substr($3, n / 2116 % 46 + 1, 1) AS word
         FROM generate_series(0, $2 - 1) AS n
     ), i AS (
       INSERT INTO items (course_id, key, type, level_code, data)
       SELECT $1, 'ja:word:' || word || ':' || word, 'word', 'N5',
              jsonb_build_object('written', word, 'reading', word, 'senses', jsonb_build_array(
                jsonb_build_object('meanings', jsonb_build_array('meaning ' || n),
                                   'partsOfSpeech', jsonb_build_array('n'))))
         FROM w ORDER BY n
       RETURNING id, key
     )
     INSERT INTO lesson_items (lesson_id, item_id, position)
     SELECT l.id, i.id, w.n % $4
       FROM w JOIN i ON i.key = 'ja:word:' || w.word || ':' || w.word
       JOIN lessons l ON l.key = 'perf:l' || (w.n / $4)`,
    [courseId, count, KANA, ITEMS_PER_LESSON],
  );
}

/** Learners `learner01`... enrolled in the course, all with the one password hash. */
export async function insertLearners(
  db: Queryable,
  courseId: number,
  count: number,
  passwordHash: string,
): Promise<void> {
  await query(
    db,
    `WITH u AS (
       INSERT INTO users (username, password_hash, display_name, time_zone)
       SELECT 'learner' || lpad(n::text, 2, '0'), $3, 'Learner ' || n, 'UTC'
         FROM generate_series(1, $2) AS n
       RETURNING id
     ), s AS (
       INSERT INTO user_stats (user_id) SELECT id FROM u
     )
     INSERT INTO enrollments (user_id, course_id) SELECT id, $1 FROM u`,
    [courseId, count, passwordHash],
  );
}

/**
 * Every learner has completed the first `lessons` lessons; each of their words has a meaning and
 * a listening facet at a spread of stages, about one in twenty due now.
 */
export async function insertProgress(db: Queryable, lessons: number): Promise<void> {
  await query(
    db,
    `INSERT INTO lesson_progress (user_id, lesson_id, completed_at, best_accuracy)
     SELECT u.id, l.id, now() - interval '30 days', 90
       FROM users u CROSS JOIN lessons l
      WHERE substr(l.key, 7)::int < $1`,
    [lessons],
  );
  await query(
    db,
    `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at, last_reviewed_at)
     SELECT lp.user_id, li.item_id, f.facet, s.stage,
            CASE WHEN s.stage = 8 THEN NULL
                 WHEN (lp.user_id + li.item_id) % 20 = 0 THEN now() - interval '1 hour'
                 ELSE now() + ((lp.user_id + li.item_id) % 30 + 1) * interval '1 day' END,
            now() - interval '2 days'
       FROM lesson_progress lp
       JOIN lesson_items li ON li.lesson_id = lp.lesson_id
      CROSS JOIN (VALUES ('meaning'), ('listening')) AS f (facet)
      CROSS JOIN LATERAL (SELECT ((lp.user_id * 7 + li.item_id) % 8 + 1)::smallint AS stage) s`,
  );
}

/**
 * `count` review-log rows spread over the learners' facets and the past year, none today (UTC, the
 * learners' zone, whatever the database's TZ), so
 * they leave the daily review cap untouched.
 */
export async function insertReviewLog(db: Queryable, count: number): Promise<void> {
  await query(
    db,
    `WITH p AS (
       SELECT user_id, item_id, facet, row_number() OVER (ORDER BY user_id, item_id, facet) - 1 AS rn
         FROM item_progress
     ), c AS (SELECT count(*) AS n FROM item_progress)
     INSERT INTO review_log
       (user_id, item_id, facet, exercise_type, correct, stage_before, stage_after, answered_at)
     SELECT p.user_id, p.item_id, p.facet,
            CASE WHEN p.facet = 'meaning' THEN 'choice' ELSE 'listen_choose' END,
            g % 5 <> 0, g % 7 + 1, CASE WHEN g % 5 <> 0 THEN least(g % 7 + 2, 8) ELSE 1 END,
            date_trunc('day', now(), 'UTC') - interval '1 second'
              - (g::bigint * 31536000 / $1) * interval '1 second'
       FROM c CROSS JOIN generate_series(0, $1 - 1) AS g
       JOIN p ON p.rn = g % c.n`,
    [count],
  );
}

/** Fresh planner statistics, as autovacuum would gather some minutes after a bulk load. */
export async function analyze(db: Queryable): Promise<void> {
  await query(db, 'ANALYZE');
}
