import { z } from 'zod';
import {
  LESSON_MAX_ROUNDS,
  LESSON_MIN_ROUNDS,
  ROUND_LESSON_TYPES,
  lessonTypeSchema,
} from './content';
import {
  jsonObjectSchema,
  langCodeSchema,
  levelCodeSchema,
  nonEmptyTextSchema,
  pluginIdSchema,
  publishStatusSchema,
  stableKeySchema,
  typeIdSchema,
  webUrlSchema,
} from './primitives';
import { reviewStatusSchema, sentenceAttributionSchema } from './sentence';

/**
 * Content pack files (SDD section 4, FR-227). Everything is addressed by stable key (DR-02);
 * import resolves keys to row ids and export writes them back. Levels and sections are plain
 * data in course.yaml (FR-244).
 */

/** `course.yaml`: the course and its sections, in path order. */
export const packCourseSchema = z
  .object({
    key: stableKeySchema,
    targetLang: langCodeSchema,
    baseLang: langCodeSchema,
    plugin: pluginIdSchema,
    title: nonEmptyTextSchema,
    status: publishStatusSchema.default('draft'),
    sections: z.array(
      z
        .object({ key: stableKeySchema, title: nonEmptyTextSchema, level: levelCodeSchema })
        .strict(),
    ),
    /** FR-245: the course's topics, in grid order; word items name them in `topics`. */
    topics: z
      .array(
        z
          .object({ key: stableKeySchema, title: nonEmptyTextSchema, icon: nonEmptyTextSchema })
          .strict(),
      )
      // Optional, so exports leave it out of courses that have none.
      .optional(),
  })
  .strict();
export type PackCourse = z.infer<typeof packCourseSchema>;

/**
 * An authored exercise in a unit file (DR-12, FR-238). `key` is unique within its lesson.
 * `payload` is the exercise type's payload with each item named by key (`item: <key>`) where the
 * stored payload has `itemId`; answer text may leave out its `tiles`, which import segments.
 * The type's payload schema validates it once keys and tiles are filled in.
 */
export const packExerciseSchema = z
  .object({ key: stableKeySchema, type: typeIdSchema, payload: jsonObjectSchema })
  .strict();
export type PackExercise = z.infer<typeof packExerciseSchema>;

/**
 * One lesson inside a unit file. `items` are the keys of the new items it teaches, in order;
 * `refresherItems` the keys of items taught in earlier lessons it re-presents on refresher cards
 * (FR-041, #270), in order; `exercises` its authored exercises, in order.
 */
export const packLessonSchema = z
  .object({
    key: stableKeySchema,
    type: lessonTypeSchema,
    title: nonEmptyTextSchema,
    status: publishStatusSchema.default('draft'),
    items: z.array(stableKeySchema).default([]),
    // Optional, so exports leave it out of lessons that have none.
    refresherItems: z
      .array(stableKeySchema)
      .refine((keys) => new Set(keys).size === keys.length, 'Each item once')
      .optional(),
    /** FR-257: only for vocabulary, kanji and grammar lessons; `defaultLessonRounds` without it. */
    rounds: z.number().int().min(LESSON_MIN_ROUNDS).max(LESSON_MAX_ROUNDS).optional(),
    exercises: z.array(packExerciseSchema).default([]),
  })
  .strict()
  .refine((l) => l.rounds === undefined || ROUND_LESSON_TYPES.includes(l.type), {
    message: 'Only vocabulary, kanji and grammar lessons have rounds',
    path: ['rounds'],
  });
export type PackLesson = z.infer<typeof packLessonSchema>;

/** `units/<nn>-<slug>.yaml`. Files sort into path order; `section` is a section key. */
export const packUnitSchema = z
  .object({
    key: stableKeySchema,
    section: stableKeySchema,
    title: nonEmptyTextSchema,
    status: publishStatusSchema.default('draft'),
    lessons: z.array(packLessonSchema),
  })
  .strict();
