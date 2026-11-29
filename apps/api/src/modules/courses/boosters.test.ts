import type { BoosterTrigger } from '@manabi/core';
import { query, withTransaction } from '../../db/db';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedCourse, seedUser } from '../../test/fixtures';
import { clearLeaderboardCache, getLeaderboard } from '../social/service';
import { getStats } from '../stats/service';
import type { ScopedUserId } from '../auth/service';
import { insertEnrollment, insertBooster } from './queries';
import { awardChallengeXp, awardXp, grantEarnedBoosters } from './service';

// Integration tests for XP boosters (issue #73): FR-169, FR-170.

describeWithDb('XP boosters', () => {
  const pool = useTestDatabase();
  const minutes = (n: number, from = new Date()) => new Date(from.getTime() + n * 60_000);

  async function learner(username = 'learner') {
    const user = await seedUser(pool(), { username, timeZone: 'UTC' });
    const [existing] = await query<{ id: number }>(pool(), `SELECT id FROM courses`);
    const courseId = existing?.id ?? (await seedCourse(pool()));
    await insertEnrollment(pool(), user.id, courseId);
    return { userId: user.id, courseId };
  }

  const boost = (userId: number, multiplier: number, startedAt: Date, endsAt: Date) =>
    insertBooster(pool(), { userId, multiplier, reason: 'daily_goal', startedAt, endsAt });

  const ledger = () =>
    query(pool(), `SELECT base_amount, multiplier::float AS multiplier, amount FROM xp_events`);

  const boosters = (userId: number) =>
    query<{ multiplier: number; reason: string; started_at: Date; ends_at: Date }>(
      pool(),
      `SELECT multiplier::float AS multiplier, reason, started_at, ends_at
         FROM boosters WHERE user_id = $1 ORDER BY id`,
      [userId],
    );

  const grant = (userId: number, triggers: BoosterTrigger[], now: Date) =>
    withTransaction(pool(), (client) => grantEarnedBoosters(client, userId, 0, triggers, now));

  it('stores base amount, multiplier and boosted amount (FR-170)', async () => {
    const { userId, courseId } = await learner();
    await boost(userId, 1.5, minutes(-1), minutes(9));
    const award = await awardXp(pool(), { userId, courseId, reason: 'review_correct', refId: 1 });
    expect(award).toMatchObject({ xpEarned: 2, totalXp: 2 });
    expect(await ledger()).toEqual([{ base_amount: 1, multiplier: 1.5, amount: 2 }]);
  });

  it('stops multiplying once the booster expires', async () => {
    const { userId, courseId } = await learner();
    const at = new Date();
    await boost(userId, 2, minutes(-15, at), at);
    await awardXp(pool(), { userId, courseId, reason: 'lesson_new', refId: 1, at });
    expect(await ledger()).toEqual([{ base_amount: 10, multiplier: 1, amount: 10 }]);
  });

  it('boosts a unit challenge award on top of its 1.5x base amount (FR-058)', async () => {
    const { userId, courseId } = await learner();
    await boost(userId, 2, minutes(-1), minutes(9));
    await withTransaction(pool(), (client) =>
      awardChallengeXp(client, { userId, courseId, unitId: 7, accuracy: 50 }),
    );
    expect(await ledger()).toEqual([{ base_amount: 15, multiplier: 2, amount: 30 }]);
  });

  it('counts boosted XP toward the daily goal and the leaderboard', async () => {
    clearLeaderboardCache();
    const { userId, courseId } = await learner();
    await boost(userId, 3, minutes(-1), minutes(9));
    await awardXp(pool(), { userId, courseId, reason: 'lesson_new', refId: 1 });
    expect(await getStats(pool(), userId as ScopedUserId)).toMatchObject({
      todayXp: 30,
      booster: { multiplier: 3 },
    });
    const board = await getLeaderboard(pool(), new Date(), 'UTC');
    expect(board.entries.map((e) => e.xp)).toEqual([30]);
  });

  it('starts the booster a trigger earns, shown in the stats', async () => {
    const { userId } = await learner();
    const now = new Date();
    await grant(userId, ['perfect_lesson'], now);
    expect(await boosters(userId)).toEqual([
      { multiplier: 1.5, reason: 'perfect_lesson', started_at: now, ends_at: minutes(10, now) },
    ]);
    expect((await getStats(pool(), userId as ScopedUserId)).booster).toEqual({
      multiplier: 1.5,
      endsAt: minutes(10, now).toISOString(),
    });
  });

  it('extends a running booster for an equal or lower one', async () => {
    const { userId } = await learner();
    const now = new Date();
    await boost(userId, 2, minutes(-1, now), minutes(4, now));
    await grant(userId, ['perfect_lesson'], now);
    expect(await boosters(userId)).toEqual([
      expect.objectContaining({ multiplier: 2, ends_at: minutes(9, now) }),
    ]);
  });

  it('ends a running booster now when a higher one replaces it', async () => {
    const { userId } = await learner();
    const now = new Date();
    const started = minutes(-1, now);
    await boost(userId, 1.5, started, minutes(4, now));
    await grant(userId, ['unit_complete'], now);
    expect(await boosters(userId)).toEqual([
      { multiplier: 1.5, reason: 'daily_goal', started_at: started, ends_at: now },
      { multiplier: 3, reason: 'unit_complete', started_at: now, ends_at: minutes(15, now) },
    ]);
  });

  it('replaces a booster started after the grant time without overlapping it', async () => {
    const { userId } = await learner();
    const now = new Date();
    // A concurrent transaction started this one just after `now` was taken.
    await boost(userId, 1.5, minutes(1, now), minutes(11, now));
    await grant(userId, ['unit_complete'], now);
    const later = new Date(minutes(1, now).getTime() + 1);
    expect((await boosters(userId)).map((b) => [b.multiplier, b.ends_at])).toEqual([
      [1.5, later],
      [3, minutes(15, later)],
    ]);
  });

  it('grants 2x when XP reaches the daily goal, once', async () => {
    const { userId, courseId } = await learner();
    const earn = () =>
      withTransaction(pool(), async (client) => {
        const xp = await awardXp(client, { userId, courseId, reason: 'lesson_new', refId: 1 });
        await grantEarnedBoosters(client, userId, xp.xpEarned, []);
      });
    await earn(); // 10 of the default 20
    expect(await boosters(userId)).toEqual([]);
    await earn(); // 20: reached
    expect(await boosters(userId)).toEqual([
      expect.objectContaining({ multiplier: 2, reason: 'daily_goal' }),
    ]);
    const granted = await boosters(userId);
    await earn(); // past the goal already: nothing more
    expect(await boosters(userId)).toEqual(granted);
  });

  it('grants 3x on each 7th day of a streak', async () => {
    const { userId, courseId } = await learner();
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    await query(
      pool(),
      `INSERT INTO user_stats (user_id, current_streak, longest_streak, last_active_date)
       VALUES ($1, 6, 6, $2)`,
      [userId, yesterday],
    );
    await withTransaction(pool(), async (client) => {
      const xp = await awardXp(client, { userId, courseId, reason: 'lesson_new', refId: 1 });
      await grantEarnedBoosters(client, userId, xp.xpEarned, []);
    });
    expect(await boosters(userId)).toEqual([
      expect.objectContaining({ multiplier: 3, reason: 'streak_week' }),
    ]);
  });
});
