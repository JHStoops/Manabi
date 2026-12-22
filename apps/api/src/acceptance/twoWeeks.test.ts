import type { FastifyInstance } from 'fastify';
import type {
  AchievementList,
  DrillCompletion,
  DrillSession,
  ExerciseGenerator,
  LanguagePlugin,
  Leaderboard,
  LessonCompletion,
  LessonSession,
  ReviewAnswerResult,
  ReviewSession,
  UnlockedAchievement,
  UserStats,
  WeeklyBadges,
} from '@manabi/core';
import type * as Core from '@manabi/core';
import type * as LangJa from '@manabi/lang-ja';
import { query } from '../db/db';
import { closeWeekJob } from '../jobs/closeWeek';
import { settleStreaksJob } from '../jobs/settleStreaks';
import { SESSION_COOKIE } from '../modules/auth/guard';
import { hashPassword } from '../modules/auth/passwords';
import { clearLeaderboardCache } from '../modules/social/service';
import { testApp } from '../test/app';
import type { TestApp } from '../test/app';
import { openClockDatabase } from '../test/clockDatabase';
import type { ClockDatabase } from '../test/clockDatabase';
import { describeWithDb } from '../test/db';
import { seedUser } from '../test/fixtures';

/*
 * SRS section 7, v1.0 acceptance (#95): "Streak, freeze, level, achievements and the weekly
 * leaderboard behave as specified across a simulated two-week period", and "Items from completed
 * lessons come due and move through stages as specified". Four learners study through the real API
 * for 14 days, Monday to Sunday twice, while the hourly jobs run. Expected values are worked out
 * here from the Product Spec (sections 7 and 9), not read from the code's own tables.
 */

// A test language: any answer but 'Water' is wrong, and a word has one review facet.
jest.mock('../plugins', () => {
  const core = jest.requireActual<typeof Core>('@manabi/core');
  const { japanese } = jest.requireActual<typeof LangJa>('@manabi/lang-ja');
  const { testPlugin } = jest.requireActual<{ testPlugin: LanguagePlugin }>(
    '@manabi/core/src/testExerciseType',
  );
  const generate: ExerciseGenerator = (item, { facet }) =>
    (facet ? [facet] : ['1', '2', '3']).map((n) => ({
      type: 'test_echo',
      payload: { prompt: `${item.key}-${n}`, answer: 'Water' },
    }));
  const test: LanguagePlugin = {
    ...japanese,
    code: 'test',
    checkAnswer: testPlugin.checkAnswer,
    generators: { choice: generate },
    reviewFacets: () => ({ meaning: ['choice'] }),
  };
  return { languagePlugins: core.createLanguagePluginRegistry([japanese, test]) };
});

const PASSWORD = 'correct horse battery';
const DAYS = 14;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Monday 4 January 2027, 00:00 UTC. */
const START = Date.UTC(2027, 0, 4);
const WEEKS = ['2027-01-04', '2027-01-11'];

/** Product Spec section 7: hours to the next review after reaching stage 1, 2, 3, 4, 5. */
const INTERVAL_HOURS = [4, 24, 72, 168, 336];
/** Product Spec section 9: a new lesson (10) with the accuracy bonus (5). */
const LESSON_XP = 15;

jest.setTimeout(60_000);

