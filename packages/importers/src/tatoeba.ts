import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { findBlockedWords } from '@manabi/core';
import type { GrammarPointPatterns, LanguagePlugin } from '@manabi/core';
import type { LevelWord } from './levelLists';
import { segmentSentence } from './segmentation';

/** One side of a Tatoeba pair (DR-11). */
export interface TatoebaText {
  sourceId: string;
  text: string;
  /** The contributor's username; null for an ownerless sentence. */
  owner: string | null;
}

export interface TatoebaSentence {
  sentence: TatoebaText;
  /** The lowest-id direct English translation. */
  translation: TatoebaText;
  /** The other direct English translations, for the author to choose from. */
  otherTranslationIds: string[];
  /** Tiles with the level-list word (`ja:word:<written>:<reading>`) each matched, if any. */
  tiles: { surface: string; base: string; reading: string; word: string | null }[];
  /** Highest level among the counted tiles' words; null when no tile is counted. */
  vocabLevel: string | null;
  /** Keys of the course's grammar points detected in the sentence (FR-236). */
  grammar: string[];
  /** Highest level among the detected points; null when none is detected. */
  grammarLevel: string | null;
}

/** A course grammar point and its level, for detection (FR-236). */
export type LevelledGrammarPoint = GrammarPointPatterns & { level: string | null };

/** A word that is on no list and so keeps sentences out (FR-234). */
export interface BlockingWord {
  /** Base form, as the plugin gives it. */
  base: string;
  /** Reading of the first tile it was met in, which may be conjugated. */
  reading: string;
  /** Sentences that pass the other filters and contain it. */
  sentences: number;
  /** Of those, the ones it alone keeps out: adding this one word imports them. */
  alone: number;
  /** A sentence it keeps out, by itself when there is one. */
  example: string;
}

/** The sentences only one filter drops: what relaxing that filter alone would bring in. */
export interface DropReport {
  alone: number;
  /** The first few, to read. */
  examples: { sourceId: string; text: string }[];
}

export interface ParsedTatoeba {
  datasetVersion: string;
  sentences: TatoebaSentence[];
  /** Sentences dropped by each FR-235 filter, counted under the first one they fail. */
  dropped: Record<TatoebaFilter, number>;
  /** Per filter, the sentences that fail no other one, whichever comes first. */
  droppedAlone: Record<TatoebaFilter, DropReport>;
  /** FR-234: the words that keep the most sentences out, best to add first. */
  blockingWords: BlockingWord[];
  /** FR-237: source ids of the sentences dropped for a blocked word. */
  blockedIds: string[];
  /**
   * FR-236: kept sentences detected as challenging in this run (detected grammar level above the
   * vocabulary level), counted by grammar level. Not the stored status: locked sentences keep
   * their stored grammar, and `challenge_override` is not consulted.
   */
  challenging: Record<string, number>;
}

/** The FR-235 filters, in the order they are counted; `blocked` is the FR-237 blocklist. */
const FILTERS = [
  'tooLong',
  'notNative',
  'noTranslation',
  'unsuited',
  'blocked',
  'unknownWords',
  // Not a fault: the plugin has `enoughPerWord` sentences for each of its words.
  'enough',
] as const;
export type TatoebaFilter = (typeof FILTERS)[number];

// Enough to choose from without filling the import run's row.
const MAX_EXAMPLES = 5;
const MAX_BLOCKING_WORDS = 100;

function perFilter<T>(value: () => T): Record<TatoebaFilter, T> {
  return Object.fromEntries(FILTERS.map((f) => [f, value()])) as Record<TatoebaFilter, T>;
}

/** A Tatoeba TSV export's rows, split on tabs. */
async function* rows(file: string): AsyncGenerator<string[]> {
  for await (const line of createInterface({ input: createReadStream(file, 'utf8') })) {
    if (line) yield line.split('\t');
  }
}

/**
 * The same text in memory of its own. A field cut out of a line keeps the whole piece of the file
 * it was read in alive: 1.6 KB for each of 240,000 short sentences.
 */
const copy = (text: string) => Buffer.from(text).toString();

// Tatoeba writes \N for an empty field.
const owner = (value: string | undefined): string | null =>
  !value || value === '\\N' ? null : value;

