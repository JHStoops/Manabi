import { cp, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import type * as FsPromisesModule from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { ContentPackError } from '@manabi/core';
import type { ContentPack } from '@manabi/core';
import { withStory } from '../../test/stories';
import { readPack, writePack } from './packFiles';

// SDD section 8: a pack export that fails must leave the previous export's files in place.

type FsPromises = typeof FsPromisesModule;

// writeFile and rename stay real unless a test makes one call fail.
jest.mock('node:fs/promises', () => {
  const actual = jest.requireActual<FsPromises>('node:fs/promises');
  return { ...actual, writeFile: jest.fn(actual.writeFile), rename: jest.fn(actual.rename) };
});
const actualFs = jest.requireActual<FsPromises>('node:fs/promises');

const FIXTURE = join(__dirname, '../../test/fixtures/ja-en');
const tmpDirs: string[] = [];

afterEach(() => {
  jest.mocked(writeFile).mockImplementation(actualFs.writeFile);
  jest.mocked(rename).mockImplementation(actualFs.rename);
});

afterAll(async () => {
  for (const dir of tmpDirs) await rm(dir, { recursive: true, force: true });
});

/** Every file under `dir`, as pack-relative path -> content. */
async function snapshot(dir: string): Promise<Map<string, string>> {
  const files = new Map<string, string>();
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    files.set(relative(dir, path), await readFile(path, 'utf8'));
  }
  return files;
}

/** A copy of the fixture pack, exported once with `edit` applied, and its files then. */
async function exported(edit: (pack: ContentPack) => ContentPack = (p) => p) {
  const dir = await mkdtemp(join(tmpdir(), 'manabi-pack-'));
  tmpDirs.push(dir);
  await cp(FIXTURE, dir, { recursive: true });
  await writeFile(join(dir, 'NOTES.md'), 'kept');
  await writeFile(join(dir, 'grammar', 'notes.txt'), 'kept too');
  const pack = edit(await readPack(dir));
  await writePack(dir, pack);
  return { dir, pack, before: await snapshot(dir) };
}

/** Fails, else the old pack files must be exactly as they were and no staging folder is left. */
async function expectUntouched(dir: string, before: Map<string, string>) {
  expect(await snapshot(dir)).toEqual(before);
  expect((await readdir(dir)).filter((name) => name.startsWith('.manabi-export-'))).toEqual([]);
}

describe('writePack', () => {
  it('throws on a grammar file-name clash and leaves the old pack files untouched', async () => {
    const { dir, pack, before } = await exported();
    expect([...before.keys()]).toEqual(
      expect.arrayContaining([
        'items/kana.yaml',
        'units/01-hiragana.yaml',
        'grammar/te-kudasai.md',
      ]),
    );

    // Two grammar keys whose last segments both map to grammar/te.md.
    const grammar = pack.items.find((item) => item.key === 'ja:grammar:wo-kudasai')!;
    pack.units = [];
    pack.items = [
      { ...grammar, key: 'ja:grammar:n5:te' },
      { ...grammar, key: 'ja:grammar:n4:te' },
    ];
    pack.sentences = [];

    const failing = writePack(dir, pack);
    await expect(failing).rejects.toThrow(ContentPackError);
    await expect(failing).rejects.toThrow('grammar/te.md: two grammar points share this file name');
    await expectUntouched(dir, before);
  });

  it.each([
    ['differing only in case', ['ja:grammar:n5:Te', 'ja:grammar:n4:te'], 'grammar/te.md'],
    // が composed (U+304C) and decomposed (か U+304B + combining dakuten U+3099).
    ['with composed and decomposed が', ['ja:grammar:n5:が', 'ja:grammar:n4:が'], 'grammar/が.md'],
  ])('throws on grammar points %s', async (_label, keys, file) => {
    const { dir, pack, before } = await exported();
    const grammar = pack.items.find((item) => item.key === 'ja:grammar:wo-kudasai')!;
    pack.items = keys.map((key) => ({ ...grammar, key }));
    await expect(writePack(dir, pack)).rejects.toThrow(
      `${file.normalize('NFC')}: two grammar points share`,
    );
    await expectUntouched(dir, before);
  });

  it.each([
    ['sharing a last key segment', ['ja-en:story:n5:park', 'ja-en:story:n4:park'], 'park'],
    ['differing only in case', ['ja-en:story:n5:Park', 'ja-en:story:n4:park'], 'park'],
    ['with composed and decomposed が', ['ja-en:story:n5:が', 'ja-en:story:n4:が'], 'が'],
  ])('throws on two stories %s', async (_label, keys, name) => {
    const { dir, pack, before } = await exported(withStory);
    const story = pack.stories![0]!;
    const clashing = { ...pack, stories: keys.map((key) => ({ ...story, key })) };
    await expect(writePack(dir, clashing)).rejects.toThrow(
      `stories/${name}.yaml: two stories share this file name`,
    );
    await expectUntouched(dir, before);
  });

  it('leaves the old pack files untouched when writing a new file fails', async () => {
    const { dir, pack, before } = await exported();
    let calls = 0;
    jest.mocked(writeFile).mockImplementation((...args) => {
      if (++calls === 3) return Promise.reject(new Error('disk full'));
      return actualFs.writeFile(...args);
    });
    pack.units = pack.units.slice(0, 1);
    await expect(writePack(dir, pack)).rejects.toThrow('disk full');
    await expectUntouched(dir, before);
  });

  it('puts the old pack files back when moving the new ones into place fails', async () => {
    const { dir, pack, before } = await exported();
    const renames: string[] = [];
    let failed = false;
    jest.mocked(rename).mockImplementation((from, to) => {
      renames.push(String(to));
      // Fail once, when the old files are moved aside and two new ones are already in place.
      if (!failed && renames.filter((t) => !t.includes('.manabi-export-')).length === 3) {
        failed = true;
        return Promise.reject(new Error('rename failed'));
      }
      return actualFs.rename(from, to);
    });
    pack.units = pack.units.slice(0, 1);
    await expect(writePack(dir, pack)).rejects.toThrow('rename failed');
    expect(renames.some((to) => to.includes('.manabi-export-'))).toBe(true);
    await expectUntouched(dir, before);
  });

  it('replaces the previous export, keeping other files', async () => {
    const { dir, pack } = await exported();
    pack.items = pack.items.filter((item) => item.key !== 'ja:grammar:te-kudasai');
    for (const item of pack.items)
      if (item.related) item.related = item.related.filter((k) => k !== 'ja:grammar:te-kudasai');
    await writePack(dir, pack);
    const files = await snapshot(dir);
    expect(files.has('grammar/te-kudasai.md')).toBe(false);
    expect(files.has('grammar/wo-kudasai.md')).toBe(true);
    expect(files.get('NOTES.md')).toBe('kept');
    expect(files.get('grammar/notes.txt')).toBe('kept too');
    expect((await readdir(dir)).filter((name) => name.startsWith('.manabi-export-'))).toEqual([]);
    expect(await readPack(dir)).toEqual(pack);
  });
});
