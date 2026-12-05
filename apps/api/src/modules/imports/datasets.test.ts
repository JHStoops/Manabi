import { query } from '../../db/db';
import { testApp } from '../../test/app';
import type { TestApp } from '../../test/app';
import { describeWithDb, useTestDatabase } from '../../test/db';
import { seedUser } from '../../test/fixtures';
import { SESSION_COOKIE } from '../auth/guard';
import { hashPassword } from '../auth/passwords';

// FR-230, NFR-62 (#81): GET /datasets lists each importer's latest successful run.

describeWithDb('GET /datasets', () => {
  const pool = useTestDatabase();
  let current: TestApp | undefined;

  afterEach(async () => {
    await current?.close();
    current = undefined;
  });

  async function run(importer: string, status: string, finishedAt: string, version?: string) {
    const summary = version
      ? { datasetVersion: version, licence: `${importer} licence`, attribution: `${importer} by` }
      : { error: 'boom' };
    await query(
      pool(),
      `INSERT INTO import_runs (importer, status, started_at, finished_at, summary)
       VALUES ($1, $2, $3::timestamptz - interval '1 minute', $3, $4)`,
      [importer, status, finishedAt, summary],
    );
  }

  it('returns the latest succeeded run per dataset with its licence, and needs a session', async () => {
    await run('jmdict', 'succeeded', '2026-11-01T00:00:00Z', '2026-10-30');
    await run('jmdict', 'succeeded', '2026-11-20T00:00:00Z', '2026-11-19');
    // A later failed run does not hide the version in use.
    await run('jmdict', 'failed', '2026-11-25T00:00:00Z');
    await run('tatoeba', 'succeeded', '2026-11-10T00:00:00Z', '2026-11-09');
    await run('kanjivg', 'failed', '2026-11-10T00:00:00Z');
    // A succeeded run without the licence fields (say, run by hand) is skipped.
    await query(
      pool(),
      `INSERT INTO import_runs (importer, status, finished_at, summary)
       VALUES ('tatoeba', 'succeeded', now(), '{"added": 1}')`,
    );

    current = await testApp({ pool: pool() });
    const { app } = current;
    expect((await app.inject({ method: 'GET', url: '/api/v1/datasets' })).statusCode).toBe(401);

    await seedUser(pool(), {
      username: 'learner',
      passwordHash: await hashPassword('a long pass'),
    });
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { identifier: 'learner', password: 'a long pass' },
    });
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/datasets',
      cookies: { [SESSION_COOKIE]: login.cookies.find((c) => c.name === SESSION_COOKIE)!.value },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      datasets: [
        {
          importer: 'jmdict',
          datasetVersion: '2026-11-19',
          licence: 'jmdict licence',
          attribution: 'jmdict by',
          importedAt: '2026-11-20T00:00:00.000Z',
        },
        {
          importer: 'tatoeba',
          datasetVersion: '2026-11-09',
          licence: 'tatoeba licence',
          attribution: 'tatoeba by',
          importedAt: '2026-11-10T00:00:00.000Z',
        },
      ],
    });
  });
});
