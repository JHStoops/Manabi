import type { FastifyInstance } from 'fastify';
import type { AchievementList, MetricFamily } from '@manabi/core';
import { query, withTransaction } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedCourse, seedUser } from '../../test/fixtures';
import { insertCourse } from '../content/queries';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';
import { serverTimeZone } from '../social/service';
import { evaluateAchievements } from './service';

// FR-165 (#71): the achievements engine, one test per metric family at its thresholds, plus the
// seeded definitions and the /me/achievements routes.

describeWithDb('achievements', () => {
  const pool = useTestDatabase();

  const sql = <R extends object = { id: number }>(text: string, params: unknown[] = []) =>
    query<R>(pool(), text, params);

  /**
   * Runs the engine for the given families in its own transaction, for progress in `courseId`
   * (default: the learner's first course); returns the unlocked keys.
   */
  const evaluate = (userId: number, families: MetricFamily[], courseId?: number) =>
    withTransaction(pool(), async (client) => {
      const course =
        courseId ??
        (
          await query<{ course_id: number }>(
            client,
            `SELECT course_id FROM enrollments WHERE user_id = $1 ORDER BY course_id LIMIT 1`,
            [userId],
          )
        )[0]!.course_id;
      return evaluateAchievements(client, userId, families, course);
    }).then((unlocked) => unlocked.map((a) => a.key));

  async function setup() {
    const user = await seedUser(pool());
    const courseId = await seedCourse(pool());
    await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [user.id, courseId]);
    await sql(`UPDATE courses SET status = 'published' WHERE id = $1`, [courseId]);
    return { userId: user.id, courseId };
  }

  /** `count` items of `type`; returns their ids. */
  async function items(courseId: number, type: string, count: number, from = 1) {
    const rows = await sql(
      `INSERT INTO items (course_id, key, type)
       SELECT $1, 'ja:' || $2 || ':' || n, $2 FROM generate_series($3::int, $4::int) AS n
       RETURNING id`,
      [courseId, type, from, from + count - 1],
    );
    return rows.map((r) => r.id);
  }

  /** Puts items into reviews at `stage`, with the given facets. */
  async function progress(userId: number, itemIds: number[], stage: number, facets = ['meaning']) {
    await sql(
      `INSERT INTO item_progress (user_id, item_id, facet, stage, due_at)
       SELECT $1, i, f, $3::smallint, CASE WHEN $3 = 8 THEN NULL ELSE now() END
         FROM unnest($2::bigint[]) AS i, unnest($4::text[]) AS f
       ON CONFLICT (user_id, item_id, facet) DO UPDATE SET stage = EXCLUDED.stage,
         due_at = EXCLUDED.due_at`,
      [userId, itemIds, stage, facets],
    );
  }

  it('seeds every Product Spec achievement group as data (Product Spec section 9)', async () => {
    const rows = await sql<{ group_key: string; n: number }>(
      `SELECT group_key, count(*)::int AS n FROM achievements GROUP BY group_key ORDER BY 1`,
    );
    expect(rows).toEqual([
      { group_key: 'characters', n: 5 },
      { group_key: 'course', n: 16 },
      { group_key: 'drawing', n: 1 },
      { group_key: 'effort', n: 3 },
      { group_key: 'grammar', n: 3 },
      { group_key: 'streak', n: 4 },
      { group_key: 'words', n: 4 },
    ]);
    expect(
      await sql(`SELECT key FROM achievements WHERE metric = 'streak_days' ORDER BY threshold`),
    ).toEqual([
      { key: 'streak_7' },
      { key: 'streak_30' },
      { key: 'streak_100' },
      { key: 'streak_365' },
    ]);
  });

  it('streak_days: 7, 30, 100 and 365 days, each awarded once', async () => {
    const { userId } = await setup();
    const streak = (n: number) =>
      sql(
        `INSERT INTO user_stats (user_id, current_streak, longest_streak) VALUES ($1, $2, $2)
         ON CONFLICT (user_id) DO UPDATE SET current_streak = $2, longest_streak = $2`,
        [userId, n],
      );
    expect(await evaluate(userId, ['streak_days'])).toEqual([]);
    await streak(6);
    expect(await evaluate(userId, ['streak_days'])).toEqual([]);
    await streak(7);
    expect(await evaluate(userId, ['streak_days'])).toEqual(['streak_7']);
    expect(await evaluate(userId, ['streak_days'])).toEqual([]);
    await streak(29);
    expect(await evaluate(userId, ['streak_days'])).toEqual([]);
    await streak(30);
    expect(await evaluate(userId, ['streak_days'])).toEqual(['streak_30']);
    // A learner who jumps past several thresholds earns them all at once.
    await streak(365);
    expect(await evaluate(userId, ['streak_days'])).toEqual(['streak_100', 'streak_365']);
    expect(await sql(`SELECT count(*)::int AS n FROM user_achievements`)).toEqual([{ n: 4 }]);
  });

  it('only recomputes the metric families it is given', async () => {
    const { userId } = await setup();
    await sql(
      `INSERT INTO user_stats (user_id, current_streak, longest_streak) VALUES ($1, 7, 7)`,
      [userId],
    );
    expect(await evaluate(userId, ['reviews_in_day', 'xp_in_week'])).toEqual([]);
    expect(await evaluate(userId, [])).toEqual([]);
    expect(await evaluate(userId, ['streak_days'])).toEqual(['streak_7']);
  });

  it('familiar_items:characters: Japanese kanji with every facet at stage 4 or above', async () => {
    const { userId, courseId } = await setup();
    const kanji = await items(courseId, 'kanji', 50);
    await progress(userId, kanji.slice(0, 9), 4, ['meaning', 'reading']);
    // A word at Familiar and a kanji still Learning do not count.
    await progress(userId, await items(courseId, 'word', 1), 4);
    await progress(userId, kanji.slice(9, 10), 3, ['meaning', 'reading']);
    expect(await evaluate(userId, ['familiar_items'])).toEqual([]);
    // One facet up is not enough; both are.
    await progress(userId, kanji.slice(9, 10), 4, ['meaning']);
    expect(await evaluate(userId, ['familiar_items'])).toEqual([]);
    await progress(userId, kanji.slice(9, 10), 6, ['reading']);
    expect(await evaluate(userId, ['familiar_items'])).toEqual(['characters_10']);
    await progress(userId, kanji.slice(10, 49), 8);
    // Kana are not characters for these achievements (owner decision on #272).
    await progress(userId, await items(courseId, 'kana', 1), 8);
    expect(await evaluate(userId, ['familiar_items'])).toEqual([]);
    await progress(userId, kanji.slice(49), 5);
    expect(await evaluate(userId, ['familiar_items'])).toEqual(['characters_50']);
  });

  it('familiar_items: a word retired from below Familiar does not count (#78)', async () => {
    const { userId, courseId } = await setup();
    const words = await items(courseId, 'word', 100);
    await progress(userId, words.slice(0, 99), 4);
    await progress(userId, words.slice(99), 8);
    const manual = (type: string, before: number, after: number) =>
      sql(
        `INSERT INTO review_log (user_id, item_id, facet, exercise_type, correct, stage_before,
                                 stage_after)
         VALUES ($1, $2, 'meaning', $3, true, $4, $5)`,
        [userId, words[99], type, before, after],
      );
    await manual('manual_retire', 2, 8);
    expect(await evaluate(userId, ['familiar_items'])).toEqual([]);
    // Reset, then reviewed up and retired from Familiar: it counts.
    await manual('manual_reset', 8, 1);
    await manual('manual_retire', 5, 8);
    expect(await evaluate(userId, ['familiar_items'])).toEqual(['words_100']);
  });

  it('familiar_items: the latest-manual-entry lookup uses the partial index (#341, NFR-01)', async () => {
    const { userId, courseId } = await setup();
    const [item] = await items(courseId, 'word', 1);
    // Rows are few here, so make the planner prefer the index the way a large table would.
    const plan = await withTransaction(pool(), async (client) => {
      await client.query('SET LOCAL enable_seqscan = off');
      await client.query('SET LOCAL enable_bitmapscan = off');
      const rows = await query<{ 'QUERY PLAN': string }>(
        client,
        `EXPLAIN SELECT 1 FROM review_log r WHERE r.user_id = $1 AND r.item_id = $2
            AND r.exercise_type IN ('manual_reset', 'manual_retire') ORDER BY r.id DESC LIMIT 1`,
        [userId, item],
      );
      return rows.map((r) => r['QUERY PLAN']).join('\n');
    });
    expect(plan).toContain('review_log_manual_idx');
  });

  it('familiar_items:words: 100 words at Familiar', async () => {
    const { userId, courseId } = await setup();
    const words = await items(courseId, 'word', 100);
    await progress(userId, words.slice(0, 99), 4);
    await progress(userId, words.slice(99), 2);
    expect(await evaluate(userId, ['familiar_items'])).toEqual([]);
    await progress(userId, words.slice(99), 4);
    expect(await evaluate(userId, ['familiar_items'])).toEqual(['words_100']);
  });

  it('learned_items:grammar: grammar points in reviews, at 10', async () => {
    const { userId, courseId } = await setup();
    const points = await items(courseId, 'grammar', 10);
    await progress(userId, points.slice(0, 9), 1, ['usage', 'form']);
    expect(await evaluate(userId, ['learned_items'])).toEqual([]);
    await progress(userId, points.slice(9), 1);
    expect(await evaluate(userId, ['learned_items'])).toEqual(['grammar_10']);
  });

  it('sections_completed: sections with every published unit finished', async () => {
    const { userId, courseId } = await setup();
    const [kana] = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 'ja-en:kana', 0, 'Kana', 'kana') RETURNING id`,
      [courseId],
    );
    const units = await sql(
      `INSERT INTO units (section_id, key, position, title, status)
       VALUES ($1, 'k1', 0, 'k1', 'published'), ($1, 'k2', 1, 'k2', 'published'),
              ($1, 'k3', 2, 'k3', 'draft')
       RETURNING id`,
      [kana!.id],
    );
    const finish = (unitId: number) =>
      sql(`INSERT INTO unit_completions (user_id, unit_id) VALUES ($1, $2)`, [userId, unitId]);
    // An N5 section with no published unit is never complete.
    await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 'ja-en:n5', 1, 'N5', 'N5')`,
      [courseId],
    );
    expect(await evaluate(userId, ['sections_completed'])).toEqual([]);
    await finish(units[0]!.id);
    expect(await evaluate(userId, ['sections_completed'])).toEqual([]);
    // The draft unit does not count.
    await finish(units[1]!.id);
    expect(await evaluate(userId, ['sections_completed'])).toEqual(['sections_1']);
    // A second finished section reaches the next threshold.
    const [n4] = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 'ja-en:n4', 2, 'N4', 'N4') RETURNING id`,
      [courseId],
    );
    const [n4Unit] = await sql(
      `INSERT INTO units (section_id, key, position, title, status)
       VALUES ($1, 'n4', 0, 'n4', 'published') RETURNING id`,
      [n4!.id],
    );
    await finish(n4Unit!.id);
    expect(await evaluate(userId, ['sections_completed'])).toEqual(['sections_2']);
  });

  it('levels_completed: a level needs every one of its sections finished (#449)', async () => {
    const { userId, courseId } = await setup();
    const sections = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 'ja-en:n5-1', 0, 'Part 1', 'N5'), ($1, 'ja-en:n5-2', 1, 'Part 2', 'N5')
       RETURNING id`,
      [courseId],
    );
    const addUnit = async (sectionId: number, key: string) =>
      (
        await sql(
          `INSERT INTO units (section_id, key, position, title, status)
           VALUES ($1, $2, 0, 'Unit', 'published') RETURNING id`,
          [sectionId, key],
        )
      )[0]!.id;
    const finish = (unitId: number) =>
      sql(`INSERT INTO unit_completions (user_id, unit_id) VALUES ($1, $2)`, [userId, unitId]);
    await finish(await addUnit(sections[0]!.id, 'u1'));
    // Part 2 has no published unit yet, then an unfinished one.
    expect(await evaluate(userId, ['levels_completed'])).toEqual([]);
    const second = await addUnit(sections[1]!.id, 'u2');
    expect(await evaluate(userId, ['levels_completed'])).toEqual([]);
    await finish(second);
    expect(await evaluate(userId, ['levels_completed'])).toEqual(['levels_1']);
  });

  it('course achievements go on to N2 and N1 (#510)', async () => {
    const { userId, courseId } = await setup();
    // The sections of the Japanese course, level by level.
    const levels = { kana: 1, N5: 3, N4: 3, N3: 5, N2: 5, N1: 6 };
    let position = 0;
    const finishLevel = async (level: string, count: number) => {
      for (let part = 1; part <= count; part++) {
        await sql(
          `WITH s AS (INSERT INTO sections (course_id, key, position, title, level_code)
                      VALUES ($1, $2, $3, 'Part', $4) RETURNING id),
                u AS (INSERT INTO units (section_id, key, position, title, status)
                      SELECT id, $2, 0, 'Unit', 'published' FROM s RETURNING id)
           INSERT INTO unit_completions (user_id, unit_id) SELECT $5, id FROM u`,
          [courseId, `ja-en:${level}-${part}`, position++, level, userId],
        );
      }
      return (await evaluate(userId, ['sections_completed', 'levels_completed'])).sort();
    };
    await finishLevel('kana', levels.kana);
    await finishLevel('N5', levels.N5);
    await finishLevel('N4', levels.N4);
    expect(await finishLevel('N3', levels.N3)).toEqual([
      'levels_4',
      'sections_10',
      'sections_12',
      'sections_8',
    ]);
    expect(await finishLevel('N2', levels.N2)).toEqual(['levels_5', 'sections_17']);
    expect(await finishLevel('N1', levels.N1)).toEqual(['levels_6', 'sections_23']);
  });

  it('sections_completed ignores a course that is not published', async () => {
    const { userId, courseId } = await setup();
    await sql(`UPDATE courses SET status = 'draft' WHERE id = $1`, [courseId]);
    const [kana] = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 'ja-en:kana', 0, 'Kana', 'kana') RETURNING id`,
      [courseId],
    );
    const [unit] = await sql(
      `INSERT INTO units (section_id, key, position, title, status)
       VALUES ($1, 'k1', 0, 'k1', 'published') RETURNING id`,
      [kana!.id],
    );
    await sql(`INSERT INTO unit_completions (user_id, unit_id) VALUES ($1, $2)`, [
      userId,
      unit!.id,
    ]);
    expect(await evaluate(userId, ['sections_completed'])).toEqual([]);
  });

  it('perfect_lessons: the first lesson completed at 100%', async () => {
    const { userId, courseId } = await setup();
    const [section] = await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 's', 0, 'N5', 'N5') RETURNING id`,
      [courseId],
    );
    const [unit] = await sql(
      `INSERT INTO units (section_id, key, position, title) VALUES ($1, 'u', 0, 'u') RETURNING id`,
      [section!.id],
    );
    const [lesson] = await sql(
      `INSERT INTO lessons (unit_id, key, position, type, title)
       VALUES ($1, 'l', 0, 'vocabulary', 'l') RETURNING id`,
      [unit!.id],
    );
    await sql(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed_at, best_accuracy)
       VALUES ($1, $2, now(), 99)`,
      [userId, lesson!.id],
    );
    expect(await evaluate(userId, ['perfect_lessons'])).toEqual([]);
    await sql(`UPDATE lesson_progress SET best_accuracy = 100 WHERE user_id = $1`, [userId]);
    expect(await evaluate(userId, ['perfect_lessons'])).toEqual(['first_perfect_lesson']);
  });

  it("reviews_in_day: 100 answers on the learner's local date", async () => {
    const { userId, courseId } = await setup();
    const [item] = await items(courseId, 'word', 1);
    const log = (n: number, at: string) =>
      sql(
        `INSERT INTO review_log (user_id, item_id, facet, exercise_type, correct, stage_before,
                                 stage_after, answered_at)
         SELECT $1, $2, 'meaning', 'choice', true, 1, 2, ${at} FROM generate_series(1, $3)`,
        [userId, item, n],
      );
    // Yesterday's answers (in Asia/Tokyo, the learner's zone) do not count.
    await log(
      50,
      `((now() AT TIME ZONE 'Asia/Tokyo')::date::timestamp AT TIME ZONE 'Asia/Tokyo') - interval '1 minute'`,
    );
    await log(99, 'now()');
    // Manual resets and retires are not answers (#78).
    await sql(
      `INSERT INTO review_log (user_id, item_id, facet, exercise_type, correct, stage_before,
                               stage_after)
       VALUES ($1, $2, 'meaning', 'manual_reset', false, 3, 1)`,
      [userId, item],
    );
    expect(await evaluate(userId, ['reviews_in_day'])).toEqual([]);
    await log(1, 'now()');
    expect(await evaluate(userId, ['reviews_in_day'])).toEqual(['reviews_100_day']);
  });

  it("xp_in_week: 1,000 XP this week, across courses, in the leaderboard's week", async () => {
    const { userId, courseId } = await setup();
    const tz = serverTimeZone();
    // `at` is SQL for the time; local_date is that time in the learner's zone.
    const xp = (amount: number, at = 'now()') =>
      sql(
        `INSERT INTO xp_events (user_id, course_id, base_amount, amount, reason, earned_at,
                                local_date)
         SELECT $1, $2, $3, $3, 'lesson_new', t, (t AT TIME ZONE 'Asia/Tokyo')::date
           FROM (SELECT ${at} AS t) AS at`,
        [userId, courseId, amount],
      );
    const weekStart = `(date_trunc('week', now() AT TIME ZONE '${tz}') AT TIME ZONE '${tz}')`;
    // A minute before this week's Monday 00:00 (server zone) is last week; the minute itself counts.
    await xp(500, `${weekStart} - interval '1 minute'`);
    await xp(1, weekStart);
    await xp(998);
    expect(await evaluate(userId, ['xp_in_week'])).toEqual([]);
    await xp(1);
    expect(await evaluate(userId, ['xp_in_week'])).toEqual(['xp_1000_week']);
  });

  it('leaves archived items out of the item metrics', async () => {
    const { userId, courseId } = await setup();
    const kanji = await items(courseId, 'kanji', 10);
    await progress(userId, kanji, 4);
    await sql(`UPDATE items SET archived_at = now() WHERE id = $1`, [kanji[0]]);
    expect(await evaluate(userId, ['familiar_items'])).toEqual([]);
    await sql(`UPDATE items SET archived_at = NULL WHERE id = $1`, [kanji[0]]);
    expect(await evaluate(userId, ['familiar_items'])).toEqual(['characters_10']);
  });

  it('characters_drawn: 100 distinct characters drawn from memory', async () => {
    const { userId, courseId } = await setup();
    const kanji = await items(courseId, 'kanji', 100);
    await sql(`INSERT INTO drawn_characters (user_id, item_id) SELECT $1, unnest($2::bigint[])`, [
      userId,
      kanji.slice(0, 99),
    ]);
    expect(await evaluate(userId, ['characters_drawn'])).toEqual([]);
    await sql(`INSERT INTO drawn_characters (user_id, item_id) VALUES ($1, $2)`, [
      userId,
      kanji[99],
    ]);
    expect(await evaluate(userId, ['characters_drawn'])).toEqual(['drawn_100']);
  });

  it('earns content achievements once per language, account-wide ones once (#272)', async () => {
    const { userId, courseId: ja } = await setup();
    const ko = await insertCourse(pool(), {
      key: 'ko-en',
      targetLang: 'ko',
      baseLang: 'en',
      plugin: 'ja',
      title: 'Korean',
    }).then((c) => c.id);
    await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [userId, ko]);
    await sql(
      `INSERT INTO user_stats (user_id, current_streak, longest_streak) VALUES ($1, 7, 7)`,
      [userId],
    );
    await progress(userId, await items(ja, 'word', 100), 4);
    // Japanese words do not count toward Korean.
    expect(await evaluate(userId, ['familiar_items', 'streak_days'], ko)).toEqual(['streak_7']);
    expect(await evaluate(userId, ['familiar_items', 'streak_days'], ja)).toEqual(['words_100']);
    await progress(userId, await items(ko, 'word', 100, 101), 4);
    expect(await evaluate(userId, ['familiar_items', 'streak_days'], ko)).toEqual(['words_100']);
    expect(
      await sql(
        `SELECT achievement_key AS key, language FROM user_achievements ORDER BY 1, 2 NULLS FIRST`,
      ),
    ).toEqual([
      { key: 'streak_7', language: null },
      { key: 'words_100', language: 'ja' },
      { key: 'words_100', language: 'ko' },
    ]);
    // Drawing counts the language's own characters.
    const kanji = await items(ja, 'kanji', 100);
    await sql(`INSERT INTO drawn_characters (user_id, item_id) SELECT $1, unnest($2::bigint[])`, [
      userId,
      kanji,
    ]);
    expect(await evaluate(userId, ['characters_drawn'], ko)).toEqual([]);
    expect(await evaluate(userId, ['characters_drawn'], ja)).toEqual(['drawn_100']);
  });

  it('awards once when two transactions race for the same unlock', async () => {
    const { userId } = await setup();
    await sql(
      `INSERT INTO user_stats (user_id, current_streak, longest_streak) VALUES ($1, 7, 7)`,
      [userId],
    );
    const results = await Promise.all([
      evaluate(userId, ['streak_days']),
      evaluate(userId, ['streak_days']),
    ]);
    expect(results.flat()).toEqual(['streak_7']);
  });

  describe('/me/achievements', () => {
    let current: TestApp | undefined;
    let app: FastifyInstance;
    const PASSWORD = 'correct horse battery';

    beforeEach(async () => {
      current = await testApp({ pool: pool() });
      app = current.app;
    });
    afterEach(async () => {
      await current?.close();
      current = undefined;
    });

    async function signIn(username: string) {
      const user = await seedUser(pool(), { username, passwordHash: await hashPassword(PASSWORD) });
      const login = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { identifier: username, password: PASSWORD },
      });
      return {
        userId: user.id,
        cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
        headers: { origin: 'http://localhost:3000' },
      };
    }

    it('lists every achievement and records a celebration as seen once', async () => {
      const aiko = await signIn('aiko');
      const ben = await signIn('ben');
      await sql(
        `INSERT INTO user_achievements (user_id, achievement_key) VALUES ($1, 'streak_7')`,
        [aiko.userId],
      );
      const list = async (who: typeof aiko) => {
        const res = await app.inject({ method: 'GET', url: '/api/v1/me/achievements', ...who });
        expect(res.statusCode).toBe(200);
        return res.json<AchievementList>().achievements;
      };
      // Not enrolled anywhere: only the 7 account-wide achievements.
      expect(await list(aiko)).toHaveLength(7);
      const courseId = await seedCourse(pool());
      await sql(`INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2)`, [
        aiko.userId,
        courseId,
      ]);
      await sql(
        `INSERT INTO user_achievements (user_id, achievement_key, language)
         VALUES ($1, 'words_100', 'ja')`,
        [aiko.userId],
      );
      const mine = await list(aiko);
      // Plus the 29 per-language ones for Japanese.
      expect(mine).toHaveLength(36);
      expect(mine.filter((a) => a.language === 'ja')).toHaveLength(29);
      expect(mine.find((a) => a.key === 'words_100')).toMatchObject({
        language: 'ja',
        group: 'words',
        earnedAt: expect.any(String),
      });
      expect(mine.find((a) => a.key === 'streak_7')).toMatchObject({
        language: null,
        group: 'streak',
        title: '7-day streak',
        threshold: 7,
        earnedAt: expect.any(String),
        seenAt: null,
      });
      expect(mine.filter((a) => a.earnedAt !== null)).toHaveLength(2);

      const seen = (who: typeof aiko, keys: string[], language: string | null = null) =>
        app.inject({
          method: 'POST',
          url: '/api/v1/me/achievements/seen',
          ...who,
          payload: { achievements: keys.map((key) => ({ key, language })) },
        });
      // The wrong language marks nothing; the right one marks it.
      await seen(aiko, ['words_100'], 'ko');
      expect((await list(aiko)).find((a) => a.key === 'words_100')!.seenAt).toBeNull();
      await seen(aiko, ['words_100'], 'ja');
      expect((await list(aiko)).find((a) => a.key === 'words_100')!.seenAt).toEqual(
        expect.any(String),
      );
      const first = await seen(aiko, ['streak_7', 'streak_30']);
      expect(first.statusCode).toBe(200);
      const seenAt = first
        .json<AchievementList>()
        .achievements.find((a) => a.key === 'streak_7')!.seenAt;
      expect(seenAt).toEqual(expect.any(String));
      // Seeing it again keeps the first time; an unearned key is ignored.
      await seen(aiko, ['streak_7']);
      expect((await list(aiko)).find((a) => a.key === 'streak_7')!.seenAt).toBe(seenAt);
      expect((await list(aiko)).find((a) => a.key === 'streak_30')!.earnedAt).toBeNull();
      // Another learner cannot see or mark someone else's unlock.
      expect((await seen(ben, ['streak_7'])).statusCode).toBe(200);
      expect((await list(ben)).every((a) => a.earnedAt === null)).toBe(true);

      expect((await seen(aiko, [])).statusCode).toBe(400);
      expect((await app.inject({ method: 'GET', url: '/api/v1/me/achievements' })).statusCode).toBe(
        401,
      );
    });
  });
});
