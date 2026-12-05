import type { AddressInfo } from 'node:net';
import type { SessionExercise } from '@manabi/core';
import { query } from '../../db/db';
import { testApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { answerFor, percentile, report, run } from './load';
import type { Sample } from './load';
import { seedCapacity } from './service';

// #84: the capacity seed and the load script (NFR-01, NFR-02, NFR-06).

const SMALL = { users: 3, items: 60, learnedLessons: 4, reviewLogRows: 1_000 };
const PASSWORD = 'load test password';

describe('load script helpers', () => {
  it('takes nearest-rank percentiles', () => {
    const values = Array.from({ length: 20 }, (_, i) => 20 - i); // 20..1
    expect(percentile(values, 95)).toBe(19);
    expect(percentile(values, 50)).toBe(10);
    expect(percentile(values, 100)).toBe(20);
    expect(percentile([], 95)).toBe(0);
  });

  it('answers each exercise type the seeded course produces, and refuses others', () => {
    const ex = (type: string, payload: object) => ({ type, payload }) as SessionExercise;
    expect(answerFor(ex('choice', { correct: 2 }))).toBe(2);
    expect(answerFor(ex('listen_choose', { correct: 1 }))).toBe(1);
    expect(answerFor(ex('typed_answer', { accept: [{ text: 'みず' }, { text: 'x' }] }))).toBe(
      'みず',
    );
    expect(answerFor(ex('dictation', { accept: [{ text: 'あお' }] }))).toBe('あお');
    expect(answerFor(ex('match_pairs', {}))).toEqual([0, 1, 2, 3, 4]);
    expect(() => answerFor(ex('reorder', {}))).toThrow(/reorder/);
  });

  it('passes only when p95 is under 300 ms, every start under 1 s and nothing failed', () => {
    const fast: Sample[] = [
      ...Array.from({ length: 19 }, () => ({ label: 'GET /x', ms: 10, ok: true })),
      { label: 'POST /reviews/sessions', ms: 900, ok: true },
      { label: 'POST /lessons/:id/sessions', ms: 50, ok: true },
    ];
    expect(report(fast).passed).toBe(true);
    expect(report(fast).text).toContain('| GET /x | 19 | 0 | 10 | 10 | 10 |');
    // No review start at all (nothing due, or the cap used up) is a miss, not a pass.
    expect(report(fast.filter((s) => s.label !== 'POST /reviews/sessions')).passed).toBe(false);
    expect(report([...fast, { label: 'POST /reviews/sessions', ms: 1000, ok: true }]).passed).toBe(
      false,
    );
    expect(report([...fast, { label: 'GET /x', ms: 10, ok: false }]).passed).toBe(false);
    const slow = fast.map((s) => ({ ...s, ms: s.label === 'GET /x' ? 300 : s.ms }));
    expect(report(slow).passed).toBe(false);
    expect(report([]).passed).toBe(false);
  });
});

describeWithDb('capacity seed and load script', () => {
  const pool = useTestDatabase();

  async function count(table: string): Promise<number> {
    // Table names are constants of this test, never input.
    const [row] = await query<{ n: number }>(pool(), `SELECT count(*)::int AS n FROM ${table}`);
    return row!.n;
  }

  it('seeds the requested sizes, then refuses a database that has accounts', async () => {
    await seedCapacity(pool(), PASSWORD, SMALL);
    expect(await count('users')).toBe(3);
    expect(await count('items')).toBe(60);
    expect(await count('lessons')).toBe(12);
    expect(await count('lesson_items')).toBe(60);
    expect(await count('lesson_progress')).toBe(3 * 4);
    // 4 lessons of 5 words, 2 facets each, per learner.
    expect(await count('item_progress')).toBe(3 * 4 * 5 * 2);
    expect(await count('review_log')).toBe(1_000);
    const [today] = await query<{ n: number }>(
      pool(),
      `SELECT count(*)::int AS n FROM review_log WHERE answered_at >= date_trunc('day', now(), 'UTC')`,
    );
    expect(today!.n).toBe(0);
    const [due] = await query<{ n: number }>(
      pool(),
      'SELECT count(*)::int AS n FROM item_progress WHERE due_at <= now()',
    );
    expect(due!.n).toBeGreaterThan(0);

    await expect(seedCapacity(pool(), PASSWORD, SMALL)).rejects.toThrow(/empty database/);
    expect(await count('items')).toBe(60);
  });

  it('refuses sizes that leave no lesson to take', async () => {
    await expect(seedCapacity(pool(), PASSWORD, { ...SMALL, learnedLessons: 12 })).rejects.toThrow(
      /lesson left/,
    );
    expect(await count('users')).toBe(0);
  });

  it('runs every learner flow against the seeded data without a failed request', async () => {
    await seedCapacity(pool(), PASSWORD, SMALL);
    const { app, close } = await testApp({ pool: pool() });
    try {
      await app.listen({ port: 0, host: '127.0.0.1' });
      const { port } = app.server.address() as AddressInfo;
      const { samples, failures } = await run({
        baseUrl: `http://127.0.0.1:${port}`,
        password: PASSWORD,
        learners: 2,
        durationMs: 0,
        thinkMs: 0,
      });
      expect(failures).toEqual([]);
      const labels = new Set(samples.map((s) => s.label));
      for (const label of [
        'POST /auth/login',
        'GET /courses',
        'GET /reviews/summary',
        'GET /items/:key',
        'GET /courses/:id/path',
        'POST /lessons/:id/sessions',
        'POST /lesson-sessions/:id/complete',
        'POST /reviews/sessions',
        'POST /review-sessions/:id/answers',
        'GET /items',
      ]) {
        expect(labels).toContain(label);
      }
      expect(await count('lesson_progress')).toBe(3 * 4 + 2);
    } finally {
      await close();
    }
  }, 60_000);
});
