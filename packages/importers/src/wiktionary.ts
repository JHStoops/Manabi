import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readGzip } from './lexicon';
import type { DictionaryImport } from './jmdict';
import { meaningTerms } from './jmdict';
import type { ImportedItem, ParsedDataset } from './kanjidic2';
import type { LevelWord } from './levelLists';

/**
 * One line of `entries.jsonl.gz`: a word as one part of speech, or as a noun of one gender. The
 * folder's README describes the fields.
 */
interface WiktionaryEntry {
  written: string;
  pos: string;
  name?: true;
  gender?: keyof typeof GENDERS;
  /** The word with its stress marked, where the language needs it: говори́ть. */
  stressed?: string;
  animate?: true;
  indeclinable?: true;
  /** A verb's aspect, and its verbs of the other one. */
  aspect?: string;
  partners?: string[];
  /** A listed word's forms, in the order the folder's README gives. */
  forms?: string[];
  feminine?: string;
  plural?: string;
  pluralOnly?: true;
  spellings?: string[];
  common?: true;
  senses: { meanings: string[]; labels?: string[]; crude?: true }[];
}

export interface WiktionaryData {
  datasetVersion: string;
  licence: string;
  attribution: string;
  /** Each word's entries, the most common part of speech first. */
  entries: Map<string, WiktionaryEntry[]>;
  /** Each word's forms as they are written: habla, hablo, dímelo. */
  forms: Map<string, string[]>;
}

export interface WiktionaryWords extends ParsedDataset {
  /** Each imported word's key with its list level. */
  levels: { key: string; level: string }[];
  /** Wanted words the dictionary lacks. */
  unmatched: LevelWord[];
  /** FR-263: the dictionary entry each imported word came from. */
  entries: { key: string; entryId: string }[];
}

const GENDERS = {
  m: 'masculine',
  f: 'feminine',
  n: 'neuter',
  mf: 'masculine or feminine',
} as const;

const ASPECTS: Readonly<Record<string, string>> = { both: 'imperfective or perfective' };

/** The lines of a UTF-8 file, without making one string of it. */
function* linesOf(bytes: Buffer): Generator<string> {
  for (let start = 0; start < bytes.length;) {
    const end = bytes.indexOf(10, start);
    const stop = end === -1 ? bytes.length : end;
    if (stop > start) yield bytes.toString('utf8', start, stop);
    start = stop + 1;
  }
}

/** #525: reads a committed dictionary folder (see `wiktionaryDir`); no network request. */
export async function readWiktionary(dir: string): Promise<WiktionaryData> {
  const manifest = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8')) as {
    version: string;
    licence: string;
    attribution: string;
  };
  const entries = new Map<string, WiktionaryEntry[]>();
  for (const line of linesOf(await readGzip(dir, 'entries.jsonl.gz'))) {
    const entry = JSON.parse(line) as WiktionaryEntry;
    const same = entries.get(entry.written);
    if (same) same.push(entry);
    else entries.set(entry.written, [entry]);
  }
  const forms = new Map<string, string[]>();
  let last = '';
  for (const line of linesOf(await readGzip(dir, 'forms.tsv.gz'))) {
    const [surface = '', base = ''] = line.split('\t', 2);
    // A surface's readings follow each other: gato as a noun and as an adjective.
    if (line.startsWith(`${last}\t`) && forms.get(base)?.at(-1) === surface) continue;
    last = surface;
    const known = forms.get(base);
    if (known) known.push(surface);
    else forms.set(base, [surface]);
  }
  const { version: datasetVersion, licence, attribution } = manifest;
  return { datasetVersion, licence, attribution, entries, forms };
}

type Sense = WiktionaryEntry['senses'][number];

/** What a course teaches of an entry: its general senses, or what there is when it has none. */
function taughtSenses({ senses }: WiktionaryEntry): { general: Sense[]; other: Sense[] } {
  const clean = senses.filter((s) => !s.crude);
  return { general: clean.filter((s) => !s.labels), other: clean };
}

