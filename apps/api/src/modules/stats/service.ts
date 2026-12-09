import type { Pool } from 'pg';
import {
  BOOSTER_STREAK_DAYS,
  STREAK_DAY_XP,
  advanceStreak,
  declineFreezes,
  pendingFreezeSpend,
  learnerSettingsSchema,
  settleMissedDays,
  spendFreezes,
} from '@manabi/core';
import type { BoosterTrigger, StreakState, UserStats } from '@manabi/core';
import type { Queryable } from '../../db/db';
import { withTransaction } from '../../db/db';
import { AppError } from '../../errors';
import type { ScopedUserId } from '../auth/service';
import * as q from './queries';

// Streak and daily goal (FR-161, FR-163, FR-164; SDD section 7).

const toState = (r: q.StatsRow): StreakState => ({
  currentStreak: r.current_streak,
  longestStreak: r.longest_streak,
  freezes: r.freezes,
  lastActiveDate: r.last_active_date,
});

const toRow = (s: StreakState): q.StatsRow => ({
  current_streak: s.currentStreak,
  longest_streak: s.longestStreak,
  freezes: s.freezes,
  last_active_date: s.lastActiveDate,
});

/**
 * FR-163, FR-164: after an XP award on `localDate`, advances the streak once the learner's XP for
 * that date, across courses, reaches 10. Runs in the award's transaction. The user_stats row lock
 * serializes a learner's awards, so two courses' awards cannot both miss the threshold.
 */
export async function recordXpForStreak(db: Queryable, userId: number, localDate: string) {
  const stats = await q.lockStats(db, userId);
  if (stats.last_active_date !== null && stats.last_active_date >= localDate) return;
  if ((await q.sumXpOnDate(db, userId, localDate)) < STREAK_DAY_XP) return;
  await q.saveStats(db, userId, toRow(advanceStreak(toState(stats), localDate)));
}

/** Issue #359: locks (creating if missing) the learner's user_stats row until the transaction ends. */
export async function lockUserStats(db: Queryable, userId: number): Promise<void> {
  await q.lockStats(db, userId);
}

/**
 * FR-169: the boosters `xpEarned` (a progress transaction's XP, already recorded) earned today:
 * reaching the daily goal, and a day that made the streak a multiple of 7. Locks user_stats
 * first, which also serializes a learner's booster grants.
 */
export async function dayBoosterTriggers(
  db: Queryable,
  userId: number,
  xpEarned: number,
): Promise<BoosterTrigger[]> {
  await q.lockStats(db, userId);
  if (xpEarned === 0) return [];
  const row = (await q.findUserStats(db, userId))!;
  const before = row.today_xp - xpEarned;
  const goal = learnerSettingsSchema.parse(row.settings).dailyGoal;
  const triggers: BoosterTrigger[] = [];
  if (before < goal && row.today_xp >= goal) triggers.push('daily_goal');
  // The day started counting toward the streak in this transaction (recordXpForStreak).
  if (
    before < STREAK_DAY_XP &&
    row.last_active_date === row.today &&
    row.current_streak % BOOSTER_STREAK_DAYS === 0
  ) {
    triggers.push('streak_week');
  }
  return triggers;
}

/**
 * FR-164: the hourly job. Resets the streak of learners who missed more days (in their own time
 * zone) than they hold freezes; it never spends freezes. One transaction per learner; running it
 * again, or after skipped runs, gives the same result. Returns how many were checked.
 */
export async function settleStreaks(db: Pool): Promise<number> {
  const due = await q.listStreaksToSettle(db);
  for (const { user_id, today } of due) {
    await withTransaction(db, async (client) => {
      const stats = await q.lockStats(client, user_id);
      await q.saveStats(client, user_id, toRow(settleMissedDays(toState(stats), today)));
    });
  }
  return due.length;
}

/**
 * FR-164: the learner's answer to the freeze offer. Re-checks the gap under the user_stats lock;
 * with no offer open (answered already, streak reset, or the day was counted) it is a 409.
 */
export async function chooseFreezes(
  db: Pool,
  userId: ScopedUserId,
  spend: boolean,
): Promise<UserStats> {
  await withTransaction(db, async (client) => {
    const stats = toState(await q.lockStats(client, userId));
    const today = await q.findLocalToday(client, userId);
    if (!pendingFreezeSpend(stats, today)) {
      throw new AppError('conflict', 'There are no streak freezes to spend');
    }
    await q.saveStats(
      client,
      userId,
      toRow(spend ? spendFreezes(stats, today) : declineFreezes(stats)),
    );
  });
  return getStats(db, userId);
}

/** FR-161, FR-163, FR-164: the Learn tab's daily goal and streak. */
export async function getStats(db: Queryable, userId: ScopedUserId): Promise<UserStats> {
  const row = await q.findUserStats(db, userId);
  if (!row) throw new AppError('not_found', 'User not found');
  return {
    dailyGoal: learnerSettingsSchema.parse(row.settings).dailyGoal,
    todayXp: row.today_xp,
    currentStreak: row.current_streak,
    longestStreak: row.longest_streak,
    freezes: row.freezes,
    pendingFreezeSpend: pendingFreezeSpend(toState(row), row.today),
    booster: row.booster_ends_at && {
      multiplier: Number(row.booster_multiplier),
      endsAt: row.booster_ends_at.toISOString(),
    },
  };
}