/**
 * FR-235, SDD section 10 step 5: reads the unpacked Tatoeba exports in `dir` (see `datasets.ts`)
 * and keeps a sentence of the course language only if it has a direct English translation, is
 * short and suitable by the plugin's `exampleSentences`, its owner declares the language native
 * (level 5) in the user languages export, and every tile the plugin counts matches a
 * wanted word by its base form, as written or as read, or by other forms the plugin gives the
 * tile and the word (`data`: the word item's merged data, if it has an item). `levels` orders
 * the levels, easiest first.
 * FR-236: no sentence is dropped for its grammar; each records the `points` detected in it.
 * FR-237: a sentence with a `blocked` word in its tiles is dropped before the coverage check.
 */
export async function parseTatoeba(
  dir: string,
  plugin: LanguagePlugin,
  wanted: (LevelWord & { data?: unknown })[],
  levels: string[],
  points: readonly LevelledGrammarPoint[],
  blocked: ReadonlySet<string> = new Set(),
): Promise<ParsedTatoeba> {
  const rules = plugin.exampleSentences;
  if (!rules) throw new Error(`Tatoeba: the ${plugin.name} plugin has no exampleSentences`);
  const { language } = rules;
  const manifest = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8')) as {
    version?: string;
  };
  if (!manifest.version) throw new Error(`Tatoeba: no version in ${dir}/manifest.json`);

  const native = new Set<string>();
  for await (const [lang, level, username] of rows(join(dir, 'user_languages.csv'))) {
    if (lang === language && level === '5' && username) native.add(username);
  }
  const sentences = join(dir, `${language}_sentences_detailed.tsv`);
  const beforeTranslation = (text: string, user: string | null): TatoebaFilter[] => [
    ...(rules.lengthOf(text) > rules.maxLength ? (['tooLong'] as const) : []),
    ...(!user || !native.has(user) ? (['notNative'] as const) : []),
  ];
  // The exports hold millions of sentences, so only the links and translations of those that fail
  // at most one filter by themselves are kept in memory.
  const links = new Map<string, number[]>();
  for await (const [id, , text, user] of rows(sentences)) {
    if (id && text && beforeTranslation(text, owner(user)).length < 2) links.set(id, []);
  }
  const linked = new Set<string>();
  for await (const [id, eng] of rows(join(dir, `${language}-eng_links.tsv`))) {
    const of = links.get(id!);
    if (!of) continue;
    of.push(Number(eng));
    linked.add(eng!);
  }
  const english = new Map<string, TatoebaText>();
  for await (const [id, , text, user] of rows(join(dir, 'eng_sentences_detailed.tsv'))) {
    if (linked.has(id!) && text) {
      const name = owner(user);
      const own = { sourceId: copy(id!), text: copy(text), owner: name && copy(name) };
      english.set(own.sourceId, own);
    }
  }

  // A tile's form matches a word written or read that way, or another form the plugin gives the
  // word (`other`: a spelling such as ご飯 for 御飯, FR-235).
  const byForm = new Map<string, { word: LevelWord; other: boolean }[]>();
  for (const word of wanted) {
    const forms = plugin.wantedForms?.(word, word.data) ?? [word.written, word.reading];
    for (const form of new Set(forms)) {
      const other = form !== word.written && form !== word.reading;
      byForm.set(form, [...(byForm.get(form) ?? []), { word, other }]);
    }
  }
  const rank = ({ level }: { level: string | null }) => levels.indexOf(level ?? '');
  const pointRank = new Map(points.map((p) => [p.key, rank(p)]));

  const result: ParsedTatoeba = {
    datasetVersion: manifest.version,
    sentences: [],
    dropped: perFilter(() => 0),
    droppedAlone: perFilter(() => ({ alone: 0, examples: [] })),
    blockingWords: [],
    blockedIds: [],
    challenging: {},
  };
  const blocking = new Map<string, BlockingWord>();
  const perWord = new Map<string, number>();
  for await (const [id, , text, user] of rows(sentences)) {
    if (!id || !text) continue;
    const sentenceOwner = owner(user);
    const failed = beforeTranslation(text, sentenceOwner);
    if (failed.length > 1) {
      result.dropped[failed[0]!]++;
      continue;
    }
    const translations = (links.get(id) ?? [])
      .sort((a, b) => a - b)
      .map((engId) => english.get(String(engId)))
      .filter((t) => t !== undefined);
    if (translations.length === 0) failed.push('noTranslation');
    if (failed[0]) result.dropped[failed[0]]++;
    // Its words matter only when it may be kept, or when one filter alone may drop it.
    if (failed.length > 1) continue;

    const segmented = await segmentSentence(plugin, text, points);
    const unsuited = !rules.suits(text, segmented.tokens);
    const isBlocked = findBlockedWords(segmented.tiles, blocked).length > 0;
    const unknown = new Map<string, string>();
    let worst = -1;
    const tiles = segmented.tiles.map(({ counted, ...tile }) => {
      if (!counted) return { ...tile, word: null };
      // shortcut: homographs (いる 居る/要る) pick the word whose reading matches the tile, then
      // one written or read as the tile over one it is only another spelling of, then the
      // easiest; authors fix the rest in the sentence editor (FR-238).
      // Upgrade the ranking if authors report many wrong homograph links after an import.
      const forms = plugin.tileForms?.(tile) ?? [tile.base];
      const matches = forms.map((form) => byForm.get(form)).find((words) => words) ?? [];
      const [word] = [...matches]
        .sort(
          (a, b) =>
            +(b.word.reading === tile.reading) - +(a.word.reading === tile.reading) ||
            +a.other - +b.other ||
            rank(a.word) - rank(b.word),
        )
        .map((m) => m.word);
      if (!word) unknown.set(tile.base, tile.reading);
      else worst = Math.max(worst, rank(word));
      return { ...tile, word: word ? plugin.wordKey(word) : null };
    });
    if (failed.length === 0) {
      if (unsuited) result.dropped.unsuited++;
      else if (isBlocked) {
        result.dropped.blocked++;
        result.blockedIds.push(id);
      } else if (unknown.size > 0) {
        result.dropped.unknownWords++;
        for (const [base, reading] of unknown) {
          const word = blocking.get(base) ?? {
            base,
            reading,
            sentences: 0,
            alone: 0,
            example: text,
          };
          word.sentences++;
          if (unknown.size === 1 && word.alone++ === 0) word.example = text;
          blocking.set(base, word);
        }
      }
    }
    if (unsuited) failed.push('unsuited');
    if (isBlocked) failed.push('blocked');
    if (unknown.size > 0) failed.push('unknownWords');
    const [only] = failed;
    if (only) {
      if (failed.length === 1) {
        const report = result.droppedAlone[only];
        report.alone++;
        if (report.examples.length < MAX_EXAMPLES) report.examples.push({ sourceId: id, text });
      }
      continue;
    }

    const counted = tiles.flatMap((t) => t.word ?? []);
    if (rules.enoughPerWord !== undefined) {
      if (counted.every((word) => (perWord.get(word) ?? 0) >= rules.enoughPerWord!)) {
        result.dropped.enough++;
        continue;
      }
      for (const word of new Set(counted)) perWord.set(word, (perWord.get(word) ?? 0) + 1);
    }

    const [translation, ...others] = translations;
    const grammarRank = Math.max(-1, ...segmented.grammar.map((key) => pointRank.get(key)!));
    // With no counted tile (vocabulary level null) any detected point counts, even an N5 one.
    if (grammarRank > worst) {
      const level = levels[grammarRank]!;
      result.challenging[level] = (result.challenging[level] ?? 0) + 1;
    }
    result.sentences.push({
      sentence: { sourceId: id, text, owner: sentenceOwner },
      translation: translation!,
      otherTranslationIds: others.map((t) => t.sourceId),
      tiles,
      vocabLevel: worst < 0 ? null : levels[worst]!,
      grammar: segmented.grammar,
      grammarLevel: grammarRank < 0 ? null : levels[grammarRank]!,
    });
  }
  result.blockingWords = [...blocking.values()]
    .sort((a, b) => b.alone - a.alone || b.sentences - a.sentences)
    .slice(0, MAX_BLOCKING_WORDS);
  return result;
}
