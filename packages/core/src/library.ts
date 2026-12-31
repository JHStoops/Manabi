import { z } from 'zod';
import { pageSchema, paginationQuerySchema } from './pagination';
import {
  idSchema,
  jsonObjectSchema,
  levelCodeSchema,
  nonEmptyTextSchema,
  stableKeySchema,
  timestampSchema,
  typeIdSchema,
} from './primitives';
import { stageSchema } from './progress';
import { itemLinkKindSchema, itemSchema } from './content';
import { sentenceCreditSchema, tileSchema } from './sentence';

/** Library: item lists and item detail (FR-075, FR-092, FR-102; SDD section 8). */

/** FR-076: longest private note, in characters. */
export const MAX_NOTE_LENGTH = 2000;

/** Stage bands of the library's stage filter, named as in the ladder (Product Spec section 7). */
export const STAGE_BANDS = {
  not_started: null,
  learning: [1, 3],
  familiar: [4, 5],
  strong: [6, 6],
  mastered: [7, 7],
  retired: [8, 8],
} as const;
export const stageBandSchema = z.enum(
  Object.keys(STAGE_BANDS) as [keyof typeof STAGE_BANDS, ...(keyof typeof STAGE_BANDS)[]],
);
export type StageBand = z.infer<typeof stageBandSchema>;

/** `GET /items`: filters and search over one course's items. */
export const libraryItemsQuerySchema = paginationQuerySchema.extend({
  courseId: z.coerce.number().int().positive(),
  type: typeIdSchema.optional(),
  level: levelCodeSchema.optional(),
  strokeCount: z.coerce.number().int().min(1).max(100).optional(),
  radical: z.string().min(1).max(8).optional(),
  stage: stageBandSchema.optional(),
  /** Character, meaning, reading or pattern; folded by the course plugin's `searchKey`. */
  q: z.string().trim().min(1).max(100).optional(),
});
export type LibraryItemsQuery = z.infer<typeof libraryItemsQuerySchema>;

/** `GET /items/learned`: the keys of the caller's learned kanji (stage 4 or above) in one course. */
export const learnedItemsQuerySchema = z.object({ courseId: z.coerce.number().int().positive() });
export const learnedItemsSchema = z.object({ keys: z.array(stableKeySchema) });
export type LearnedItems = z.infer<typeof learnedItemsSchema>;

/** An item as a library tile shows it. */
export const libraryItemSchema = z.object({
  id: idSchema,
  key: stableKeySchema,
  type: typeIdSchema,
  levelCode: levelCodeSchema.nullable(),
  /** Imported data with author overrides applied (DR-09). */
  data: jsonObjectSchema,
  /** FR-102: the learner's lowest facet stage; null when the item is not started. */
  stage: stageSchema.nullable(),
});
export type LibraryItem = z.infer<typeof libraryItemSchema>;

export const libraryItemPageSchema = pageSchema(libraryItemSchema);
export type LibraryItemPage = z.infer<typeof libraryItemPageSchema>;

export const libraryItemKeyParamsSchema = z.object({ key: stableKeySchema });

/** An example sentence with its tiles (shared by an item's page and a dictionary entry's). */
export const exampleSentenceSchema = z.object({
  id: idSchema,
  text: z.string(),
  translation: z.string(),
  tokens: z.array(tileSchema),
  /** FR-239: null for an authored sentence. */
  credit: sentenceCreditSchema.nullable(),
});

/** `GET /items/:key`: the item, the learner's facets, linked items and example sentences. */
export const libraryItemDetailSchema = libraryItemSchema.extend({
  /** FR-094: a published lesson teaches the item, so it has a drill. */
  taught: z.boolean(),
  /** FR-076: the requesting learner's private note; null when none. */
  note: z.string().nullable(),
  facets: z.array(
    z.object({ facet: typeIdSchema, stage: stageSchema, dueAt: timestampSchema.nullable() }),
  ),
  /** `outgoing`: this item links to it (a word's kanji); `incoming`: it links here. */
  links: z.array(
    z.object({
      kind: itemLinkKindSchema,
      direction: z.enum(['outgoing', 'incoming']),
      item: libraryItemSchema,
    }),
  ),
  /** Up to 5 sentences using the item or a word that contains it; reviewed first, then shortest. */
  sentences: z.array(exampleSentenceSchema),
});
export type LibraryItemDetail = z.infer<typeof libraryItemDetailSchema>;

/** FR-076: `PUT /items/:key/note` body; a blank body clears the note. */
export const itemNoteRequestSchema = z
  .object({ body: z.string().trim().max(MAX_NOTE_LENGTH) })
  .strict();
export type ItemNoteRequest = z.infer<typeof itemNoteRequestSchema>;

/** FR-076: the note as saved; null once cleared. */
export const itemNoteSchema = z.object({ note: z.string().nullable() });
export type ItemNote = z.infer<typeof itemNoteSchema>;

/** NFR-13: a tile as a learner may send it: a word, never an endless text. */
const wordText = nonEmptyTextSchema.max(200);
const wordTileSchema = tileSchema.extend({ surface: wordText, base: wordText, reading: wordText });

/**
 * FR-093, DR-12: `POST /define` body: a text's tiles (stored, or one tile for a single item) in a
 * course language's plugin, looked up once per text when a learner first taps it.
 */
export const defineRequestSchema = z
  .object({ plugin: z.string().min(1).max(50), tiles: z.array(wordTileSchema).min(1).max(100) })
  .strict();
export type DefineRequest = z.infer<typeof defineRequestSchema>;

/**
 * FR-093: each tile's item (its linked item, else a word filed under its `lookupKeys`), or null
 * when none is known; and the text's phrases (owner decision on #76: phrases trump words).
 */
export const defineResultSchema = z.object({
  tiles: z.array(itemSchema.nullable()),
  phrases: z.array(
    z.object({ start: z.number().int().min(0), end: z.number().int().min(2), item: itemSchema }),
  ),
});
export type DefineResult = z.infer<typeof defineResultSchema>;
