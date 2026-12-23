import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

/**
 * The committed level lists by language (FR-233): the JLPT lists for Japanese, ELELex for Spanish.
 * A new language's lists are one entry here (FR-244).
 */
const LEVEL_LISTS: Readonly<Record<string, string>> = { ja: 'tanos', es: 'elelex' };

/**
 * The folder with a language's committed lists. Resolved through the package, not `__dirname`, so
 * the API bundle finds it too; the importer never fetches the lists.
 */
export function levelListsDir(language: string): string {
  const name = LEVEL_LISTS[language];
  if (!name) throw new Error(`No level lists are committed for language "${language}"`);
  return join(dirname(require.resolve('@manabi/importers/package.json')), 'data', name);
}

/** A level-list word, stored for the dictionary import to filter on (SDD section 10 step 3). */
export interface LevelWord {
  level: string;
  written: string;
  reading: string;
}

export interface LevelLists {
  datasetVersion: string;
  licence: string;
  attribution: string;
  /** The levels read, easiest first: those up to the ceiling that have files. */
  levels: string[];
  /** Kanji item keys with the easiest level that lists them. */
  kanji: { key: string; level: string }[];
  words: LevelWord[];
}

interface Manifest {
  version: string;
  licence: string;
  attribution: string;
  /** FR-244: levels are data, easiest first; only their order matters here. */
  levels: string[];
  /** False when the words have no separate reading: one written form per line. */
  readings?: boolean;
}

const readManifest = async (dir: string): Promise<Manifest> =>
  JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8')) as Manifest;

/**
 * The levels of `manifest` that `ceiling` lets in. `ceiling` names one level per language, comma
 * separated ("N1,C2"); a language it does not name has no ceiling, so a server configured before
 * that language came (`LEVEL_CEILING=N1`) still reads its lists. A code no language has is a typo.
 */
async function levelsUpTo(ceiling: string, { levels }: Manifest): Promise<string[]> {
  const codes = ceiling.split(',').map((code) => code.trim());
  const own = codes.find((code) => levels.includes(code));
  if (own) return levels.slice(0, levels.indexOf(own) + 1);
  const known = new Set((await Promise.all(Object.keys(LEVEL_LISTS).map(readLevelOrder))).flat());
  const unknown = codes.find((code) => !known.has(code));
  if (unknown === undefined) return levels;
  throw new Error(`Level ceiling ${unknown} is not one of ${levels.join(', ')}`);
}

/** A file's non-empty lines, or none when the level is not committed yet. */
async function lines(file: string): Promise<string[] | null> {
  try {
    return (await readFile(file, 'utf8')).split('\n').filter((line) => line.trim() !== '');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}

/**
 * SDD section 10 step 2: reads the level lists in `dir` (see `levelListsDir`) for every level up to
 * and including the language's level in `ceiling`; later levels are skipped. An entry listed at two levels keeps the easier one.
 */
export async function readLevelLists(ceiling: string, dir: string): Promise<LevelLists> {
  const manifest = await readManifest(dir);
  const result: LevelLists = {
    datasetVersion: manifest.version,
    licence: manifest.licence,
    attribution: manifest.attribution,
    levels: [],
    kanji: [],
    words: [],
  };
  const seen = new Set<string>();
  for (const level of await levelsUpTo(ceiling, manifest)) {
    const kanji = await lines(join(dir, `${level}-kanji.txt`));
    const words = await lines(join(dir, `${level}-words.tsv`));
    if (!kanji && !words) continue;
    result.levels.push(level);
    for (const character of kanji ?? []) {
      const key = `ja:kanji:${character.trim()}`;
      if (!seen.has(key)) result.kanji.push({ key, level });
      seen.add(key);
    }
    for (const line of words ?? []) {
      const [written, given] = line.split('\t').map((field) => field.trim());
      const reading = manifest.readings === false ? written : given;
      if (!written || !reading) throw new Error(`${level}-words.tsv: bad line "${line}"`);
      const id = `${written}\t${reading}`;
      if (!seen.has(id)) result.words.push({ level, written, reading });
      seen.add(id);
    }
  }
  return result;
}

/** FR-244: the levels named in the manifest of a language's lists, easiest first. */
export async function readLevelOrder(language: string): Promise<string[]> {
  return (await readManifest(levelListsDir(language))).levels;
}
