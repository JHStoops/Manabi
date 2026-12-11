import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { writeAtomic } from './writeAtomic';

describe('writeAtomic', () => {
  const dir = mkdtempSync(join(tmpdir(), 'manabi-atomic-'));
  const file = join(dir, 'data.xml');

  it('replaces the file on success', async () => {
    await writeAtomic(file, (out) => pipeline(Readable.from(['new']), out));
    expect(readFileSync(file, 'utf8')).toBe('new');
  });

  it('keeps the previous file when the stream fails midway', async () => {
    writeFileSync(file, 'good');
    async function* broken() {
      yield 'trunc';
      throw new Error('network dropped');
    }
    await expect(
      writeAtomic(file, (out) => pipeline(Readable.from(broken()), out)),
    ).rejects.toThrow('network dropped');
    expect(readFileSync(file, 'utf8')).toBe('good');
    expect(readdirSync(dir)).toEqual(['data.xml']);
  });
});
