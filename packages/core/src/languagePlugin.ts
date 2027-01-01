import type { ZodTypeAny } from 'zod';
import type { Course, Item } from './content';
import type { Exercise } from './exerciseRegistry';
import type { AnswerText, Sentence, Tile } from './sentence';
import type { ReadingAnnotationMode } from './settings';
import type { TeachingCardFacet } from './lessonSession';

// NOTE: Several types below are placeholders. They will be replaced by the real
// domain types (learner state) as the corresponding features land.

/** Placeholder for context passed to answer normalization (exercise, locale, settings). */
export type AnswerContext = { exercise?: Exercise; [key: string]: unknown };

/** A sentence as generators see it. */
export type GeneratorSentence = Pick<
  Sentence,
  'id' | 'text' | 'tokens' | 'translation' | 'grammar'
>;

/** What a generator may draw on when building a lesson session (SDD section 6). */
export interface GeneratorContext {
  /** Level code of the lesson's section. */
  sectionLevel: string;
  /** FR-048: the items taught in this and earlier lessons; distractors come only from these. */
  taughtItems: readonly Item[];
  /** FR-056: sentences at or below the section's level, not challenging, of taught items only. */
  sentences: readonly GeneratorSentence[];
  /**
   * The review facet (see `reviewFacets`) the exercise should test, when the caller needs one:
   * a review of that facet, or a lesson step (Product Spec section 5: a kanji's meaning, then its
   * reading). Absent: the generator picks.
   */
  facet?: ReviewFacet;
}

/** An exercise generator: builds exercises of one type for an item (FR-049). */
export type ExerciseGenerator = (item: Item, context: GeneratorContext) => Exercise[];

/**
 * Product Spec section 4: what a teaching card shows for an item: the item itself, its reading
 * and its meaning, each null when the item has none to show.
 */
export interface TeachingCardFields {
  term: string;
  reading: string | null;
  meaning: string | null;
  /** FR-135, FR-136: the text the speaker button sends to TTS (Japanese: the kana reading). */
  spoken: string;
  /** Product Spec section 6: a grammar point's formation table; absent for other items. */
  formation?: readonly { wordType: string; form: string; example: string }[];
  /**
   * FR-100: a word's senses, each with its meanings and parts of speech, for the word page; absent
   * when the language's word data has none (the page then shows `meaning`).
   */
  senses?: readonly { meanings: readonly string[]; partsOfSpeech: readonly string[] }[];
  /**
   * FR-267: the term's words, for a practice mode's card whose term is a phrase: they show their
   * readings (FR-140) and can be tapped (FR-093). Absent: `term` is shown as it is.
   */
  termTiles?: readonly Tile[];
  /** FR-267: more lines for a practice mode's card, in order (plugin text in the base language). */
  details?: readonly TeachingCardDetail[];
}

/** FR-267: a labelled line on a practice mode's card, after its text in the course language if any. */
export interface TeachingCardDetail {
  label: string;
  text: string;
  target?: { text: string; tiles: readonly Tile[] };
}

/** What a teaching card reads of an item, so a library item (no course fields) can be shown. */
export type TeachingCardItem = Pick<Item, 'key' | 'type' | 'data' | 'overrides'>;

/** FR-165: the neutral item groups achievements count (see `achievementItemTypes`). */
export type AchievementItemRole = 'characters' | 'words' | 'grammar';

/** A review facet is one independently scheduled way of recalling an item (e.g. "reading"). */
export type ReviewFacet = string;

/** How raw keyboard input should be converted (e.g. romaji to kana). */
export type InputMode = string;

/**
 * An annotation attached to a span of a sentence (e.g. furigana). `start` and
 * `end` are UTF-16 code-unit offsets into the tiles' surfaces joined (end exclusive).
 * `kind` 'mark': `value` is a combining character drawn on the span (a stress mark) rather than
 * text above it.
 */
export type Annotation = { start: number; end: number; kind: string; value: string };

/** Result of checking an answer. */
export type CheckResult =
  { result: 'correct' } | { result: 'near-miss'; hint: string } | { result: 'wrong' };

/** Which optional learner-facing features a language supports (FR-241). */
export interface LanguageFeatures {
  /** Character-level study (e.g. kana, kanji). */
  characterStudy: boolean;
  /** Stroke order drawing practice. */
  strokeDrawing: boolean;
  /** FR-273: tracing of letters that are no items (no stroke data rows), which FR-074 can turn off. */
  letterTracing?: boolean;
  /** Reading annotations such as furigana. */
  readingAnnotations: boolean;
  /** Converting typed input (e.g. romaji to kana). */
  inputConversion: boolean;
}