export type PackUnit = z.infer<typeof packUnitSchema>;

/**
 * One entry of `items/<type>.yaml`. An authored item gives its `data` (validated by the plugin's
 * item schema, DR-06). An item from a dataset importer gives only `overrides` (DR-09).
 */
export const packItemSchema = z
  .object({
    key: stableKeySchema,
    type: typeIdSchema,
    level: levelCodeSchema.nullable().default(null),
    data: jsonObjectSchema.optional(),
    overrides: jsonObjectSchema.default({}),
    /** FR-245: keys of the course topics the item belongs to (course.yaml `topics`). */
    topics: z
      .array(stableKeySchema)
      .refine((keys) => new Set(keys).size === keys.length, 'Each topic once')
      .optional(),
  })
  .strict()
  .refine((item) => item.data !== undefined || item.level === null, {
    message: 'Only an authored item (one with data) sets a level',
    path: ['level'],
  });
export type PackItem = z.infer<typeof packItemSchema>;
export const packItemsFileSchema = z.array(packItemSchema);

/**
 * Front matter of `grammar/<slug>.md`, one authored item of type `grammar`. The envelope fields
 * are listed here; every other field is the item's `data`, and the Markdown body is stored as
 * `data.explanation`. A stub has no body.
 */
export const packGrammarFrontMatterSchema = z
  .object({
    key: stableKeySchema,
    level: levelCodeSchema.nullable().default(null),
    /** Keys of related grammar points (`item_links` of kind `related`). */
    related: z.array(stableKeySchema).default([]),
    overrides: jsonObjectSchema.default({}),
    /** FR-245: topic keys, as on `items/<type>.yaml` entries. */
    topics: z
      .array(stableKeySchema)
      .refine((keys) => new Set(keys).size === keys.length, 'Each topic once')
      .optional(),
  })
  .passthrough();
export type PackGrammarFrontMatter = z.infer<typeof packGrammarFrontMatterSchema>;

/** DR-12 tile in a pack file: the stored tile shape with the item named by key, not id. */
export const packTileSchema = z
  .object({
    surface: nonEmptyTextSchema,
    base: nonEmptyTextSchema,
    reading: nonEmptyTextSchema,
    item: stableKeySchema.optional(),
    /** Part of the highlighted grammar pattern (see `tileSchema`). */
    pattern: z.literal(true).optional(),
  })
  .strict();
export type PackTile = z.infer<typeof packTileSchema>;

/** One entry of `sentences.yaml` (DR-11, DR-12, DR-13). */
export const packSentenceSchema = z
  .object({
    text: nonEmptyTextSchema,
    translation: nonEmptyTextSchema,
    tiles: z.array(packTileSchema),
    reviewStatus: reviewStatusSchema.default('unreviewed'),
    grammar: z.array(stableKeySchema).default([]),
    vocabLevel: levelCodeSchema.nullable().default(null),
    grammarLevel: levelCodeSchema.nullable().default(null),
    challengeOverride: z.boolean().nullable().default(null),
    source: nonEmptyTextSchema.nullable().default(null),
    sourceId: nonEmptyTextSchema.nullable().default(null),
    attribution: sentenceAttributionSchema.nullable().default(null),
    edited: z.boolean().default(false),
    translationEdited: z.boolean().default(false),
    tokensEdited: z.boolean().default(false),
  })
  .strict()
  .refine((s) => (s.source === null) === (s.sourceId === null), {
    message: 'source and sourceId are set together',
    path: ['sourceId'],
  })
  .refine((s) => s.source === null || s.attribution !== null, {
    message: 'An imported sentence needs attribution',
    path: ['attribution'],
  });
export type PackSentence = z.infer<typeof packSentenceSchema>;
export const packSentencesFileSchema = z.array(packSentenceSchema);

