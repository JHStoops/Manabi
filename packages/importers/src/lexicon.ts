import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { gunzip } from 'node:zlib';
import type { AnalyzerToken } from '@manabi/core';

/** What a word may be, most likely first. */
type Readings = NonNullable<AnalyzerToken['others']>[number][];

const NUMBER = String.raw`\p{N}+(?:[.,:]\p{N}+)*(?![\p{L}\p{M}\p{N}])`;
const WORD = String.raw`[\p{L}\p{M}\p{N}]+(?:['’\-\u2011][\p{L}\p{M}\p{N}]+)*`;
// A number, a word, or one other character; the same character again belongs to it ("...").
const TOKENS = new RegExp(String.raw`(${NUMBER})|(${WORD})|([^\s\p{L}\p{M}\p{N}])\3*`, 'gu');
// After one of these the next word starts a sentence.
const SENTENCE_END = /^[.!?…]/u;
const CACHED_WORDS = 50_000;

/**
 * The folder with a language's committed dictionary data. Resolved through the package, as in
 * `levelListsDir`, so the API bundle finds it too.
 */
export function wiktionaryDir(language: string): string {
  // The code comes from a course or a plugin; it may only name a folder here.
  if (!/^[a-z]{2,3}$/.test(language)) throw new Error(`Not a language code: "${language}"`);
  const root = dirname(require.resolve('@manabi/importers/package.json'));
  return join(root, 'data', `wiktionary-${language}`);
}

/** Reads a gzip file from a folder of dictionary data, whole. */
export const readGzip = async (dir: string, name: string): Promise<Buffer> =>
  promisify(gunzip)(await readFile(join(dir, name)));

/**
 * The words of `forms.tsv.gz` (`surface<TAB>base<TAB>tags[<TAB>stressed surface]`, one line per
 * reading, sorted by the surface's UTF-8 bytes). Kept as the file's bytes and searched by halving: the Spanish file has
 * 480,000 lines, and as objects they would take many times the memory and seconds to load.
 */
class Lexicon {
  private readonly cache = new Map<string, { readings: Readings; startsPhrase: boolean }>();

  constructor(private readonly bytes: Buffer) {}

  /** Where the first line with a surface of `key` or later starts. */
  private lowerBound(key: Buffer): number {
    let low = 0;
    let high = this.bytes.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      const start = middle === 0 ? 0 : this.bytes.lastIndexOf(10, middle - 1) + 1;
      const tab = this.bytes.indexOf(9, start);
      if (this.bytes.compare(key, 0, key.length, start, tab) < 0) {
        low = this.lineEnd(start) + 1;
      } else high = start;
    }
    return low;
  }

  private lineEnd(start: number): number {
    const end = this.bytes.indexOf(10, start);
    return end === -1 ? this.bytes.length : end;
  }

  /** The readings of a surface exactly as spelled, and whether a longer phrase starts with it. */
  find(surface: string): { readings: Readings; startsPhrase: boolean } {
    const cached = this.cache.get(surface);
    if (cached) return cached;
    const key = Buffer.from(`${surface}\t`);
    const readings: Readings = [];
    let at = this.lowerBound(Buffer.from(surface));
    while (at < this.bytes.length && this.starts(at, key)) {
      const end = this.lineEnd(at);
      const [base = '', tags = '', reading] = this.bytes
        .toString('utf8', at + key.length, end)
        .split('\t');
      readings.push({ baseForm: base, pos: tags.split(' '), ...(reading && { reading }) });
      at = end + 1;
    }
    const phrase = Buffer.from(`${surface} `);
    const found = { readings, startsPhrase: this.starts(this.lowerBound(phrase), phrase) };
    if (this.cache.size >= CACHED_WORDS) this.cache.clear();
    this.cache.set(surface, found);
    return found;
  }

  private starts(at: number, key: Buffer): boolean {
    return (
      this.bytes.compare(key, 0, key.length, at, Math.min(at + key.length, this.bytes.length)) === 0
    );
  }
}

const capitalized = (word: string) => {
  const [first = '', ...rest] = word;
  return first.toUpperCase() + rest.join('').toLowerCase();
};

/**
 * What a word in a text may be. A word spelled with a capital may be a name or an ordinary word:
 * the ordinary one comes first where a sentence starts, the name anywhere else.
 */
function readingsOf(lexicon: Lexicon, word: string, startsSentence: boolean): Readings {
  const lower = word.toLowerCase();
  const exact = lexicon.find(word).readings;
  if (lower === word) return exact;
  const ordinary = lexicon.find(lower).readings;
  const found = startsSentence ? [...ordinary, ...exact] : [...exact, ...ordinary];
  // A text all in capitals: MADRID.
  return found.length > 0 ? found : lexicon.find(capitalized(word)).readings;
}

const token = (surface: string, readings: Readings): AnalyzerToken => ({
  surface,
  pos: readings[0]?.pos ?? [],
  baseForm: readings[0]?.baseForm ?? null,
  conjugationType: null,
  conjugationForm: null,
  reading: readings[0]?.reading ?? null,
  ...(readings.length > 1 && { others: readings.slice(1) }),
});

/**
 * #524: an analyzer that splits text into words and punctuation and looks each word up in a
 * lexicon (`forms.tsv.gz` in `dir`). The longest phrase the lexicon has becomes one token. It
 * does not read the sentence: when a word may be several things, the token holds the one listed
 * first and `others` the rest, for the plugin to choose. Tags are the file's; besides those, a
 * number in digits is `number` and anything that is no word `punctuation`. A word the lexicon
 * does not have has no tags and no base form.
 */
export async function loadLexicon(dir: string): Promise<(text: string) => AnalyzerToken[]> {
  const lexicon = new Lexicon(await readGzip(dir, 'forms.tsv.gz'));

  /** How many parts from `at` on form a phrase of the lexicon, and what it may be. */
  function phraseAt(parts: RegExpExecArray[], at: number): { length: number; readings: Readings } {
    let best = { length: 0, readings: [] as Readings };
    let phrase = parts[at]![0].toLowerCase();
    for (let next = at + 1; lexicon.find(phrase).startsPhrase; next++) {
      const part = parts[next];
      if (!part?.[2]) break;
      const before = parts[next - 1]!;
      // Only words with nothing but space between them, which no part stands for.
      if (part.index === before.index + before[0].length) break;
      phrase += ` ${part[0].toLowerCase()}`;
      const { readings } = lexicon.find(phrase);
      if (readings.length > 0) best = { length: next - at + 1, readings };
    }
    return best;
  }

  return (text) => {
    const source = text.normalize('NFC');
    const parts = [...source.matchAll(TOKENS)];
    const tokens: AnalyzerToken[] = [];
    let startsSentence = true;
    for (let i = 0; i < parts.length; i++) {
      const [surface, number, word] = parts[i]!;
      if (number) tokens.push(token(surface, [{ pos: ['number'], baseForm: null }]));
      else if (!word) {
        tokens.push(token(surface, [{ pos: ['punctuation'], baseForm: null }]));
        if (SENTENCE_END.test(surface)) startsSentence = true;
        continue;
      } else {
        const phrase = phraseAt(parts, i);
        if (phrase.length > 0) {
          const last = parts[i + phrase.length - 1]!;
          const whole = source.slice(parts[i]!.index, last.index + last[0].length);
          tokens.push(token(whole, phrase.readings));
          i += phrase.length - 1;
        } else tokens.push(token(surface, readingsOf(lexicon, word, startsSentence)));
      }
      startsSentence = false;
    }
    return tokens;
  };
}
