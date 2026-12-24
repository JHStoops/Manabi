import { join } from 'node:path';
import type { ContentPack } from '@manabi/core';
import { readPack } from '../modules/content/packFiles';

const ROOT = join(__dirname, '../../../..');
const read = new Map<string, Promise<ContentPack>>();

/**
 * The course at `path` from the repo root, such as content/ja-en: scripts/affected.ts finds the
 * tests that read a course by that path in their text. Reading one takes seconds, so a test file
 * reads each only once: do not change what this returns.
 */
export function course(path: string): Promise<ContentPack> {
  const pack = read.get(path) ?? readPack(join(ROOT, path));
  read.set(path, pack);
  return pack;
}
