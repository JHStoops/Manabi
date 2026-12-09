import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { isCollection, LineCounter, parseDocument, stringify } from 'yaml';
import type { z } from 'zod';
import {
  ContentPackError,
  packBlockedWordsFileSchema,
  packCourseSchema,
  packGrammarFrontMatterSchema,
  packItemsFileSchema,
  packSentencesFileSchema,
  packStorySchema,
  packSupplementaryWordsFileSchema,
  packUnitSchema,
} from '@manabi/core';
import type { ContentPack, PackStory } from '@manabi/core';

// Reads and writes content pack directories (SDD section 4). Schema errors name the file and the
// path inside it. Packs carry no recordings (#274, FR-227); those are uploads on the server.

/** `file:line` of each object readPack returned, and of each of its fields (FR-228 lint). */
const origins = new WeakMap<object, Map<string | number | undefined, string>>();

/**
 * Where `value` (or its `field`) was read from, as `file:line`; a field with no line of its own
 * (a grammar point's `data`, spread over its front matter) gets its object's. Undefined if
 * readPack did not read `value`.
 */
export function originOf(value: object, field?: string | number): string | undefined {
  return origins.get(value)?.get(field) ?? origins.get(value)?.get(undefined);
}

/** Records the origin of `value` and everything in it, walking its YAML node alongside. */
function record(value: unknown, node: unknown, at: (node: { range?: unknown }) => string): void {
  if (typeof value !== 'object' || value === null || !isCollection(node)) return;
  const fields = new Map<string | number | undefined, string>([[undefined, at(node)]]);
  for (const [name, child] of Object.entries(value)) {
    const field = Array.isArray(value) ? Number(name) : name;
    const childNode: unknown = node.get(field, true);
    // A field Zod filled in with its default has no node: point at its object.
    fields.set(field, at(hasRange(childNode) ? childNode : node));
    record(child, childNode, at);
  }
  origins.set(value, fields);
}

function hasRange(node: unknown): node is { range: [number, number, number] } {
  return typeof node === 'object' && node !== null && 'range' in node && Array.isArray(node.range);
}

const GRAMMAR_TYPE = 'grammar';

/** Names in a pack folder; none when the folder does not exist. */
async function listNames(dir: string): Promise<string[]> {
  return readdir(dir).catch((err: NodeJS.ErrnoException) => {
    if (err.code === 'ENOENT') return [];
    throw err;
  });
}
const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

/** Pack files in one folder, in path order (`units/2-…` before `units/10-…`). */
async function listFiles(dir: string, sub: string, ext: string): Promise<string[]> {
  return (await listNames(join(dir, sub)))
    .filter((name) => name.endsWith(ext))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((name) => `${sub}/${name}`);
}

