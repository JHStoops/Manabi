import { query } from '../../db/db';
import { closeWeekJob } from '../../jobs/closeWeek';
import { testApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedCourse, seedUser } from '../../test/fixtures';
import { sessionOf } from '../../test/session';
import { hashPassword } from '../auth/passwords';
import { insertEnrollment } from '../courses/queries';
import { awardXp } from '../courses/service';
import type { ScopedUserId } from '../auth/service';
import {
  clearLeaderboardCache,
  closeLastWeek,
  getBadges,
  getLeaderboard,
  getProfile,
  listFriends,
  weekOf,
} from './service';
import { xpInWeek } from '../achievements/queries';

// FR-180, FR-181, FR-184: the weekly board, its cache and the Monday rollover.
// 2026-11-23 is a Monday. All times are in the server zone, here UTC.
const UTC = 'UTC';
const WEEK = '2026-11-23';
const midweek = new Date('2026-11-25T12:00:00Z');

describeWithDb('weekly leaderboard', () => {
  const pool = useTestDatabase();
  beforeEach(clearLeaderboardCache);

  async function learner(username: string, settings: object = {}) {
    const user = await seedUser(pool(), { username, timeZone: UTC });
    await query(pool(), `UPDATE users SET settings = $2 WHERE id = $1`, [
      user.id,
      JSON.stringify(settings),
    ]);
    const [existing] = await query<{ id: number }>(pool(), `SELECT id FROM courses`);
    const courseId = existing?.id ?? (await seedCourse(pool()));
    await insertEnrollment(pool(), user.id, courseId);
    return { userId: user.id, courseId };
  }
  const earn = (who: { userId: number; courseId: number }, times: number, at: string) =>
    Promise.all(
      Array.from({ length: times }, () =>
        awardXp(pool(), { ...who, reason: 'lesson_new', refId: null, at: new Date(at) }),
      ),
    );

  it('ranks opted-in learners by this week XP, with ties sharing a rank', async () => {
    const a = await learner('a');
    const b = await learner('b');
    const c = await learner('c');
    const d = await learner('d');
    await earn(a, 3, '2026-11-24T10:00:00Z');
    await earn(b, 1, '2026-11-24T10:00:00Z');
    await earn(c, 1, '2026-11-25T10:00:00Z');
    await earn(d, 5, '2026-11-22T23:00:00Z'); // last week: not counted
    const board = await getLeaderboard(pool(), midweek, UTC);
    expect(board.weekStart).toBe(WEEK);
    expect(board.entries.map((e) => [e.displayName, e.rank])).toEqual([
      ['a', 1],
      ['b', 2],
      ['c', 2],
    ]);
  });

  it('leaves out opted-out learners, who can still see the board', async () => {
    const a = await learner('a');
    const hidden = await learner('hidden', { appearOnLeaderboard: false });
    await earn(a, 1, '2026-11-24T10:00:00Z');
    await earn(hidden, 9, '2026-11-24T10:00:00Z');
    const board = await getLeaderboard(pool(), midweek, UTC);
    expect(board.entries.map((e) => e.displayName)).toEqual(['a']);
  });

  it('serves the board and badges to a signed-in opted-out learner only', async () => {
    const { app, close } = await testApp({ pool: pool() });
    try {
      expect((await app.inject({ method: 'GET', url: '/api/v1/leaderboard' })).statusCode).toBe(
        401,
      );
      const user = await seedUser(pool(), {
        username: 'quiet',
        timeZone: UTC,
        passwordHash: await hashPassword('correct horse battery'),
      });
      await query(
        pool(),
        `UPDATE users SET settings = '{"appearOnLeaderboard": false}' WHERE id=$1`,
        [user.id],
      );
      const { cookies } = await sessionOf(app, 'quiet', 'correct horse battery');
      const board = await app.inject({ method: 'GET', url: '/api/v1/leaderboard', cookies });
      expect(board.statusCode).toBe(200);
      expect(board.json().entries).toEqual([]);
      const badges = await app.inject({ method: 'GET', url: '/api/v1/me/badges', cookies });
      expect(badges.json()).toEqual({ badges: [] });
    } finally {
      await close();
    }
  });

  it('caches the board for 30 seconds', async () => {
    const a = await learner('a');
    await earn(a, 1, '2026-11-24T10:00:00Z');
    const t0 = new Date('2026-11-25T12:00:00Z');
    expect((await getLeaderboard(pool(), t0, UTC)).entries[0]?.xp).toBe(10);
    await earn(a, 1, '2026-11-25T11:00:00Z');
    const within = new Date(t0.getTime() + 29_000);
    expect((await getLeaderboard(pool(), within, UTC)).entries[0]?.xp).toBe(10);
    const after = new Date(t0.getTime() + 31_000);
    expect((await getLeaderboard(pool(), after, UTC)).entries[0]?.xp).toBe(20);
  });

  it('reads the board anew every time with LEADERBOARD_CACHE_SECONDS=0', async () => {
    const a = await learner('a');
    const { app, close } = await testApp({ pool: pool(), env: { LEADERBOARD_CACHE_SECONDS: '0' } });
    try {
      const passwordHash = await hashPassword('correct horse battery');
      await seedUser(pool(), { username: 'viewer', timeZone: UTC, passwordHash });
      const { cookies } = await sessionOf(app, 'viewer', 'correct horse battery');
      const xp = async () => {
        const board = await app.inject({ method: 'GET', url: '/api/v1/leaderboard', cookies });
        return board.json().entries[0]?.xp;
      };
      await earn(a, 1, new Date().toISOString());
      expect(await xp()).toBe(10);
      await earn(a, 1, new Date().toISOString());
      expect(await xp()).toBe(20);
    } finally {
      await close();
    }
  });

  it('writes ranks and top-three badges once at the week boundary', async () => {
    const who = [await learner('a'), await learner('b'), await learner('c'), await learner('d')];
    await earn(who[0]!, 4, '2026-11-24T10:00:00Z');
    await earn(who[1]!, 3, '2026-11-26T10:00:00Z');
    await earn(who[2]!, 2, '2026-11-29T23:59:30Z'); // Sunday 23:59, still this week
    await earn(who[3]!, 1, '2026-11-29T23:00:00Z');
    await earn(who[0]!, 9, '2026-11-30T00:00:01Z'); // next week

    // #350: the Monday 00:00 run was missed; a later hourly run that week still closes it.
    expect(await closeLastWeek(pool(), new Date('2026-12-02T05:00:00Z'), UTC)).toBe(4);
    expect(await closeLastWeek(pool(), new Date('2026-11-30T00:00:00Z'), UTC)).toBe(0);
    expect(await closeLastWeek(pool(), new Date('2026-12-06T23:00:00Z'), UTC)).toBe(0);

    const rows = await query(
      pool(),
      `SELECT week_start::text, user_id, rank FROM weekly_results ORDER BY rank`,
    );
    expect(rows.map((r) => [r.week_start, r.rank])).toEqual([
      [WEEK, 1],
      [WEEK, 2],
      [WEEK, 3],
      [WEEK, 4],
    ]);
    expect((await getBadges(pool(), who[0]!.userId)).badges).toEqual([
      { weekStart: WEEK, rank: 1, xp: 40 },
    ]);
    expect((await getBadges(pool(), who[3]!.userId)).badges).toEqual([]);
  });

  it('closes the week after a grace period so XP committed just after Monday 00:00 counts (#415)', async () => {
    const who = await learner('a');
    await earn(who, 1, '2026-11-24T10:00:00Z');

    expect(await closeLastWeek(pool(), new Date('2026-11-30T00:00:00Z'), UTC)).toBe(0);
    expect(await query(pool(), `SELECT 1 FROM weekly_results`)).toEqual([]);

    await earn(who, 2, '2026-11-29T23:59:59Z'); // committed after the 00:00 run
    expect(await closeLastWeek(pool(), new Date('2026-11-30T01:00:00Z'), UTC)).toBe(1);

    const rows = await query(pool(), `SELECT week_start::text, xp, rank FROM weekly_results`);
    expect(rows).toEqual([{ week_start: WEEK, xp: 30, rank: 1 }]);
  });

  it('still closes the week at the last catch-up run, the following Monday 00:00 (#415)', async () => {
    await earn(await learner('a'), 1, '2026-11-24T10:00:00Z');

    expect(await closeLastWeek(pool(), new Date('2026-12-07T00:00:00Z'), UTC)).toBe(1);
    const rows = await query(pool(), `SELECT week_start::text FROM weekly_results`);
    expect(rows).toEqual([{ week_start: WEEK }]);
  });

  it('counts profile and friends-list weekly XP over the leaderboard week (issue #361)', async () => {
    // TZ=Asia/Tokyo with a database zone of UTC (or any other): early Monday in Tokyo is still
    // Sunday in UTC, so a week taken from the database's zone would count last week's XP.
    const TOKYO = 'Asia/Tokyo';
    const now = new Date('2026-11-22T20:00:00Z'); // Monday 2026-11-23 05:00 in Tokyo
    const viewer = await learner('viewer');
    const ken = await learner('ken');
    await earn(ken, 2, '2026-11-22T10:00:00Z'); // Sunday 19:00 Tokyo: last week
    await earn(ken, 1, '2026-11-22T16:00:00Z'); // Monday 01:00 Tokyo: this week
    await query(pool(), `INSERT INTO follows (follower_id, followee_id) VALUES ($1, $2)`, [
      viewer.userId,
      ken.userId,
    ]);

    const board = await getLeaderboard(pool(), now, TOKYO);
    expect(board.weekStart).toBe(WEEK);
    const boardXp = board.entries.find((e) => e.userId === ken.userId)!.xp;
    expect(boardXp).toBeGreaterThan(0);
    const viewerId = viewer.userId as ScopedUserId;
    expect((await getProfile(pool(), viewerId, ken.userId, now, TOKYO)).weeklyXp).toBe(boardXp);
    const { friends } = await listFriends(pool(), viewerId, now, TOKYO);
    expect(friends.map((f) => f.weeklyXp)).toEqual([boardXp]);
    // The xp_in_week achievement counts the same week (FR-165).
    const week = await weekOf(pool(), now, TOKYO);
    expect(week).toEqual({ start: WEEK, timeZone: TOKYO });
    expect(await xpInWeek(pool(), ken.userId, week)).toBe(boardXp);
    // In UTC the same instant is still last week, where all three awards count.
    clearLeaderboardCache();
    const utcBoard = await getLeaderboard(pool(), now, UTC);
    const utcXp = utcBoard.entries.find((e) => e.userId === ken.userId)!.xp;
    expect(utcXp).toBe(boardXp * 3);
    expect((await getProfile(pool(), viewerId, ken.userId, now, UTC)).weeklyXp).toBe(utcXp);
  });

  it('is an hourly scheduled job, so a missed Monday 00:00 run is caught up', () => {
    expect(closeWeekJob.cron).toBe('0 * * * *');
  });
});