/** One writing system of a language (SDD section 4). */
export interface ScriptInfo {
  /** Script id, e.g. "hiragana" or "kanji". */
  id: string;
  /** Whether words in this script can carry readings shown above the text (furigana). */
  readingsAbove: boolean;
}

/**
 * FR-136: how audio is generated for this language. `input` says which text the engine is sent:
 * the item's or sentence's reading (a sentence's reading is its stored tiles' readings joined),
 * or its written form.
 */
export interface TtsVoice {
  /** TtsProvider adapter id: "kokoro" or "silero". */
  provider: 'kokoro' | 'silero';
  /**
   * FR-269 (#567): provider voice ids, e.g. "jf_alpha". A clip made for the first time gets one at
   * random and keeps it. Empty: the server makes no clips and the learner's device speaks (NFR-23).
   */
  voices: readonly string[];
  /** Provider-specific language option (Kokoro's `lang_code`), if the provider needs one. */
  providerLanguage?: string;
  /** BCP 47 locale for the browser speechSynthesis fallback, e.g. "ja-JP". */
  locale: string;
  /** Which text to send to the engine. */
  input: 'reading' | 'written';
  /** Changes that text to what the engine must read to pronounce it right (#527). */
  respell?: (text: string) => string;
}

/** Id of a Node-only morphological analyzer adapter in packages/importers, e.g. "kuromoji-ipadic". */
export type AnalyzerId = string;

/**
 * One token from a morphological analyzer, in a language-neutral shape (FR-238). The analyzer
 * adapter (packages/importers) maps its native output to this; for kuromoji-ipadic:
 * `surface_form`, `pos` plus `pos_detail_1..3`, `conjugated_type`, `conjugated_form`,
 * `basic_form`, `reading`. Fields the analyzer leaves empty (kuromoji's "*") become null, and
 * kuromoji's "*" POS details are left out, so `pos` may have fewer than 4 tags.
 */
export interface AnalyzerToken {
  /** The text exactly as it appears in the input. */
  surface: string;
  /** Part-of-speech tags from most general to most specific, e.g. ["名詞", "固有名詞", "地域"]. */
  pos: readonly string[];
  /** Conjugation (inflection) class, e.g. "一段"; null for words that do not inflect. */
  conjugationType: string | null;
  /** Conjugated form of this token, e.g. "連用形"; null for words that do not inflect. */
  conjugationForm: string | null;
  /** Dictionary (base) form, e.g. 食べ → 食べる; null when unknown to the analyzer. */
  baseForm: string | null;
  /**
   * Reading in the analyzer's script (katakana for kuromoji), or the surface with its stress marked
   * (a Russian lexicon: говори́т); null when unknown or the same as the surface.
   */
  reading: string | null;
  /**
   * #524: what else the surface may be, most likely first, from an analyzer that looks words up
   * and does not read the sentence (a lexicon: Spanish vino is "wine" or "came"). The plugin
   * chooses between them. Absent: the analyzer chose, or there is nothing else.
   */
  others?: readonly (Pick<AnalyzerToken, 'pos' | 'baseForm'> & { reading?: string })[];
}

/**
 * FR-236: matches one analyzer token. Every given field must match: `surface` and `base` exactly
 * (`base` against `baseForm`), `pos` as a prefix of the token's tags. At least one field is given.
 */
export interface TokenMatcher {
  surface?: string;
  base?: string;
  pos?: readonly string[];
}

/** FR-236: a run of consecutive tokens, one matcher per token. */
export type DetectionPattern = readonly TokenMatcher[];

/**
 * A grammar point as `detectGrammar` sees it: its stable key and the detection patterns from its
 * front matter (SDD section 4, FR-236). The point is detected when any one pattern matches.
 */
export interface GrammarPointPatterns {
  key: string;
  detection: readonly DetectionPattern[];
}

/**
 * A tile from `segment`. Only the Tile part is stored; `counted` says whether the tile counts
 * toward the sentence's vocabulary level in the coverage check (FR-235: particles, auxiliaries,
 * numbers, counters and names do not). Deciding that is language knowledge (FR-240).
 */
export type SegmentedTile = Tile & { counted: boolean };