export async function readPack(dir: string): Promise<ContentPack> {
  const problems: string[] = [];
  /** `firstLine`: the line `yamlText` starts on in its file (front matter starts on line 2). */
  function check<T>(file: string, yamlText: string, schema: z.ZodType<T, unknown>, firstLine = 1) {
    const lines = new LineCounter();
    const doc = parseDocument(yamlText, { lineCounter: lines });
    const at = (node: { range?: unknown }) =>
      hasRange(node) ? `${file}:${lines.linePos(node.range[0]).line + firstLine - 1}` : file;
    const [error] = doc.errors;
    if (error) {
      problems.push(`${file}:${(error.linePos?.[0].line ?? 1) + firstLine - 1}: ${error.message}`);
      return undefined;
    }
    const result = schema.safeParse(doc.toJS());
    if (result.success) {
      record(result.data, doc.contents, at);
      return result.data;
    }
    for (const issue of result.error.issues) {
      // The line of the deepest node on the issue's path that exists.
      let node: unknown = doc.contents;
      for (const field of issue.path) {
        const child: unknown = isCollection(node) ? node.get(field, true) : undefined;
        if (child === undefined) break;
        node = child;
      }
      const where = hasRange(node) ? at(node) : file;
      problems.push(`${where}: ${issue.path.join('.') || '(root)'}: ${issue.message}`);
    }
    return undefined;
  }
  const read = (file: string) => readFile(join(dir, file), 'utf8');
  /** `missing` when the file does not exist (null: report it as a problem). */
  const readOr = (file: string, missing: string | null) =>
    read(file).catch((err: NodeJS.ErrnoException) => {
      if (err.code !== 'ENOENT') throw err;
      if (missing === null) problems.push(`${file}: (root): file not found`);
      return missing;
    });

  const courseText = await readOr('course.yaml', null);
  const course =
    courseText === null ? undefined : check('course.yaml', courseText, packCourseSchema);
  const pack: Omit<ContentPack, 'course'> = {
    units: [],
    items: [],
    sentences: [],
    blockedWords: [],
    supplementaryWords: [],
  };
  for (const file of await listFiles(dir, 'units', '.yaml')) {
    const unit = check(file, await read(file), packUnitSchema);
    if (unit) pack.units.push(unit);
  }
  for (const file of await listFiles(dir, 'items', '.yaml')) {
    pack.items.push(...(check(file, await read(file), packItemsFileSchema) ?? []));
  }
  for (const file of await listFiles(dir, 'grammar', '.md')) {
    const match = FRONT_MATTER.exec(await read(file));
    if (!match) {
      problems.push(`${file}: (root): expected YAML front matter between --- lines`);
      continue;
    }
    const front = check(file, match[1]!, packGrammarFrontMatterSchema, 2);
    if (!front) continue;
    const { key, level, related, overrides, topics, ...data } = front;
    const body = match[2]!.trim();
    // The Markdown body is the point's explanation; a stub has none.
    const withBody = body ? { ...data, explanation: body } : data;
    const item = {
      key,
      type: GRAMMAR_TYPE,
      level,
      related,
      overrides,
      data: withBody,
      ...(topics && { topics }),
    };
    origins.set(item, origins.get(front)!);
    pack.items.push(item);
  }
  // FR-253: always an array, empty when the pack has no stories.
  const stories: PackStory[] = [];
  for (const file of await listFiles(dir, 'stories', '.yaml')) {
    const story = check(file, await read(file), packStorySchema);
    if (story) stories.push(story);
  }
  const sentences = (await readOr('sentences.yaml', '[]'))!;
  pack.sentences = check('sentences.yaml', sentences, packSentencesFileSchema) ?? [];
  const blocked = (await readOr('lists/blocked-words.yaml', '[]'))!;
  pack.blockedWords = check('lists/blocked-words.yaml', blocked, packBlockedWordsFileSchema) ?? [];
  const supplementary = 'lists/supplementary-words.yaml';
  pack.supplementaryWords =
    check(supplementary, (await readOr(supplementary, '[]'))!, packSupplementaryWordsFileSchema) ??
    [];
  if ((await listNames(join(dir, 'audio'))).length > 0) {
    problems.push(
      'audio/: (root): packs carry no recordings; remove the audio/ folder and upload them in the app instead',
    );
  }
  if (problems.length > 0 || !course) throw new ContentPackError(problems);
  return { course, ...pack, stories };
}

/** A file-name-safe slug from the last segment of a stable key. */
function slug(key: string): string {
  // NFC first, so a decomposed が (か and a combining mark) gives the same name as a composed one.
  return key
    .normalize('NFC')
    .split(':')
    .pop()!
    .replace(/[^\p{L}\p{N}_-]+/gu, '-');
}

const toYaml = (value: unknown) => stringify(value, { lineWidth: 0 });

/** The pack files that writePack owns, other than units/, items/, grammar/ and stories/ files. */
const FIXED_FILES = [
  'course.yaml',
  'sentences.yaml',
  'lists/blocked-words.yaml',
  'lists/supplementary-words.yaml',
];
const PACK_FOLDERS = [
  ['units', '.yaml'],
  ['items', '.yaml'],
  ['grammar', '.md'],
  ['stories', '.yaml'],
] as const;
/** The staging folder writePack makes inside the pack folder; readPack never looks at it. */
const STAGING_PREFIX = '.manabi-export-';