/** A word item's data from its entries: `wordDataSchema` of the language's plugin checks it. */
function wordData(written: string, all: WiktionaryEntry[]): object | null {
  // A name only when the word is nothing else.
  const ordinary = all.filter((e) => !e.name);
  const entries = ordinary.length > 0 ? ordinary : all;
  // Of a noun with two genders (a city and money) the main one: they are two words, and a
  // course teaches the other as an item of its own.
  const used = entries.filter((e, i) => entries.findIndex((other) => other.pos === e.pos) === i);
  const taught = used.map((entry) => ({ entry, ...taughtSenses(entry) }));
  const main = taught.find((t) => t.other.length > 0);
  if (!main) return null;
  const senses = taught.flatMap((t) =>
    (t === main && t.general.length === 0 ? t.other : t.general).map((s) => ({
      partsOfSpeech: [t.entry.pos],
      meanings: s.meanings,
    })),
  );
  const parts = new Set(senses.flatMap((s) => s.partsOfSpeech));
  const noun = used.find((e) => e.pos === 'noun' && parts.has('noun'));
  const { feminine, stressed, animate, indeclinable, aspect, partners, forms } = main.entry;
  const spellings = [...new Set(used.flatMap((e) => e.spellings ?? []))];
  return {
    written,
    ...(noun?.gender && { gender: noun.gender }),
    // The feminine of the main part of speech only: medio (half) has media, the noun has none.
    ...(feminine && { feminine }),
    ...(noun?.plural && { plural: noun.plural }),
    ...(noun?.pluralOnly && { pluralOnly: true }),
    ...(spellings.length > 0 && { spellings }),
    // These describe the main part of speech, as the word's cards and drills do.
    ...(stressed && { stressed }),
    ...(animate && { animate }),
    ...(indeclinable && { indeclinable }),
    ...(aspect && { aspect }),
    ...(partners && { partners }),
    ...(forms && { forms }),
    senses,
  };
}

/**
 * #525, SDD section 10 step 3: one word item per wanted word (level lists and supplementary words)
 * the dictionary has, with the senses of all its parts of speech, the main one first. Crude senses
 * are left out, and regional and slang ones when the word has a general sense.
 */
export function wiktionaryWords(
  data: WiktionaryData,
  wanted: LevelWord[],
  wordKey: (word: LevelWord) => string,
): WiktionaryWords {
  const items = new Map<string, ImportedItem & { level: string; entryId: string }>();
  const unmatched: LevelWord[] = [];
  for (const word of wanted) {
    const { written, level } = word;
    const key = wordKey(word);
    if (items.has(key)) continue;
    const found = wordData(written, data.entries.get(written) ?? []);
    if (found) items.set(key, { key, type: 'word', data: found, level, entryId: written });
    else unmatched.push(word);
  }
  const all = [...items.values()];
  return {
    datasetVersion: data.datasetVersion,
    items: all.map(({ key, type, data }) => ({ key, type, data })),
    levels: all.map(({ key, level }) => ({ key, level })),
    entries: all.map(({ key, entryId }) => ({ key, entryId })),
    unmatched,
  };
}

/** The part of speech, a noun's gender and the labels, as the Dictionary page lists them. */
const describe = (entry: WiktionaryEntry, sense: Sense): string[] => [
  entry.name ? 'name' : entry.pos,
  ...(entry.gender ? [GENDERS[entry.gender]] : []),
  ...(entry.aspect ? [ASPECTS[entry.aspect] ?? entry.aspect] : []),
  ...(sense.labels ?? []),
];

const DICTIONARY_BATCH = 2000;

/**
 * FR-263: gives every word to `store`, in batches. A word is one dictionary entry with the senses
 * of all its parts of speech, so that a course word stands for the whole of it.
 */
export async function storeWiktionary(
  { entries, forms }: WiktionaryData,
  store: (batch: DictionaryImport[]) => Promise<void>,
): Promise<void> {
  let batch: DictionaryImport[] = [];
  for (const [written, parts] of entries) {
    const senses = parts.flatMap((entry) => entry.senses.map((sense) => ({ entry, sense })));
    const spellings = [...new Set(parts.flatMap((e) => e.spellings ?? []))];
    const own = parts.flatMap((e) => [e.feminine, e.plural]).filter((f) => f !== undefined);
    batch.push({
      sourceId: written,
      written,
      reading: parts.find((e) => e.stressed)?.stressed ?? written,
      data: {
        spellings,
        readings: [],
        senses: senses.map(({ entry, sense }) => ({
          partsOfSpeech: describe(entry, sense),
          meanings: sense.meanings,
          ...(sense.crude && { crude: true as const }),
        })),
      },
      common: parts.some((e) => e.common),
      crude: senses.every(({ sense }) => sense.crude),
      characters: [],
      // Every inflected form too, so that a search for hablo finds hablar.
      forms: [...new Set([written, ...spellings, ...own, ...(forms.get(written) ?? [])])],
      // A crude sense is not found by its meaning.
      meanings: [
        ...new Set(
          senses.flatMap(({ sense }) => (sense.crude ? [] : sense.meanings.flatMap(meaningTerms))),
        ),
      ],
    });
    if (batch.length < DICTIONARY_BATCH) continue;
    await store(batch);
    batch = [];
  }
  if (batch.length > 0) await store(batch);
}
