import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type {
  CourseList,
  CoursePath,
  ReviewSession,
  ReviewSummary,
  SessionExercise,
} from '@manabi/core';

/**
 * Load script (#84, SRS section 7): simulated learners against a running server seeded with
 * `manabi perf seed`. Each signs in, then loops through the path, a lesson (start, complete), a
 * review session (start, every answer) and the library (search, one item) until time is up,
 * pausing THINK_MS between requests. Prints a Markdown report and exits 1 when a target is missed:
 * NFR-01 (95% of requests under 300 ms) and NFR-02 (every lesson or review start under 1 s).
 *
 * Run: PASSWORD=... npm run perf:load --workspace @manabi/api
 * Env: BASE_URL (http://localhost:3000), LEARNERS (10), DURATION_S (300), THINK_MS (1000).
 *
 * shortcut: times are taken at the client, so they include the hop to the server; run it on the
 * server's host, where that hop is well under a millisecond. Read the server log's responseTime if a
 * remote run ever needs the server's own figure.
 */

export const REQUEST_P95_MS = 300;
export const SESSION_START_MS = 1000;
const SESSION_STARTS = ['POST /lessons/:id/sessions', 'POST /reviews/sessions'];

/** Nearest-rank percentile of `values` (0 for none). */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)]!;
}

/** The right first answer to an exercise the seeded course produces; throws for other types. */
export function answerFor(exercise: SessionExercise): unknown {
  const payload = exercise.payload as { correct?: number; accept?: { text: string }[] };
  switch (exercise.type) {
    case 'choice':
    case 'listen_choose':
      return payload.correct;
    case 'typed_answer':
    case 'dictation':
      return payload.accept![0]!.text;
    case 'match_pairs':
      return [0, 1, 2, 3, 4];
    default:
      throw new Error(`The load script has no answer for exercise type ${exercise.type}`);
  }
}

export interface Sample {
  label: string;
  ms: number;
  ok: boolean;
}

/** The Markdown report, and whether both targets were met. */
export function report(samples: readonly Sample[]): { text: string; passed: boolean } {
  const labels = [...new Set(samples.map((s) => s.label))].sort();
  const row = (label: string, of: readonly Sample[]) => {
    const ms = of.map((s) => s.ms);
    const errors = of.filter((s) => !s.ok).length;
    const p = (n: number) => percentile(ms, n).toFixed(0);
    return `| ${label} | ${of.length} | ${errors} | ${p(50)} | ${p(95)} | ${p(100)} |`;
  };
  const p95 = percentile(
    samples.map((s) => s.ms),
    95,
  );
  const starts = samples.filter((s) => SESSION_STARTS.includes(s.label));
  const slowestStart = percentile(
    starts.map((s) => s.ms),
    100,
  );
  const errors = samples.filter((s) => !s.ok).length;
  const requestsOk = samples.length > 0 && p95 < REQUEST_P95_MS;
  // Both kinds must have run: a seed that left no review due would otherwise pass on lessons alone.
  const startsOk =
    SESSION_STARTS.every((label) => starts.some((s) => s.label === label)) &&
    slowestStart < SESSION_START_MS;
  const text = [
    '| Request | Count | Errors | p50 ms | p95 ms | max ms |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
    ...labels.map((label) =>
      row(
        label,
        samples.filter((s) => s.label === label),
      ),
    ),
    row('**All requests**', samples),
    '',
    `- NFR-01, 95% of requests under ${REQUEST_P95_MS} ms: p95 ${p95.toFixed(0)} ms, ` +
      (requestsOk ? '**pass**' : '**MISS**'),
    `- NFR-02, session starts under ${SESSION_START_MS} ms: slowest of ${starts.length} ` +
      `${slowestStart.toFixed(0)} ms, ${startsOk ? '**pass**' : '**MISS**'}`,
    `- Failed requests: ${errors}`,
  ].join('\n');
  return { text, passed: requestsOk && startsOk && errors === 0 };
}

export interface LoadOptions {
  baseUrl: string;
  password: string;
  learners: number;
  durationMs: number;
  thinkMs: number;
}