/**
 * Writes a pack, replacing the pack files a previous export wrote; other files are kept (SDD
 * section 8). Every file is rendered and checked for name clashes first, then written to a
 * staging folder inside `dir`; only then are the old pack files moved aside and the new ones
 * renamed into place. A failure at any step leaves the old pack files as they were: before the
 * swap nothing in the pack has changed, and a failed swap is rolled back. Only a crash during the
 * swap itself (a few renames) can leave a mix; the old files are then in the
 * `.manabi-export-…/old` folder.
 */
export async function writePack(dir: string, pack: ContentPack): Promise<void> {
  // Pack-relative path -> content. A Map keeps insertion order, so files are written as before.
  const files = new Map<string, string>();
  // Names that differ only in case clash too, as they would on a case-insensitive disk.
  const lowerNames = new Set<string>();
  const add = (file: string, content: string, what: string) => {
    const folded = file.normalize('NFC').toLowerCase();
    if (lowerNames.has(folded))
      throw new ContentPackError([`${file}: two ${what} share this file name`]);
    lowerNames.add(folded);
    files.set(file, content);
  };
  files.set('course.yaml', toYaml(pack.course));

  for (const [i, unit] of pack.units.entries()) {
    const name = `${String(i + 1).padStart(2, '0')}-${slug(unit.key)}.yaml`;
    files.set(join('units', name), toYaml(unit));
  }

  const byType = new Map<string, unknown[]>();
  for (const { key, type, level, data, overrides, related, topics } of pack.items) {
    const extra = {
      ...(Object.keys(overrides).length > 0 && { overrides }),
      ...(topics?.length && { topics }),
    };
    if (data && type === GRAMMAR_TYPE) {
      const { explanation, ...rest } = data;
      const front = toYaml({ key, level, related, ...extra, ...rest });
      const body = typeof explanation === 'string' ? `\n${explanation}\n` : '';
      add(`grammar/${slug(key)}.md`, `---\n${front}---\n${body}`, 'grammar points');
    } else {
      const entry = data ? { key, type, level, data, ...extra } : { key, type, ...extra };
      byType.set(type, [...(byType.get(type) ?? []), entry]);
    }
  }
  for (const [type, entries] of byType) files.set(join('items', `${type}.yaml`), toYaml(entries));
  // Two story keys with the same last segment would share a file: refused, like grammar points.
  for (const story of pack.stories ?? [])
    add(`stories/${slug(story.key)}.yaml`, toYaml(story), 'stories');
  files.set('sentences.yaml', toYaml(pack.sentences));
  files.set(join('lists', 'blocked-words.yaml'), toYaml(pack.blockedWords));
  files.set(join('lists', 'supplementary-words.yaml'), toYaml(pack.supplementaryWords));

  await mkdir(dir, { recursive: true });
  const staging = await mkdtemp(join(dir, STAGING_PREFIX));
  try {
    for (const [file, content] of files) {
      await mkdir(dirname(join(staging, 'new', file)), { recursive: true });
      await writeFile(join(staging, 'new', file), content);
    }
    const old = [...FIXED_FILES];
    for (const [sub, ext] of PACK_FOLDERS) old.push(...(await listFiles(dir, sub, ext)));
    await swap(dir, staging, old, [...files.keys()]);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

/**
 * Moves the `old` pack files (those that exist) to `staging/old`, then `staging/new/<file>` to
 * `dir/<file>` for each new file. On a failure, undoes every move made so far, newest first.
 */
async function swap(dir: string, staging: string, old: string[], fresh: string[]): Promise<void> {
  const done: [from: string, to: string][] = [];
  const move = async (from: string, to: string) => {
    await mkdir(dirname(to), { recursive: true });
    await rename(from, to);
    done.push([from, to]);
  };
  try {
    for (const file of old) {
      const from = join(dir, file);
      if ((await listNames(dirname(from))).includes(basename(from))) {
        await move(from, join(staging, 'old', file));
      }
    }
    for (const file of fresh) await move(join(staging, 'new', file), join(dir, file));
  } catch (err) {
    for (const [from, to] of done.reverse()) await rename(to, from);
    throw err;
  }
}