/** FR-235: which Tatoeba sentences the import takes for a language. */
export interface ExampleSentenceRules {
  /** The language's code in Tatoeba's exports (ISO 639-3), e.g. "jpn". */
  language: string;
  /** The longest sentence taken, as `lengthOf` counts. */
  maxLength: number;
  lengthOf(text: string): number;
  /** Whether a learner of the course should meet it (script, regional forms). */
  suits(text: string, tokens: readonly AnalyzerToken[]): boolean;
  /**
   * Leave a sentence out when each of its words already has this many; for a language with far
   * more sentences than lessons and reviews can use. Absent: every sentence is taken.
   */
  enoughPerWord?: number;
}

/** Text whose tiles `tokenize` returns: a sentence, or authored answer text, and its stored tiles. */
export interface TokenizeInput {
  text: string;
  /** Tiles stored with the text (DR-12); absent, null or empty when none are stored. */
  tiles?: readonly Tile[] | null;
}

/** FR-075, FR-092: an item's library search terms (each passed through `searchKey`) and filters. */
export interface LibraryFields {
  terms: string[];
  strokeCount: number | null;
  radical: string | null;
}

/**
 * #290 (owner decision): where on the path a practice mode is recommended from: the `unit`-th unit
 * (1-based, path order) of the course's sections at `levelCode`, counted across them (#449). Never a lock: a learner who has not
 * reached it may still practise; the web only shows a dismissible "beyond your level" notice.
 */
export interface PracticeModeRecommendedFrom {
  levelCode: string;
  unit: number;
}

/** FR-252 (#316): a script of the language that character practice draws learned characters from. */
export interface CharacterPracticeScript {
  /** Stable id, unique within the plugin, no whitespace or colon, e.g. "hiragana". */
  id: string;
  /** Shown as given, like `PracticeMode.title`. */
  title: string;
  /** The item type practised, e.g. "kana". */
  itemType: string;
  /** Pure: whether an item of `itemType` belongs to the script. */
  includes(item: Item): boolean;
}

/**
 * #290, FR-240, FR-242: a language-specific practice mode (Japanese counters, say). core, api and
 * web never name a mode; they list the ones the course's plugin offers. Its exercises are not tied
 * to path items: practising adds no review entries and completes no path lessons (owner decision).
 */
export interface PracticeMode {
  /** Stable id, unique within the plugin, no whitespace, e.g. "counters". */
  id: string;
  /** Shown as given: plugin text in the base language, like `name` (FR-242: not in the web catalog). */
  title: string;
  description: string;
  recommendedFrom: PracticeModeRecommendedFrom;
  /**
   * FR-249 (#289): what the learner picks before starting (conjugation forms, say), in menu order.
   * Absent or empty: the mode has no picker.
   */
  options?: readonly PracticeModeOption[];
  /**
   * FR-266: for a mode without `options`, the item types it practises: `generate` gets the
   * learner's learned items of these types in `context`, and may return fewer exercises than
   * asked (none: the learner is told to learn some first).
   */
  learnedItemTypes?: readonly string[];
  /** How many exercises a session has. Absent: as many as a drill (FR-094). */
  exercises?: number;
  /**
   * FR-267: the cards are always shown, also to a learner who has reached `recommendedFrom`: the
   * mode practises things the path never teaches.
   */
  alwaysTeach?: boolean;
  /**
   * `count` exercises of registered types (`exercises`, FR-094: a drill is 10), each graded from its payload
   * alone. Random: whoever starts the session stores them, so the server re-grades the same ones.
   * `cards` teach what the exercises use; FR-041: a learner who has not reached
   * `recommendedFrom` sees them first, so nothing is quizzed cold. A mode with `options` gets the
   * learner's pick in `context` and returns cards only for what the learner has not learned; they
   * are always shown, as are those of a mode with `alwaysTeach`.
   */
  generate(
    count: number,
    context?: PracticeModeContext,
  ): { exercises: Exercise[]; cards: TeachingCardFields[] };
}

/** FR-249 (#289): one thing a learner may pick for a practice mode, e.g. a conjugation form. */
export interface PracticeModeOption {
  /** Stable id, unique within the mode, no whitespace, e.g. "te". */
  id: string;
  /** Shown as given (plugin text in the base language), e.g. "Te-form". */
  label: string;
  /**
   * Stable key of the item (a grammar point) that teaches the option; the learner has learned the
   * option once that item has review entries. Null: nothing teaches it, so it is never learned.
   */
  teachingItemKey: string | null;
  /**
   * FR-268: for an option that is a choice and not something to learn (a country, say): whether it
   * is ticked at first. It is never marked as not learned. Absent: the learned ones are ticked.
   */
  ticked?: boolean;
  /** Item types the option applies to, e.g. ["word"]: the server loads these as candidates. */
  itemTypes: readonly string[];
}

