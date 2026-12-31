import { z } from 'zod';
import { exampleSentenceSchema } from './library';
import { paginationQuerySchema, pageSchema } from './pagination';
import { idSchema, levelCodeSchema, nonEmptyTextSchema, stableKeySchema } from './primitives';

/**
 * The full dictionary (FR-263, FR-264, #517): every entry of the course's dictionary dataset, for
 * looking words up. Reference data: entries are never taught or reviewed.
 */

/** What `dictionary_entries.data` holds. */
export const dictionaryDataSchema = z.object({
  /** The entry's other spellings and readings, without its `written` and `reading`. */
  spellings: z.array(nonEmptyTextSchema),
  readings: z.array(nonEmptyTextSchema),
  senses: z
    .array(
      z.object({
        partsOfSpeech: z.array(z.string()),
        meanings: z.array(nonEmptyTextSchema).min(1),
        /** The dataset marks the sense as vulgar or derogatory. */
        crude: z.literal(true).optional(),
      }),
    )
    .min(1),
});
export type DictionaryData = z.infer<typeof dictionaryDataSchema>;

/** `GET /dictionary`: a search (`q`) or the words written with one character; exactly one. */
export const dictionaryQuerySchema = paginationQuerySchema
  .extend({
    courseId: z.coerce.number().int().positive(),
    /** A word, reading or meaning; folded by the course plugin. */
    q: z.string().trim().min(1).max(100).optional(),
    character: z.string().min(1).max(2).optional(),
    /** `common`: the dataset's common words and the course's own words only. */
    words: z.enum(['common', 'all']).default('common'),
  })
  .refine((query) => (query.q === undefined) !== (query.character === undefined), {
    message: 'Give either q or character',
  });
export type DictionaryQuery = z.infer<typeof dictionaryQuerySchema>;

export const dictionaryEntrySchema = dictionaryDataSchema.extend({
  id: idSchema,
  /** The dataset's own id (JMdict ent_seq): stable across imports, unlike `id`. */
  sourceId: nonEmptyTextSchema,
  written: nonEmptyTextSchema,
  reading: nonEmptyTextSchema,
  common: z.boolean(),
  /** The course word this entry stands for, with its level; null when the course has none. */
  item: z
    .object({ id: idSchema, key: stableKeySchema, levelCode: levelCodeSchema.nullable() })
    .nullable(),
});
export type DictionaryEntry = z.infer<typeof dictionaryEntrySchema>;

export const dictionaryPageSchema = pageSchema(dictionaryEntrySchema);
export type DictionaryPage = z.infer<typeof dictionaryPageSchema>;

/** `GET /dictionary/entries/:sourceId`. */
export const dictionaryEntryParamsSchema = z.object({ sourceId: z.string().min(1).max(64) });
export const dictionaryEntryQuerySchema = z.object({
  courseId: z.coerce.number().int().positive(),
});

/** The entry with all its senses, and up to 5 sentences of the course that use it. */
export const dictionaryEntryDetailSchema = z.object({
  entry: dictionaryEntrySchema,
  sentences: z.array(exampleSentenceSchema),
});
export type DictionaryEntryDetail = z.infer<typeof dictionaryEntryDetailSchema>;
