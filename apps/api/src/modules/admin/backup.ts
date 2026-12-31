import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';

// FR-202: database dumps in the dumps folder, the same files deploy/backup/dump.sh writes
// nightly (and prunes after 14 days), so the last backup time covers both.

const DUMP_FILE = /^manabi-\d{8}-\d{6}\.sql\.gz$/;

/** `manabi-YYYYMMDD-HHMMSS.sql.gz` in local time, like dump.sh. */
export function dumpFileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}`;
  const time = `${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
  return `manabi-${date}-${time}.sql.gz`;
}

/**
 * Runs pg_dump into a gzipped file in `dir` and returns its path. The connection goes in PG*
 * variables, not arguments, so the password never shows in a process list or an error.
 * shortcut: URL query options (sslmode and the like) are ignored; the app's database is on the
 * internal network. Pass them as PG* variables if a remote database ever needs them.
 */
export async function writeDump(databaseUrl: string, dir: string): Promise<string> {
  const url = new URL(databaseUrl);
  await mkdir(dir, { recursive: true });
  const file = join(dir, dumpFileName(new Date()));
  const tmp = `${file}.tmp`;
  const child = spawn('pg_dump', ['--no-owner'], {
    env: {
      ...process.env,
      PGHOST: decodeURIComponent(url.hostname).replace(/^\[|\]$/g, ''),
      PGPORT: url.port || '5432',
      PGUSER: decodeURIComponent(url.username),
      PGPASSWORD: decodeURIComponent(url.password),
      PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString('utf8')));
  const exited = new Promise<number | null>((resolve, reject) => {
    child.on('error', reject);
    child.on('close', resolve);
  });
  // Handled at once, so a failed spawn (no pg_dump) cannot crash the worker before it is awaited.
  exited.catch(() => undefined);
  try {
    await pipeline(child.stdout, createGzip(), createWriteStream(tmp));
    const code = await exited;
    if (code !== 0) throw new Error(`pg_dump exited with ${String(code)}: ${stderr.trim()}`);
    await rename(tmp, file);
    return file;
  } catch (err) {
    child.kill();
    await rm(tmp, { force: true });
    throw err;
  }
}

/** FR-202: when the newest dump in `dir` was written, or null when there is none. */
export async function lastDumpAt(dir: string): Promise<Date | null> {
  let latest: Date | null = null;
  for (const name of await orEmpty(readdir(dir))) {
    if (!DUMP_FILE.test(name)) continue;
    const mtime = (await statOrNull(join(dir, name)))?.mtime;
    if (mtime && (!latest || mtime > latest)) latest = mtime;
  }
  return latest;
}

/**
 * FR-202: count and total size of the files under `dir`; zero when it does not exist.
 * shortcut: stats every file on each System page load; cache it if the media folder ever holds
 * enough clips to make the page slow.
 */
export async function folderStats(dir: string): Promise<{ files: number; bytes: number }> {
  let files = 0;
  let bytes = 0;
  for (const entry of await orEmpty(readdir(dir, { recursive: true, withFileTypes: true }))) {
    const stats = entry.isFile() ? await statOrNull(join(entry.parentPath, entry.name)) : null;
    if (stats) {
      files += 1;
      bytes += stats.size;
    }
  }
  return { files, bytes };
}

/** #387: a file removed after the listing (a clip or dump renamed or pruned) is skipped. */
function statOrNull(path: string) {
  return stat(path).catch((err: NodeJS.ErrnoException) => {
    if (err.code === 'ENOENT') return null;
    throw err;
  });
}

/** A missing folder reads as empty. */
function orEmpty<T>(listing: Promise<T[]>): Promise<T[]> {
  return listing.catch((err: NodeJS.ErrnoException) => {
    if (err.code === 'ENOENT') return [];
    throw err;
  });
}
