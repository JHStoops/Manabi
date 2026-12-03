import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { query } from './db';
import { defaultMigrationsDir, runMigrations } from './migrate';
import { describeWithDb, testDatabaseUrl, useTestDatabase } from '../test/db';

const migrationsDir = defaultMigrationsDir();
const sqlFiles = readdirSync(migrationsDir).filter((f) => f.endsWith('.sql'));

describe('migration files (NFR-52)', () => {
  it('are numbered NNNN_name.sql with unique, gap-free numbers', () => {
    expect(sqlFiles.length).toBeGreaterThan(0);
    sqlFiles.forEach((file, index) => {
      expect(file).toMatch(/^\d{4}_[a-z0-9_]+\.sql$/);
      expect(Number(file.slice(0, 4))).toBe(index + 1);
    });
  });

  it('are forward-only: no file has a down migration', () => {
    for (const file of sqlFiles) {
      const sql = readFileSync(join(migrationsDir, file), 'utf8');
      expect(sql).toMatch(/^-- Up Migration/m);
      expect(sql).not.toMatch(/^\s*--[\s-]*down\s+migration/im);
    }
  });
});

describe('runMigrations', () => {
  it('refuses to run without a database URL', async () => {
    await expect(runMigrations({ databaseUrl: '' })).rejects.toThrow('DATABASE_URL is not set');
  });
});

describeWithDb('runMigrations against PostgreSQL', () => {
  // A fresh, empty schema in this worker's database stands in for an empty database
  // (cheaper than CREATE DATABASE, which forces a checkpoint).
  const schema = `fresh_${process.pid}_${Date.now()}`;
  const getPool = useTestDatabase();

  afterEach(async () => {
    await getPool().query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  });

  it('applies every migration to an empty schema, then is a no-op', async () => {
    const url = testDatabaseUrl();
    const messages: string[] = [];
    const first = await runMigrations({ databaseUrl: url, schema, log: (m) => messages.push(m) });
    expect(first).toEqual(sqlFiles.map((f) => f.replace(/\.sql$/, '')));
    expect(messages.some((m) => m.includes("Can't determine timestamp"))).toBe(false);

    const second = await runMigrations({ databaseUrl: url, schema });
    expect(second).toEqual([]);

    const tables = await query<{ table_name: string }>(
      getPool(),
      `SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY 1`,
      [schema],
    );
    expect(tables.map((t) => t.table_name)).toEqual(
      expect.arrayContaining(['courses', 'items', 'sentences', 'stroke_data', 'pgmigrations']),
    );
    const applied = await query<{ name: string }>(
      getPool(),
      `SELECT name FROM "${schema}".pgmigrations ORDER BY id`,
    );
    expect(applied.map((r) => r.name)).toEqual(first);
  });

  it('0019 keeps existing unlocks: content ones move to Japanese (#272, FR-165)', async () => {
    const url = testDatabaseUrl();
    const before = mkdtempSync(join(tmpdir(), 'manabi-0018-'));
    try {
      for (const f of sqlFiles.filter((f) => f < '0019')) {
        copyFileSync(join(migrationsDir, f), join(before, f));
      }
      await runMigrations({ databaseUrl: url, schema, dir: before });
    } finally {
      rmSync(before, { recursive: true });
    }
    const db = getPool();
    const [user] = await query<{ id: number }>(
      db,
      `INSERT INTO "${schema}".users (username, password_hash, display_name, time_zone)
       VALUES ('aiko', '$argon2id$x', 'Aiko', 'Asia/Tokyo') RETURNING id`,
    );
    const earn = (key: string, at: string, seen: string | null = null) =>
      query(
        db,
        `INSERT INTO "${schema}".user_achievements (user_id, achievement_key, earned_at, seen_at)
         VALUES ($1, $2, $3, $4)`,
        [user!.id, key, at, seen],
      );
    await earn('streak_7', '2026-01-01T00:00:00Z', '2026-01-01T00:01:00Z');
    await earn('kanji_10', '2026-01-02T00:00:00Z');
    await earn('words_100', '2026-01-03T00:00:00Z');
    await earn('drawn_100', '2026-01-03T00:00:00Z');
    await earn('section_n5', '2026-01-05T00:00:00Z');
    await earn('section_kana', '2026-01-04T00:00:00Z', '2026-01-04T00:01:00Z');

    await runMigrations({ databaseUrl: url, schema });

    const rows = await query(
      db,
      `SELECT achievement_key AS key, language, earned_at::text AS earned, seen_at IS NOT NULL AS seen
         FROM "${schema}".user_achievements ORDER BY earned_at, achievement_key`,
    );
    expect(rows).toEqual([
      { key: 'streak_7', language: null, earned: '2026-01-01 00:00:00+00', seen: true },
      { key: 'characters_10', language: 'ja', earned: '2026-01-02 00:00:00+00', seen: false },
      { key: 'drawn_100', language: 'ja', earned: '2026-01-03 00:00:00+00', seen: false },
      { key: 'words_100', language: 'ja', earned: '2026-01-03 00:00:00+00', seen: false },
      { key: 'sections_1', language: 'ja', earned: '2026-01-04 00:00:00+00', seen: true },
      { key: 'sections_2', language: 'ja', earned: '2026-01-05 00:00:00+00', seen: false },
    ]);
  });

  describe('while another process holds the migration lock', () => {
    // node-pg-migrate's advisory lock id.
    const LOCK_ID = '7241865325823964';

    async function holdLock(): Promise<() => Promise<void>> {
      const client = await getPool().connect();
      await client.query('SELECT pg_advisory_lock($1::bigint)', [LOCK_ID]);
      return async () => {
        await client.query('SELECT pg_advisory_unlock($1::bigint)', [LOCK_ID]);
        client.release();
      };
    }

    it('retries with backoff and succeeds once the lock is free', async () => {
      const release = await holdLock();
      const messages: string[] = [];
      const run = runMigrations({
        databaseUrl: testDatabaseUrl(),
        schema,
        log: (m) => messages.push(m),
      });
      await new Promise((resolve) => setTimeout(resolve, 400));
      await release();
      await expect(run).resolves.toEqual(sqlFiles.map((f) => f.replace(/\.sql$/, '')));
      expect(
        messages.some((m) => m.startsWith('Another migration is already running; retrying')),
      ).toBe(true);
      expect(messages).not.toContain('Failed to release migration lock');
    });

    it('gives up after the lock timeout', async () => {
      const release = await holdLock();
      try {
        await expect(
          runMigrations({ databaseUrl: testDatabaseUrl(), schema, lockTimeoutMs: 300 }),
        ).rejects.toThrow('gave up waiting for the migration lock');
      } finally {
        await release();
      }
    });
  });
});
