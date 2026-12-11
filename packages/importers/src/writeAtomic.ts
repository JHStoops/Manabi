import { createWriteStream } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import type { Writable } from 'node:stream';

/** Streams into `<file>.part` and renames over `file` only on success, so a failed download keeps the old file. */
export async function writeAtomic(
  file: string,
  write: (out: Writable) => Promise<void>,
): Promise<void> {
  const part = `${file}.part`;
  try {
    await write(createWriteStream(part));
    await rename(part, file);
  } catch (err) {
    await rm(part, { force: true });
    throw err;
  }
}
