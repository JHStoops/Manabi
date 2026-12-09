import { cp, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { ContentPackError } from '@manabi/core';
import { withStory } from '../../test/stories';
import { readPack, writePack } from './packFiles';

// SDD section 8: a pack export that fails must leave the previous export's files in place.

const FIXTURE = join(__dirname, '../../test/fixtures/ja-en');
const tmpDirs: string[] = [];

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

describe('writePack', () => {
  it('throws on a grammar file-name clash and leaves the old pack files untouched', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'manabi-pack-'));
    tmpDirs.push(dir);
    await cp(FIXTURE, dir, { recursive: true });
    const pack = await readPack(dir);
    await writePack(dir, pack);
    const before = await snapshot(dir);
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
    expect(await snapshot(dir)).toEqual(before);
  });

  it.each([
    [
      'grammar points differing only in case',
      ['ja:grammar:n5:Te', 'ja:grammar:n4:te'],
      'grammar/te.md',
    ],
  ])('throws on %s', async (_label, keys, file) => {
    const dir = await mkdtemp(join(tmpdir(), 'manabi-pack-'));
    tmpDirs.push(dir);
    await cp(FIXTURE, dir, { recursive: true });
    const pack = await readPack(dir);
    const before = await snapshot(dir);
    const grammar = pack.items.find((item) => item.key === 'ja:grammar:wo-kudasai')!;
    pack.items = keys.map((key) => ({ ...grammar, key }));
    await expect(writePack(dir, pack)).rejects.toThrow(`${file}: two grammar points share`);
    expect(await snapshot(dir)).toEqual(before);
  });

  it('throws on two stories sharing a file name, leaving the old pack files untouched', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'manabi-pack-'));
    tmpDirs.push(dir);
    await cp(FIXTURE, dir, { recursive: true });
    const one = withStory(await readPack(dir));
    await writePack(dir, one);
    const before = await snapshot(dir);
    const story = one.stories![0]!;
    const pack = {
      ...one,
      stories: [
        { ...story, key: 'ja-en:story:n5:park' },
        { ...story, key: 'ja-en:story:n4:park' },
      ],
    };
    await expect(writePack(dir, pack)).rejects.toThrow(
      'stories/park.yaml: two stories share this file name',
    );
    expect(await snapshot(dir)).toEqual(before);
  });

  it('replaces the previous export, keeping other files', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'manabi-pack-'));
    tmpDirs.push(dir);
    await cp(FIXTURE, dir, { recursive: true });
    await writeFile(join(dir, 'NOTES.md'), 'kept');
    const pack = await readPack(dir);
    pack.items = pack.items.filter((item) => item.key !== 'ja:grammar:te-kudasai');
    for (const item of pack.items)
      if (item.related) item.related = item.related.filter((k) => k !== 'ja:grammar:te-kudasai');
    await writePack(dir, pack);
    const files = await snapshot(dir);
    expect(files.has('grammar/te-kudasai.md')).toBe(false);
    expect(files.has('grammar/wo-kudasai.md')).toBe(true);
    expect(files.get('NOTES.md')).toBe('kept');
    expect(await readPack(dir)).toEqual(pack);
  });
});
