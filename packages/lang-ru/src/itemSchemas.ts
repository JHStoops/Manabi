import { LONG_TEXT, z } from '@manabi/core';
import { normalizeEnglish } from './answer';
import { withoutStress } from './stress';

// DR-06: Russian item `data` schemas, keyed by item type. The item envelope is language-neutral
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
  'particle',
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
    /** The word with its stress marked; absent where there is nothing to mark (дом, ёлка). */
    stressed: text.optional(),
    /** A noun's gender: `mf` for one word used for both (колле́га). */
    gender: z.enum(['m', 'f', 'n', 'mf']).optional(),
    /** A person or an animal: its accusative is like its genitive. */
    animate: z.literal(true).optional(),
    /** A noun used only in the plural: очки́. */
    pluralOnly: z.literal(true).optional(),
    /** A noun that never changes: метро́. */
    indeclinable: z.literal(true).optional(),
    aspect: z.enum(['imperfective', 'perfective', 'both']).optional(),
    /** A verb's partners of the other aspect, with their stress: сказа́ть for говори́ть. */
    partners: z.array(text).optional(),
    /**
     * The forms of the main part of speech, with stress and "" for one it lacks. A noun: 6 cases
     * singular, then plural. A verb: 6 persons (present, or the future of a perfective one), past
     * m, f, n, p, imperative s, p. An adjective: nominative m, f, n, p, short m, f, n, p,
     * comparative.
     */
    forms: z.array(z.string()).optional(),
    /** Other spellings of the same word: ноль, нуль. */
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
    if (word.stressed && withoutStress(word.stressed) !== word.written) {
      ctx.addIssue({ code: 'custom', message: 'Not the same word', path: ['stressed'] });
    }
    const seen = new Set(word.senses.flatMap((s) => s.meanings).map(normalizeEnglish));
    word.alsoAccepted?.meaning?.forEach((answer, i) => {
      if (seen.has(normalizeEnglish(answer))) {
        ctx.addIssue({
          code: 'custom',
          message: 'Already accepted',
          path: ['alsoAccepted', 'meaning', i],
        });
      }
      seen.add(normalizeEnglish(answer));
    });
  });
export type WordData = z.infer<typeof wordDataSchema>;

/** One formation row: a word type, its form and a worked example (Product Spec section 6). */
export const formationRowSchema = z.object({ wordType: text, form: text, example: text }).strict();

/**
 * FR-236: one detection pattern, a run of consecutive words. Each matcher names the word's surface
 * (lower case), base form and/or leading tags, e.g. `[{ base: у }, { pos: [pronoun, genitive] }]`.
 * The tags are listed in packages/importers/data/wiktionary-ru/README.md.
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