/** FR-237: `lists/blocked-words.yaml`, the blocklist of the course's target language. */
export const packBlockedWordsFileSchema = z.array(nonEmptyTextSchema);
/**
 * One entry of `lists/supplementary-words.yaml` (FR-234): a common word the level lists lack,
 * treated as a level-list word at `level`. A kana-only word has its reading as `written`.
 */
export const packSupplementaryWordSchema = z
  .object({
    level: levelCodeSchema,
    written: nonEmptyTextSchema,
    reading: nonEmptyTextSchema,
    note: nonEmptyTextSchema.optional(),
  })
  .strict();
export type PackSupplementaryWord = z.infer<typeof packSupplementaryWordSchema>;
export const packSupplementaryWordsFileSchema = z.array(packSupplementaryWordSchema);

/** FR-253: the most comprehension questions a story has (they make one session). */
export const STORY_MAX_QUESTIONS = 5;

/** FR-253: one sentence of a story file: tiles as in `sentences.yaml` (DR-12), authored only. */
export const packStorySentenceSchema = z
  .object({
    text: nonEmptyTextSchema,
    translation: nonEmptyTextSchema,
    tiles: z.array(packTileSchema).min(1),
    grammar: z.array(stableKeySchema).default([]),
  })
  .strict();
export type PackStorySentence = z.infer<typeof packStorySentenceSchema>;

/**
 * FR-253: a comprehension question: the right answer and 3 wrong ones, which a story session
 * shuffles into a choice exercise (EX-01).
 */
export const packStoryQuestionSchema = z
  .object({
    prompt: nonEmptyTextSchema,
    answer: nonEmptyTextSchema,
    wrong: z.array(nonEmptyTextSchema).length(3),
  })
  .strict()
  .refine((q) => new Set([q.answer, ...q.wrong]).size === 4, {
    message: 'The answer and the wrong options must be distinct',
    path: ['wrong'],
  });
export type PackStoryQuestion = z.infer<typeof packStoryQuestionSchema>;

/** FR-253, FR-230: where a story comes from and its licence, for the About page. */
export const storyCreditSchema = z
  .object({
    source: nonEmptyTextSchema,
    licence: nonEmptyTextSchema,
    url: webUrlSchema.optional(),
  })
  .strict();
export type StoryCredit = z.infer<typeof storyCreditSchema>;

/**
 * FR-253: `stories/<slug>.yaml`, one graded story. Nothing is locked: `recommendedFrom` is the
 * key of the unit after which the story fits, used for the beyond notice, the story's level (its
 * section's) and list order. `paragraphs` are lists of sentences, in reading order.
 */
export const packStorySchema = z
  .object({
    key: stableKeySchema,
    title: nonEmptyTextSchema,
    /** Shown beside the title (an emoji in the ja-en pack). */
    icon: nonEmptyTextSchema.optional(),
    recommendedFrom: stableKeySchema,
    credit: storyCreditSchema,
    paragraphs: z.array(z.array(packStorySentenceSchema).min(1)).min(1),
    questions: z.array(packStoryQuestionSchema).max(STORY_MAX_QUESTIONS).default([]),
  })
  .strict();
export type PackStory = z.infer<typeof packStorySchema>;

/** A whole pack in memory, as read from (or written to) a pack directory. */
export interface ContentPack {
  course: PackCourse;
  /** In path order. */
  units: PackUnit[];
  /** Entries of items/*.yaml plus the grammar points, each as an authored item. */
  items: (PackItem & { related?: string[] })[];
  sentences: PackSentence[];
  /** FR-237: `lists/blocked-words.yaml`; empty when the file is missing. */
  blockedWords: string[];
  supplementaryWords: PackSupplementaryWord[];
  /** FR-253: `stories/*.yaml`, in file order; absent or empty when the pack has none. */
  stories?: PackStory[];
}

/** A pack that cannot be read or imported. Each problem names its file or key, and a path. */
export class ContentPackError extends Error {
  constructor(readonly problems: string[]) {
    super(problems.join('\n'));
    this.name = 'ContentPackError';
  }
}