/** One learner's loop; every request it makes lands in `samples`. */
async function learner(n: number, options: LoadOptions, samples: Sample[]): Promise<void> {
  const api = `${options.baseUrl}/api/v1`;
  let token = '';
  async function call<T>(label: string, method: string, path: string, body?: unknown) {
    await sleep(options.thinkMs);
    const start = performance.now();
    const res = await fetch(api + path, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(label.endsWith('/complete') ? { 'idempotency-key': randomUUID() } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    samples.push({ label, ms: performance.now() - start, ok: res.ok });
    if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`);
    return JSON.parse(text) as T;
  }

  const username = `learner${String(n).padStart(2, '0')}`;
  token = (
    await call<{ token: string }>('POST /auth/login', 'POST', '/auth/login', {
      identifier: username,
      password: options.password,
      clientKind: 'mobile',
    })
  ).token;
  const { courses } = await call<CourseList>('GET /courses', 'GET', '/courses');
  const active = courses.find((c) => c.enrolled)!.id;
  const deadline = Date.now() + options.durationMs;
  let round = 0;
  do {
    round += 1;
    const path = await call<CoursePath>('GET /courses/:id/path', 'GET', `/courses/${active}/path`);
    const next = path.sections
      .flatMap((s) => s.units.flatMap((u) => u.lessons))
      .find((l) => l.state === 'available');
    if (next) {
      const session = await call<{ id: number; exercises: SessionExercise[] }>(
        'POST /lessons/:id/sessions',
        'POST',
        `/lessons/${next.id}/sessions`,
        {},
      );
      await call(
        'POST /lesson-sessions/:id/complete',
        'POST',
        `/lesson-sessions/${session.id}/complete`,
        {
          responses: session.exercises.map((e) => ({ attempts: [answerFor(e)] })),
        },
      );
    }
    const summary = await call<ReviewSummary>('GET /reviews/summary', 'GET', '/reviews/summary');
    if (summary.dueNow > 0 && summary.reviewsLeftToday > 0) {
      const reviews = await call<ReviewSession>(
        'POST /reviews/sessions',
        'POST',
        '/reviews/sessions',
        {},
      );
      for (const [index, exercise] of reviews.exercises.entries()) {
        if (exercise.correct !== null) continue; // answered before a resume
        await call(
          'POST /review-sessions/:id/answers',
          'POST',
          `/review-sessions/${reviews.id}/answers`,
          {
            index,
            response: { attempts: [answerFor(exercise)] },
          },
        );
      }
    }
    const page = await call<{ items: { key: string }[] }>(
      'GET /items',
      'GET',
      `/items?courseId=${active}&q=${encodeURIComponent(`meaning ${n + round}`)}`,
    );
    const key = page.items[0]?.key;
    if (key) await call('GET /items/:key', 'GET', `/items/${encodeURIComponent(key)}`);
  } while (Date.now() < deadline);
}

/** Runs the learners at once (each at least one round); returns every sample and each failure. */
export async function run(
  options: LoadOptions,
): Promise<{ samples: Sample[]; failures: string[] }> {
  const samples: Sample[] = [];
  const results = await Promise.allSettled(
    Array.from({ length: options.learners }, (_, i) => learner(i + 1, options, samples)),
  );
  const failures = results.flatMap((r) => (r.status === 'rejected' ? [String(r.reason)] : []));
  return { samples, failures };
}

async function main(): Promise<void> {
  const env = process.env;
  if (!env.PASSWORD) throw new Error('Set PASSWORD to the password given to `manabi perf seed`');
  const options: LoadOptions = {
    baseUrl: env.BASE_URL ?? 'http://localhost:3000',
    password: env.PASSWORD,
    learners: Number(env.LEARNERS ?? 10),
    durationMs: Number(env.DURATION_S ?? 300) * 1000,
    thinkMs: Number(env.THINK_MS ?? 1000),
  };
  const { samples, failures } = await run(options);
  for (const failure of failures) console.error(failure);
  const { text, passed } = report(samples);
  console.log(
    `${options.learners} learners, ${options.durationMs / 1000} s, ${options.thinkMs} ms think time\n\n${text}`,
  );
  if (!passed || failures.length > 0) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
}
