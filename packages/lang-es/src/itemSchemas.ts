import { LONG_TEXT, z } from '@manabi/core';
import { normalizeAnswer } from './answer';

// DR-06: Spanish item `data` schemas, keyed by item type. The item envelope is language-neutral
// and lives in @manabi/core; these are the fields inside `items.data`.

const text = z.string().min(1);

/** A word's parts of speech, as learners read them; also the first tag of a lexicon token. */
export const PARTS_OF_SPEECH = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'determiner',
  'preposition',
  'conjunction',
  'number',
  'interjection',
  'phrase',
] as const;

/** FR-229 (#303): answers also accepted when the meaning is typed; never prompts or options. */
const answers = z
  .array(z.string().regex(/^\S(.*\S)?$/su, 'No spaces around the answer'))
  .optional();

/** A word or phrase and its senses, primary first. */
export const wordDataSchema = z
  .object({
    written: text,
    /** A noun's gender: `mf` for one word used for both (el estudiante, la estudiante). */
    gender: z.enum(['m', 'f', 'mf']).optional(),
    /** The feminine form of a noun or adjective that has one: gata for gato, roja for rojo. */
    feminine: text.optional(),
    /** The plural, when there is one: luces for luz. A noun used only in the plural has none. */
    plural: text.optional(),
    /** True for a noun used only in the plural: las vacaciones. */
    pluralOnly: z.literal(true).optional(),
    /** Other spellings of the same word: vídeo for video. */
    spellings: z.array(text).optional(),
    senses: z
      .array(
        z
          .object({
            partsOfSpeech: z.array(z.enum(PARTS_OF_SPEECH)).default([]),
            meanings: z.array(text).min(1),
          })
          .strict(),
      )
      .min(1),
    alsoAccepted: z.object({ meaning: answers }).strict().optional(),
  })
  .strict()
  .superRefine((word, ctx) => {
    const fold = (answer: string) => normalizeAnswer(answer, {});
    const seen = new Set(word.senses.flatMap((s) => s.meanings).map(fold));
    word.alsoAccepted?.meaning?.forEach((answer, i) => {
      if (seen.has(fold(answer))) {
        ctx.addIssue({
          code: 'custom',
          message: 'Already accepted',
          path: ['alsoAccepted', 'meaning', i],
        });
      }
      seen.add(fold(answer));
    });
  });
export type WordData = z.infer<typeof wordDataSchema>;

/** One formation row: a word type, its form and a worked example (Product Spec section 6). */
export const formationRowSchema = z.object({ wordType: text, form: text, example: text }).strict();

/**
 * FR-236: one detection pattern, a run of consecutive words. Each matcher names the word's
 * surface (lower case), base form and/or leading tags, e.g. `[{ base: ir }, { surface: a }, { pos:
 * [verb, infinitive] }]`. The tags are listed in packages/importers/data/wiktionary-es/README.md.
 */
export const detectionPatternSchema = z
  .array(
    z
      .object({
        surface: text.optional(),
        base: text.optional(),
        pos: z.array(text).min(1).optional(),
      })
      .strict()
      .refine((m) => m.surface ?? m.base ?? m.pos, 'Name a surface, a base or a part of speech'),
  )
  .min(1);

/** A grammar point; only `pattern` is required until its page is written (SDD section 4). */
export const grammarDataSchema = z
  .object({
    pattern: text,
    meaning: text.optional(),
    themes: z.array(text).default([]),
    formation: z.array(formationRowSchema).default([]),
    explanation: text.describe(LONG_TEXT).optional(),
    detection: z.array(detectionPatternSchema).default([]),
  })
  .strict();
export type GrammarData = z.infer<typeof grammarDataSchema>;

export const itemSchemas = { word: wordDataSchema, grammar: grammarDataSchema };