describeWithDb('a simulated two weeks', () => {
  let clock: ClockDatabase;
  let current: TestApp;
  let app: FastifyInstance;
  let courseId: number;

  beforeAll(async () => {
    jest.useFakeTimers({
      now: START,
      // Only the date is simulated; timers keep running for the database client.
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });
    // FR-181: the board's weeks run in the server's time zone; here that is UTC on any machine.
    const options = Intl.DateTimeFormat('en', { timeZone: 'UTC' }).resolvedOptions();
    jest.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue(options);
    clock = await openClockDatabase('two_weeks');
    current = await testApp({ pool: clock.pool });
    app = current.app;
    clearLeaderboardCache();
    await at(START);
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    clearLeaderboardCache();
    await current?.close();
    await clock?.pool.end();
  });

  const at = async (ms: number) => {
    jest.setSystemTime(ms);
    await clock.setNow(new Date(ms));
  };
  const wait = (ms: number) => at(Date.now() + ms);
  const sql = <R extends object = { id: number }>(text: string, params: unknown[] = []) =>
    query<R>(clock.pool, text, params);

  /** 15 one-word lessons in two sections: two units of 7, and a third that nobody finishes. */
  async function seedCourse() {
    const [course] = await sql(
      `INSERT INTO courses (key, target_lang, base_lang, plugin, title, status)
       VALUES ('test-en', 'ja', 'en', 'test', 'Test', 'published') RETURNING id`,
    );
    courseId = course!.id;
    await sql(
      `INSERT INTO sections (course_id, key, position, title, level_code)
       VALUES ($1, 's1', 0, 'First', 'N5'), ($1, 's2', 1, 'Second', 'N4')`,
      [courseId],
    );
    await sql(
      `INSERT INTO units (section_id, key, position, title, status)
       SELECT s.id, v.key, v.position, v.key, 'published'
         FROM (VALUES ('s1', 'u0', 0), ('s1', 'u1', 1), ('s2', 'u2', 0)) AS v (section, key, position)
         JOIN sections s ON s.key = v.section`,
    );
    await sql(
      `INSERT INTO lessons (unit_id, key, position, type, title, status)
       SELECT u.id, 'l' || n, n, 'vocabulary', 'Lesson ' || n, 'published'
         FROM generate_series(0, 14) AS n JOIN units u ON u.key = 'u' || n / 7`,
    );
    await sql(
      `INSERT INTO items (course_id, key, type, level_code, data)
       SELECT $1, 'w' || n, 'word', 'N5',
              '{"written": "水", "reading": "みず", "meanings": ["water"]}'
         FROM generate_series(0, 14) AS n`,
      [courseId],
    );
    await sql(
      `INSERT INTO lesson_items (lesson_id, item_id, position)
       SELECT l.id, i.id, 0 FROM lessons l JOIN items i ON i.key = 'w' || substr(l.key, 2)`,
    );
    await sql(
      `INSERT INTO exercises (lesson_id, type, payload, origin)
       SELECT l.id, 'test_echo', jsonb_build_object('prompt', 'p' || n, 'answer', 'Water'),
              'authored'
         FROM lessons l, generate_series(1, 10) AS n`,
    );
  }

  /** A learner, what they did, and what the Product Spec says that comes to. */
  class Learner {
    userId = 0;
    /** XP per week, as the completions reported it. */
    xp = [0, 0];
    /** The keys of the achievements celebrated, by day (from 1). */
    unlocked: Record<number, string[]> = {};
    /** The word of each lesson completed: its review stage and when it is due. */
    words = new Map<string, { stage: number; due: number }>();
    private options: object = {};

    constructor(readonly name: string) {}

    async join(settings: object = {}, timeZone = 'UTC') {
      const passwordHash = await hashPassword(PASSWORD);
      const user = await seedUser(clock.pool, { username: this.name, passwordHash, timeZone });
      this.userId = user.id;
      const login = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { identifier: this.name, password: PASSWORD },
      });
      const cookie = login.cookies.find((c) => c.name === SESSION_COOKIE)!.value;
      this.options = {
        cookies: { [SESSION_COOKIE]: cookie },
        headers: { origin: 'http://localhost:3000' },
      };
      await this.call('POST', `/courses/${courseId}/enroll`);
      if (Object.keys(settings).length) await this.call('PATCH', '/me', { settings });
      return this;
    }

    async call<T>(method: 'GET' | 'POST' | 'PATCH', url: string, payload?: object): Promise<T> {
      const response = await app.inject({
        method,
        url: `/api/v1${url}`,
        ...this.options,
        ...(payload && { payload }),
      });
      if (response.statusCode >= 300) {
        throw new Error(`${this.name}: ${method} ${url}: ${response.statusCode} ${response.body}`);
      }
      return response.json<T>();
    }

    stats = () => this.call<UserStats>('GET', '/me/stats');
    badges = async () => (await this.call<WeeklyBadges>('GET', '/me/badges')).badges;

    private earned(result: { xpEarned: number; achievements: UnlockedAchievement[] }) {
      const day = Math.floor((Date.now() - START) / DAY);
      this.xp[Math.floor(day / 7)]! += result.xpEarned;
      for (const { key } of result.achievements) (this.unlocked[day + 1] ??= []).push(key);
    }

    /** Completes the next lesson of the path without a mistake. */
    async lesson() {
      const n = this.words.size;
      const [row] = await sql(`SELECT id FROM lessons WHERE key = $1`, [`l${n}`]);
      const started = await this.call<LessonSession>('POST', `/lessons/${row!.id}/sessions`, {});
      const done = await this.call<LessonCompletion>(
        'POST',
        `/lesson-sessions/${started.id}/complete`,
        { responses: started.exercises.map(() => ({ attempts: ['Water'] })) },
      );
      this.earned(done);
      expect(done.xpEarned).toBe(LESSON_XP);
      this.words.set(`w${n}`, { stage: 1, due: Date.now() + INTERVAL_HOURS[0]! * HOUR });
    }

    async drill() {
      const started = await this.call<DrillSession>('POST', '/items/w0/drill', {});
      const done = await this.call<DrillCompletion>(
        'POST',
        `/lesson-sessions/${started.id}/complete`,
        { responses: started.exercises.map(() => ({ attempts: ['Water'] })) },
      );
      this.earned(done);
      return done.xpEarned;
    }

    /** Reviews everything due, right except for the words in `wrong`; a wrong one is asked again. */
    async review(wrong: string[] = []) {
      const due = [...this.words].filter(([, w]) => w.due <= Date.now()).map(([key]) => key);
      if (due.length === 0) return;
      const session = await this.call<ReviewSession>('POST', '/reviews/sessions', {});
      const asked = session.exercises.map((e) => String(e.payload.prompt).split('-')[0]!);
      expect([...asked].sort()).toEqual([...due].sort());
      const send = (index: number, right: boolean) =>
        this.call<ReviewAnswerResult>('POST', `/review-sessions/${session.id}/answers`, {
          index,
          response: { attempts: right ? ['Water'] : ['Fire', 'Earth'] },
        });
      const retries: number[] = [];
      for (const [index, key] of asked.entries()) {
        // Long enough for any booster to end, so each review is worth its plain 1 XP.
        await wait(20 * MINUTE);
        const right = !wrong.includes(key);
        const result = await send(index, right);
        this.earned(result);
        const word = this.words.get(key)!;
        word.stage = right ? word.stage + 1 : Math.max(1, word.stage - 1);
        word.due = Date.now() + INTERVAL_HOURS[word.stage - 1]! * HOUR;
        expect(result).toMatchObject({ correct: right, stage: word.stage, xpEarned: +right });
        if (result.retryIndex !== null) retries.push(result.retryIndex);
      }
      for (const index of retries) this.earned(await send(index, true));
    }

    /** What the server holds for this learner's words. */
    async progress() {
      const rows = await sql<{ key: string; stage: number; due_at: Date }>(
        `SELECT i.key, p.stage, p.due_at
           FROM item_progress p JOIN items i ON i.id = p.item_id WHERE p.user_id = $1`,
        [this.userId],
      );
      return new Map(rows.map((r) => [r.key, { stage: r.stage, due: r.due_at.getTime() }]));
    }
  }

  const context = () => ({ db: clock.pool, log: { info() {} } as never });

  it('keeps streaks, freezes, levels, achievements, reviews and the board as specified', async () => {
    await seedCourse();
    const [aiko, ben, chika, dai] = [
      await new Learner('aiko').join(), // studies every day
      await new Learner('ben').join(), // misses day 8, holding a freeze
      await new Learner('chika').join({}, 'Asia/Tokyo'), // misses days 4 and 5, holding none
      await new Learner('dai').join({ appearOnLeaderboard: false }),
    ];
    const everyone = [aiko, ben, chika, dai];
    const board = async () => (await aiko.call<Leaderboard>('GET', '/leaderboard')).entries;
    /** The learners who studied that week, most XP first; equal XP shares a rank. */
    const boardOf = (week: number, ...learners: Learner[]) =>
      learners
        .filter((l) => l.xp[week]! > 0)
        .sort((a, b) => b.xp[week]! - a.xp[week]!)
        .map((l) => ({
          rank: 1 + learners.filter((other) => other.xp[week]! > l.xp[week]!).length,
          userId: l.userId,
          xp: l.xp[week],
        }));

    for (let day = 1; day <= DAYS; day++) {
      const midnight = START + (day - 1) * DAY;
      // The hourly jobs of the night and morning (and of the evening before).
      for (let hour = day === 1 ? 0 : -6; hour < 12; hour++) {
        await at(midnight + hour * HOUR + 5 * MINUTE);
        await settleStreaksJob.handler({}, context());
        await closeWeekJob.handler({}, context());
      }

      // Noon in UTC is 21:00 on the same day in Tokyo.
      await at(midnight + 12 * HOUR);
      expect((await aiko.stats()).currentStreak).toBe(day - 1);
      await aiko.lesson();
      // A perfect lesson earns 1.5x for 10 minutes; finishing a unit, or a 7th day, 3x for 15.
      const special = day % 7 === 0;
      expect((await aiko.stats()).booster).toEqual({
        multiplier: special ? 3 : 1.5,
        // A booster that is lower than the one running adds 5 minutes to it.
        endsAt: new Date(Date.now() + (special ? 25 : 10) * MINUTE).toISOString(),
      });
      await wait(30 * MINUTE);
      expect((await aiko.stats()).booster).toBeNull();
      await aiko.review();
      expect(await aiko.stats()).toMatchObject({
        currentStreak: day,
        longestStreak: day,
        // One freeze for every 7-day run.
        freezes: Math.floor(day / 7),
        pendingFreezeSpend: null,
      });

      await at(midnight + 13 * HOUR);
      if (day === 9) {
        // Back after one missed day with a freeze: the learner is asked, and spends it.
        expect(await ben.stats()).toMatchObject({
          currentStreak: 7,
          freezes: 1,
          pendingFreezeSpend: { days: 1 },
        });
        await ben.call('POST', '/me/streak/freezes', { spend: true });
        expect(await ben.stats()).toMatchObject({
          currentStreak: 7,
          freezes: 0,
          pendingFreezeSpend: null,
        });
      }
      if (day !== 8) {
        await ben.lesson();
        if (day === 2) {
          // Within the perfect lesson's booster: 5 XP times 1.5, rounded.
          await wait(MINUTE);
          expect(await ben.drill()).toBe(8);
        }
        await wait(30 * MINUTE);
        await ben.review();
        expect((await ben.stats()).currentStreak).toBe(day < 8 ? day : day - 1);
      }

      await at(midnight + 12 * HOUR);
      if (day === 6) {
        // Two days missed and no freeze: the job has reset the streak without asking.
        expect(await chika.stats()).toMatchObject({
          currentStreak: 0,
          longestStreak: 3,
          pendingFreezeSpend: null,
        });
      }
      if (day !== 4 && day !== 5) {
        await chika.lesson();
        await wait(30 * MINUTE);
        // On day 7 the first word is forgotten: it drops a stage and comes back sooner.
        await chika.review(day === 7 ? ['w0'] : []);
        expect((await chika.stats()).currentStreak).toBe(day < 4 ? day : day - 5);
      }
      if (day === 3) await dai.lesson();

      await at(midnight + 17 * HOUR);
      const week = Math.floor((day - 1) / 7);
      // Not the learner who opted out.
      expect(await board()).toMatchObject(boardOf(week, aiko, ben, chika));
      expect((await board()).some((entry) => entry.userId === dai.userId)).toBe(false);
      for (const learner of everyone) expect(await learner.progress()).toEqual(learner.words);
    }

    // Monday of the third week: the second one is closed too.
    await at(START + DAYS * DAY + HOUR);
    await settleStreaksJob.handler({}, context());
    await closeWeekJob.handler({}, context());
    expect(await board()).toEqual([]);

    // Ben's drill decides week 1; in week 2 Ben missed a day and Chika missed none.
    const badge = (learner: Learner, week: number, rank: number) => ({
      weekStart: WEEKS[week],
      rank,
      xp: learner.xp[week],
    });
    const newestFirst = (badges: WeeklyBadges['badges']) =>
      [...badges].sort((a, b) => b.weekStart.localeCompare(a.weekStart));
    expect(newestFirst(await aiko.badges())).toEqual([badge(aiko, 1, 1), badge(aiko, 0, 2)]);
    expect(newestFirst(await ben.badges())).toEqual([badge(ben, 1, 3), badge(ben, 0, 1)]);
    expect(newestFirst(await chika.badges())).toEqual([badge(chika, 1, 2), badge(chika, 0, 3)]);
    expect(await dai.badges()).toEqual([]);

    // Final streaks and freezes.
    expect(await aiko.stats()).toMatchObject({ currentStreak: 14, longestStreak: 14, freezes: 2 });
    expect(await ben.stats()).toMatchObject({ currentStreak: 13, longestStreak: 13, freezes: 0 });
    expect(await chika.stats()).toMatchObject({ currentStreak: 9, longestStreak: 9, freezes: 1 });
    expect(await dai.stats()).toMatchObject({ currentStreak: 0, longestStreak: 1, freezes: 0 });

    // XP and level: level 2 takes 100 XP, level 3 takes 300.
    for (const learner of everyone) {
      const total = learner.xp[0]! + learner.xp[1]!;
      const [enrollment] = await sql(`SELECT total_xp, level FROM enrollments WHERE user_id = $1`, [
        learner.userId,
      ]);
      const level = total >= 300 ? 3 : total >= 100 ? 2 : 1;
      expect(enrollment).toEqual({ total_xp: total, level });
    }
    expect(aiko.xp[0]! + aiko.xp[1]!).toBeGreaterThan(200);
    expect(dai.xp).toEqual([LESSON_XP, 0]);

    // Achievements, each celebrated once, on the day it was earned.
    expect(aiko.unlocked).toEqual({
      1: ['first_perfect_lesson'],
      7: ['streak_7'],
      14: expect.arrayContaining(['sections_1', 'levels_1']),
    });
    expect(ben.unlocked).toEqual({ 1: ['first_perfect_lesson'], 7: ['streak_7'] });
    expect(chika.unlocked).toEqual({ 1: ['first_perfect_lesson'], 12: ['streak_7'] });
    expect(dai.unlocked).toEqual({ 3: ['first_perfect_lesson'] });
    const list = await aiko.call<AchievementList>('GET', '/me/achievements');
    expect(JSON.stringify(list)).toContain('streak_7');
  });
});
