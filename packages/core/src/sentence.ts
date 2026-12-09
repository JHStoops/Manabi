import { z } from 'zod';
import {
  idSchema,
  levelCodeSchema,
  nonEmptyTextSchema,
  stableKeySchema,
  timestampSchema,
  webUrlSchema,
} from './primitives';

/**
 * DR-12: one stored tile. Sentences keep their tiles in `sentences.tokens`, and authored exercise
 * answer text keeps them, in this same shape, inside the exercise payload. `itemId` links the
 * tile to a course item where one is known. Punctuation is not a tile, so every field is
 * non-empty. `pattern`: the tile is part of the grammar pattern a grammar page highlights in
 * the sentence (FR-222; owner decision on #62: one highlight per sentence, kept on the tiles).
 */
export const tileSchema = z
  .object({
    surface: nonEmptyTextSchema,
    base: nonEmptyTextSchema,
    reading: nonEmptyTextSchema,
    itemId: idSchema.nullable().optional(),
    pattern: z.literal(true).optional(),
  })
  .strict();
export type Tile = z.infer<typeof tileSchema>;

/**
 * DR-12: authored answer text together with its tiles, as stored in an exercise payload.
 * `source: 'report'` marks an answer added by accepting an answer report (FR-229): a content
 * pack re-import keeps such an answer when the pack lacks it, and drops any other stored answer
 * the pack no longer lists (FR-227). `source: 'also'` marks an answer a generator took from the
 * item's also-accepted answers (FR-229, #303); the feedback shows the taught answer for it.
 */
export const answerTextSchema = z
  .object({
    text: nonEmptyTextSchema,
    tiles: z.array(tileSchema),
    // A union of literals, not an enum: the exercise form shows a lone marker as a checkbox.
    source: z.union([z.literal('report'), z.literal('also')]).optional(),
  })
  .strict();
export type AnswerText = z.infer<typeof answerTextSchema>;

/** Every accepted answer of a typed exercise, each with its tiles. Authors extend it (FR-229). */
export const acceptListSchema = z.array(answerTextSchema).min(1);
export type AcceptList = z.infer<typeof acceptListSchema>;

/**
 * FR-143: the payload fields `LanguagePlugin.checkAnswer` reads from a typed exercise. Payload
 * schemas of typed exercise types include these. `testsKanji`: only the written (kanji) form of an
 * answer is accepted, not its kana spelling.
 */
export const answerCheckPayloadSchema = z.object({
  accept: acceptListSchema,
  testsKanji: z.boolean().optional(),
});
export type AnswerCheckPayload = z.infer<typeof answerCheckPayloadSchema>;

/** DR-12: sentence review status. */
export const reviewStatusSchema = z.enum(['unreviewed', 'flagged', 'reviewed']);
export type ReviewStatus = z.infer<typeof reviewStatusSchema>;

/** DR-11: attribution for one side (sentence or translation) of an imported pair. */
export const attributionPartSchema = z
  .object({
    sourceId: nonEmptyTextSchema,
    /** The contributor's username in the source dataset, or null when it has none. */
    owner: nonEmptyTextSchema.nullable(),
    /**
     * The source sentence's page. Null only where migration 0026 removed a URL that was not
     * http(s) (#357); the credit is then shown without a link.
     */
    url: webUrlSchema.nullable(),
    licence: nonEmptyTextSchema,
    datasetVersion: nonEmptyTextSchema,
  })
  .strict();
export type AttributionPart = z.infer<typeof attributionPartSchema>;

/**
 * DR-11: the `sentences.attribution` JSONB, kept separately for the sentence and translation.
 * `otherTranslationIds`: the source's other direct translations, for the author to choose from.
 */
export const sentenceAttributionSchema = z
  .object({
    sentence: attributionPartSchema,
    translation: attributionPartSchema,
    otherTranslationIds: z.array(nonEmptyTextSchema).optional(),
  })
  .strict();
export type SentenceAttribution = z.infer<typeof sentenceAttributionSchema>;

/**
 * FR-239: what a learner sees credited next to an imported sentence and its translation: the
 * source (`sentences.source`), its DR-11 attribution and whether Manabi edited each side.
 */
export const sentenceCreditSchema = z.object({
  source: nonEmptyTextSchema,
  attribution: sentenceAttributionSchema,
  edited: z.boolean(),
  translationEdited: z.boolean(),
});
export type SentenceCredit = z.infer<typeof sentenceCreditSchema>;

/**
 * A sentence (DR-11, DR-12, DR-13). `grammar` lists the keys of grammar points detected at
 * import. `vocabLevelCode` is the highest level among its content words and `grammarLevelCode`
 * the highest among its detected grammar points; either is null when there is none.
 * `challengeOverride` is null when the challenge status is derived from the two levels.
 */
export const sentenceSchema = z
  .object({
    id: idSchema,
    courseId: idSchema,
    text: nonEmptyTextSchema,
    tokens: z.array(tileSchema),
    translation: nonEmptyTextSchema,
    source: nonEmptyTextSchema.nullable(),
    sourceId: nonEmptyTextSchema.nullable(),
    attribution: sentenceAttributionSchema.nullable(),
    reviewStatus: reviewStatusSchema,
    grammar: z.array(stableKeySchema),
    vocabLevelCode: levelCodeSchema.nullable(),
    grammarLevelCode: levelCodeSchema.nullable(),
    challengeOverride: z.boolean().nullable(),
    edited: z.boolean(),
    translationEdited: z.boolean(),
    tokensEdited: z.boolean(),
    archivedAt: timestampSchema.nullable(),
  })
  .refine((s) => (s.source === null) === (s.sourceId === null), {
    message: 'source and sourceId are set together',
    path: ['sourceId'],
  })
  .refine((s) => s.source === null || s.attribution !== null, {
    message: 'An imported sentence needs attribution',
    path: ['attribution'],
  });
export type Sentence = z.infer<typeof sentenceSchema>;
