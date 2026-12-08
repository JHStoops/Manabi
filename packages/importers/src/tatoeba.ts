import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { findBlockedWords } from '@manabi/core';
import type { GrammarPointPatterns, LanguagePlugin } from '@manabi/core';
import { wordKey, type LevelWord } from './levelLists';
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

export interface ParsedTatoeba {
  datasetVersion: string;
  sentences: TatoebaSentence[];
  /** Sentences dropped by each FR-235 filter, counted under the first one they fail. */
  dropped: {
    noTranslation: number;
    latin: number;
    tooLong: number;
    notNative: number;
    /** FR-237: sentences with a word on the language's blocklist. */
    blocked: number;
    unknownWords: number;
  };
  /** FR-237: source ids of the sentences dropped for a blocked word. */
  blockedIds: string[];
  /**
   * FR-236: kept sentences detected as challenging in this run (detected grammar level above the
   * vocabulary level), counted by grammar level. Not the stored status: locked sentences keep
   * their stored grammar, and `challenge_override` is not consulted.
   */
  challenging: Record<string, number>;
}

const MAX_LENGTH = 15;
const LATIN = /\p{Script=Latin}/u;
// FR-235: only spaces and punctuation are left out of the length; symbols such as ♪ count.
const SPACE_OR_PUNCTUATION = /[\p{P}\p{Z}]/gu;

/** A Tatoeba TSV export's rows, split on tabs. */
async function* rows(file: string): AsyncGenerator<string[]> {
  for await (const line of createInterface({ input: createReadStream(file, 'utf8') })) {
    if (line) yield line.split('\t');
  }
}

// Tatoeba writes \N for an empty field.
const owner = (value: string | undefined): string | null =>
  !value || value === '\\N' ? null : value;

/**
 * FR-235, SDD section 10 step 5: reads the unpacked Tatoeba exports in `dir` (see `datasets.ts`)
 * and keeps a Japanese sentence only if it has a direct English translation, has no Latin
 * letters, is at most 15 characters excluding spaces and punctuation, its owner declares native
 * Japanese (level 5) in the user languages export, and every tile the plugin counts matches a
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
  const manifest = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8')) as {
    version?: string;
  };
  if (!manifest.version) throw new Error(`Tatoeba: no version in ${dir}/manifest.json`);

  const native = new Set<string>();
  for await (const [lang, level, username] of rows(join(dir, 'user_languages.csv'))) {
    if (lang === 'jpn' && level === '5' && username) native.add(username);
  }
  const links = new Map<string, number[]>();
  for await (const [jpn, eng] of rows(join(dir, 'jpn-eng_links.tsv'))) {
    links.set(jpn!, [...(links.get(jpn!) ?? []), Number(eng)]);
  }
  const linked = new Set([...links.values()].flat().map(String));
  const english = new Map<string, TatoebaText>();
  for await (const [id, , text, user] of rows(join(dir, 'eng_sentences_detailed.tsv'))) {
    if (linked.has(id!) && text) english.set(id!, { sourceId: id!, text, owner: owner(user) });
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
    dropped: {
      noTranslation: 0,
      latin: 0,
      tooLong: 0,
      notNative: 0,
      blocked: 0,
      unknownWords: 0,
    },
    blockedIds: [],
    challenging: {},
  };
  for await (const [id, , text, user] of rows(join(dir, 'jpn_sentences_detailed.tsv'))) {
    if (!id || !text) continue;
    const translations = (links.get(id) ?? [])
      .sort((a, b) => a - b)
      .map((engId) => english.get(String(engId)))
      .filter((t) => t !== undefined);
    const sentenceOwner = owner(user);
    if (translations.length === 0) result.dropped.noTranslation++;
    else if (LATIN.test(text)) result.dropped.latin++;
    else if ([...text.replace(SPACE_OR_PUNCTUATION, '')].length > MAX_LENGTH) {
      result.dropped.tooLong++;
    } else if (!sentenceOwner || !native.has(sentenceOwner)) result.dropped.notNative++;
    else {
      const segmented = await segmentSentence(plugin, text, points);
      if (findBlockedWords(segmented.tiles, blocked).length > 0) {
        result.dropped.blocked++;
        result.blockedIds.push(id);
        continue;
      }
      let worst = -1;
      let covered = true;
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
        if (!word) covered = false;
        else worst = Math.max(worst, rank(word));
        return { ...tile, word: word ? wordKey(word) : null };
      });
      if (!covered) result.dropped.unknownWords++;
      else {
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
    }
  }
  return result;
}