/** FR-249 (#289), FR-266, FR-267: what the server knows of the learner when a session starts. */
export interface PracticeModeContext {
  /** FR-267: the level codes the learner has reached (a lesson open or done), in path order. */
  levels?: readonly string[];
  /**
   * The picked options (at least one), in the mode's order, each with whether it is learned; none
   * for a mode without `options`.
   */
  options: readonly { id: string; learned: boolean }[];
  /**
   * Active items of the picked options' item types, learned ones (with review entries) first; for
   * a mode with `learnedItemTypes` only learned ones, at random; none for other modes.
   * Not every one fits (a noun has no te-form): the plugin keeps the ones it can use.
   */
  items: readonly { item: Item; learned: boolean }[];
}

/**
 * Everything language-specific lives behind this interface (FR-240, FR-242, SDD section 4).
 * Plugins are pure TypeScript: no Node or browser APIs, so they run unchanged on the server and
 * in the browser.
 */
export interface LanguagePlugin {
  /** Language code, e.g. "ja". The registry key; a course names its plugin by this code. */
  code: string;
  /** Human-readable name, e.g. "Japanese". */
  name: string;
  /**
   * FR-261 (#447): the flag shown beside the language in the course selector, as the text of an
   * SVG image (3:2). An image, because Windows draws flag emoji as two letters.
   */
  flag: string;
  /** Writing systems used, and whether each has readings shown above text. */
  scripts: readonly ScriptInfo[];
  /** Optional features this language supports (FR-241). */
  features: LanguageFeatures;
  /**
   * What a teaching card calls its `reading` line (plugin text in the base language, like `name`):
   * Spanish shows a word's other forms there. Absent: "Reading".
   */
  readingLabel?: string;
  /**
   * What its reading annotations are called in the settings (plugin text in the base language):
   * "Stress marks". Absent: the app's own word for readings above the text.
   */
  readingAnnotationsLabel?: string;
  /**
   * Product Spec section 12: letters a learner's keyboard may lack (á, ñ), offered as buttons under
   * a field for a typed answer in the language. Absent: none.
   */
  inputKeys?: readonly string[];
  /** Zod schemas for language-specific item `data`, keyed by item type (DR-06). */
  itemSchemas: Record<string, ZodTypeAny>;
  /**
   * FR-165 (#272): which of this language's item types count toward the neutral per-language
   * achievements (`familiar_items:<role>`, `learned_items:<role>`). An empty list: the language
   * has no such achievement (no character study, say).
   */
  achievementItemTypes: Readonly<Record<AchievementItemRole, readonly string[]>>;
  /** Normalizes a typed answer before comparison (kana folding, width, case, punctuation). */
  normalizeAnswer(text: string, context: AnswerContext): string;
  /**
   * Checks a learner's typed answer against an exercise's accept list: correct, near-miss with a
   * hint, or wrong. `testsKanji`: only the written (kanji) form of an answer is accepted.
   */
  checkAnswer(given: string, accept: readonly AnswerText[], testsKanji: boolean): CheckResult;
  /** Converts raw input for the given input mode (e.g. romaji to kana). */
  convertInput(text: string, mode: InputMode): string;
  /**
   * The tappable words and word-bank tiles of a sentence or answer text: its stored tiles,
   * unchanged. Only when none are stored, a simple fallback split (SDD section 4) whose base form
   * and reading are just the surface, so fallback tiles are never used for audio or furigana.
   */
  tokenize(input: TokenizeInput): Tile[];
  /**
   * FR-093: the item keys a run of consecutive tiles may be filed under, most likely first: one
   * tile by its base form, several (a phrase) by their surfaces joined. A key ending in `:` stands
   * for every key it starts. Empty: the run is never looked up (not text of this language).
   */
  lookupKeys(tiles: readonly Tile[]): string[];
  /**
   * FR-093 (owner decision on #76: phrases trump words): the phrases among the tiles, left to
   * right, each the longest run starting there that one of its `lookupKeys` is `known` for. A
   * single tile is never a phrase. Callers rely on this: when `known` is always false, it is asked
   * about every key any phrase of the tiles could have.
   */
  phrases(
    tiles: readonly Tile[],
    known: (key: string) => boolean,
  ): { start: number; end: number }[];
  /**
   * FR-140: reading annotations (furigana) for a sentence's stored tiles in the learner's mode.
   * `learnedKeys`: the keys of the learner's items at stage 4 or above, which `unlearned` mode
   * leaves bare.
   * Offsets are into the tiles' surfaces joined.
   */
  annotate(
    tiles: readonly Tile[],
    learnedKeys: readonly string[],
    mode: ReadingAnnotationMode,
  ): Annotation[];
  /**
   * The teaching-card fields of an item in a section at `sectionLevel` (FR-041, FR-141). Product
   * Spec section 5: `card.facet` asks for only the meaning or only the reading part of the card;
   * `card.words` are the words the card shows, which can pick the reading it shows. A sectionLevel
   * of '' is no section, as on the library pages.
   */
  teachingCard(
    item: TeachingCardItem,
    sectionLevel: string,
    card?: { facet?: TeachingCardFacet | null; words?: readonly Item[] },
  ): TeachingCardFields;
  /** Exercise generators keyed by exercise type. */
  generators: Record<string, ExerciseGenerator>;
  /**
   * FR-229 (#287): the exercise types whose questions are tied to a sentence. An answer reported
   * on one is accepted for that question by default; the others ask about the item alone.
   * Absent: none.
   */
  sentenceTypes?: readonly string[];
  /**
   * FR-229 (#303): the facet whose also-accepted answers (`alsoAccepted` in the item's data)
   * the generator of `exercise.type` appends to this exercise's accept list, tagged
   * `source: 'also'`, so an answer reported on it can be accepted for the item. Null when it
   * appends none: the answer is the written form, or depends on more than the item. Absent:
   * never.
   */
  alsoAcceptedFacet?(exercise: Exercise, itemType: string): ReviewFacet | null;
  /**
   * FR-130 (#322): the clip that says `exercise`'s answer exactly, for an exercise that did not
   * come straight from a generator (a pin, an authored one, one stored before #276); the same
   * clip its generated counterpart names. Undefined when no clip does. Absent: never.
   */
  answerClip?(exercise: Exercise, context: GeneratorContext): Exercise['answerClip'];
  /**
   * FR-110, SDD section 6: the review facets of an item type, each with the exercise types (in
   * order of preference) that review it. An item type with no facets never enters reviews.
   * Given an item, only the facets that item has (#225: a word written only in kana has no
   * reading facet); without one, every facet an item of the type can have.
   */
  reviewFacets(
    itemType: string,
    item?: Pick<Item, 'data' | 'overrides'>,
  ): Record<ReviewFacet, readonly string[]>;
  /**
   * FR-112: whether a stored exercise of one of the facet's types tests that facet of an item of
   * this type, for a review to use it (a typed answer can ask a kanji's meaning or its reading).
   * Absent: every stored exercise of the facet's types does.
   */
  testsFacet?(exercise: Exercise, itemType: string, facet: ReviewFacet): boolean;
  /**
   * FR-075, FR-092: what the library searches and filters an item by, from its merged data. The
   * API stores the result on the item at every write. Invalid data gives no terms.
   */
  libraryFields(item: { type: string; data: unknown }): LibraryFields;
  /** Folds search text so a query compares equal to the terms `libraryFields` returns. */
  searchKey(text: string): string;
  /**
   * FR-263: the word forms a dictionary search may mean, each folded by `searchKey` (Japanese:
   * "shika" is also しか). Absent: `searchKey(text)` alone.
   */
  searchForms?(text: string): string[];
  /** Text-to-speech provider, voice and which text to send (FR-136). */
  ttsVoice: TtsVoice;
  /** FR-136: the reading sent to TTS for these tiles (Japanese: readings joined, no spaces). */
  readingOf(tiles: readonly Tile[]): string;
  /**
   * FR-130, FR-136: the reading an item's server clip speaks, with the author's overrides applied
   * (Japanese: a word's kana reading, a kana's character). Null: the item has no clip.
   */
  itemReading(item: Pick<Item, 'type' | 'data' | 'overrides'>): string | null;
  /**
   * FR-130, FR-136, FR-228: the item types whose items have a server clip. Pack lint requires
   * `itemReading` to give a reading for each item of these types.
   */
  readonly voicedItemTypes: readonly string[];
  /**
   * FR-238: the Node-only analyzer adapter whose tokens `segment` and `detectGrammar` consume.
   * null: the importers' generic whitespace adapter supplies tokens (pos empty, baseForm/reading
   * null). The plugin never imports the analyzer itself.
   */
  analyzer: AnalyzerId | null;
  /** FR-235: which sentences the Tatoeba import takes. Absent: the language has no such import. */
  exampleSentences?: ExampleSentenceRules;
  /**
   * FR-238: pure function from analyzer tokens to tiles (surface, base form, reading), each marked
   * whether it counts toward the vocabulary level (FR-235).
   */
  segment(tokens: readonly AnalyzerToken[]): SegmentedTile[];
  /** DR-02: the item key of a level-list word, e.g. `ja:word:水:みず`. Never has whitespace. */
  wordKey(word: { written: string; reading: string }): string;
  /**
   * FR-235 (#147): the forms a wanted word is matched by in the sentence coverage check, from its
   * level-list entry and, when it has an item, the item's merged data (Japanese: also the other
   * spellings JMdict gives it). Absent: its written form and reading.
   */
  wantedForms?(word: { written: string; reading: string }, data?: unknown): string[];
  /**
   * FR-235 (#147): the forms a counted tile is looked up by among the wanted words' forms, most
   * likely first (Japanese: its base form, then a potential verb's dictionary verb). Absent: its
   * base form.
   */
  tileForms?(tile: Tile): string[];
  /** #290: the language's practice modes, in menu order. Absent: none. */
  practiceModes?: readonly PracticeMode[];
  /**
   * FR-273: centreline SVG paths (KanjiVG's 109 x 109 box), one per stroke in writing order, by
   * stroke key (`ru:letter:К`), for characters that have no `stroke_data` row. Set on the server's
   * plugin only, so the browser bundle does not ship them.
   */
  strokes?: Readonly<Record<string, readonly string[]>>;
  /** FR-252 (#316): the scripts the language offers character practice on, in menu order. Absent: none. */
  characterPractice?: readonly CharacterPracticeScript[];
  /**
   * FR-248: a character component's (a `libraryFields` radical's) name and meaning, shown as
   * given, e.g. { name: 'さんずい', meaning: 'water' }. Absent or undefined: the component alone.
   */
  componentInfo?(component: string): { name: string; meaning: string } | undefined;
  /** FR-236: keys of the given grammar points whose detection patterns match the tokens. */
  detectGrammar(
    tokens: readonly AnalyzerToken[],
    points: readonly GrammarPointPatterns[],
  ): string[];
}

