import type { Pool } from 'pg';
import { createPool } from '../db/pool';
import {
  BASE_ENV,
  createDatabase,
  templateName,
  withAdminClient,
  withDatabase,
} from './testDatabase';

export interface ClockDatabase {
  pool: Pool;
  /** Sets the time the database believes it is. */
  setNow(at: Date): Promise<void>;
}

/**
 * A database of its own whose clock a test sets, for tests that span days: every `now()`, in the
 * app's queries and in column defaults, is the time given to `setNow`. The app's code and SQL run
 * unchanged: a `now()` in the schema `clock` comes before PostgreSQL's own on this pool's search
 * path. Pair it with Jest's fake `Date`. Global teardown drops the database with the run's others.
 */
export async function openClockDatabase(name: string): Promise<ClockDatabase> {
  const base = process.env[BASE_ENV]!;
  const adminUrl = process.env.DATABASE_URL!;
  const database = `${base}_${name}`;
  await withAdminClient(adminUrl, (client) => createDatabase(client, database, templateName(base)));
  const url = new URL(withDatabase(adminUrl, database));
  url.searchParams.set('options', '-c search_path=clock,pg_catalog,public');
  const pool = createPool(url.toString());
  await pool.query(`
    CREATE SCHEMA clock;
    CREATE TABLE clock.time (at timestamptz NOT NULL);
    INSERT INTO clock.time VALUES (pg_catalog.now());
    CREATE FUNCTION clock.now() RETURNS timestamptz LANGUAGE sql STABLE
      AS 'SELECT at FROM clock.time';
    DO $$
    DECLARE c record;
    BEGIN
      FOR c IN SELECT table_name, column_name FROM information_schema.columns
                WHERE table_schema = 'public' AND column_default IN ('now()', 'pg_catalog.now()')
      LOOP
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I SET DEFAULT clock.now()',
                       c.table_name, c.column_name);
      END LOOP;
    END $$`);
  return {
    pool,
    setNow: async (at) => {
      await pool.query(`UPDATE clock.time SET at = $1`, [at]);
    },
  };
}
