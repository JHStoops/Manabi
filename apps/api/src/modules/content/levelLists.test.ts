import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readPack } from './packFiles';

// #100: a word takes the level of the list it is on, and a level list beats the supplementary
// words. A word repeated at a harder level would move a published word there, so none may repeat.
// This reads the files themselves: `readLevelLists` drops repeats without saying so.

const ROOT = join(__dirname, '../../../../..');
// readPack reads the whole pack, which grows with each level.
jest.setTimeout(120_000);
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];

const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const rows = async (file: string, dir = 'tanos') =>
  (await readFile(join(ROOT, 'packages/importers/data', dir, file), 'utf8'))
    .split('\n')
    .filter(Boolean);
const repeated = (all: string[]) => all.filter((entry, i) => all.indexOf(entry) !== i);

test('no word is on two level lists, or on one and in the supplementary words (FR-233, FR-234)', async () => {
  const listed = (await Promise.all(LEVELS.map((level) => rows(`${level}-words.tsv`)))).flat();
  const { supplementaryWords } = await readPack(join(ROOT, 'content/ja-en'));
  const added = supplementaryWords.map(({ written, reading }) => `${written}\t${reading}`);
  expect(added.length).toBeGreaterThan(0);
  expect(repeated([...listed, ...added])).toEqual([]);
});

test('no kanji is on two level lists (FR-233)', async () => {
  const kanji = (await Promise.all(LEVELS.map((level) => rows(`${level}-kanji.txt`)))).flat();
  expect(repeated(kanji)).toEqual([]);
});

test('no Spanish word is on two level lists, or on one and in the supplementary words (#523, #528)', async () => {
  const files = CEFR.map((level) => rows(`${level}-words.tsv`, 'elelex'));
  const { supplementaryWords } = await readPack(join(ROOT, 'content/es-en'));
  const added = supplementaryWords.map((w) => w.written);
  expect(added.length).toBeGreaterThan(0);
  expect(repeated([...(await Promise.all(files)).flat(), ...added])).toEqual([]);
});

test('no Russian word is on two level lists, or on one and in the supplementary words (#563, #568)', async () => {
  const files = CEFR.map((level) => rows(`${level}-words.tsv`, 'kelly-ru'));
  const { supplementaryWords } = await readPack(join(ROOT, 'content/ru-en'));
  const added = supplementaryWords.map((w) => w.written);
  expect(added.length).toBeGreaterThan(0);
  expect(repeated([...(await Promise.all(files)).flat(), ...added])).toEqual([]);
});