/** Thrown when no language plugin is registered under a code. */
export class UnknownLanguagePluginError extends Error {
  constructor(readonly code: string) {
    super(`No language plugin is registered for "${code}"`);
    this.name = 'UnknownLanguagePluginError';
  }
}

/** Thrown when two plugins are registered under the same code. */
export class DuplicateLanguagePluginError extends Error {
  constructor(readonly code: string) {
    super(`A language plugin is already registered for "${code}"`);
    this.name = 'DuplicateLanguagePluginError';
  }
}

/** The one map of language plugins, keyed by language code (SDD section 4). */
export interface LanguagePluginRegistry {
  /** The plugin registered under `code`; throws UnknownLanguagePluginError if there is none. */
  get(code: string): LanguagePlugin;
  /** The plugin a course names in its `plugin` field. */
  forCourse(course: Pick<Course, 'plugin'>): LanguagePlugin;
  has(code: string): boolean;
  /** Registered codes, in registration order. */
  codes(): string[];
}

/**
 * Builds the registry from the plugins an app ships. Apps own the list (packages never depend on
 * each other's plugins), so adding a language is one entry there (FR-242).
 */
export function createLanguagePluginRegistry(
  plugins: readonly LanguagePlugin[],
): LanguagePluginRegistry {
  const byCode = new Map<string, LanguagePlugin>();
  for (const plugin of plugins) {
    if (byCode.has(plugin.code)) throw new DuplicateLanguagePluginError(plugin.code);
    byCode.set(plugin.code, plugin);
  }
  const get = (code: string): LanguagePlugin => {
    const plugin = byCode.get(code);
    if (!plugin) throw new UnknownLanguagePluginError(code);
    return plugin;
  };
  return {
    get,
    forCourse: (course) => get(course.plugin),
    has: (code) => byCode.has(code),
    codes: () => [...byCode.keys()],
  };
}
