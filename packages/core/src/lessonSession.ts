import { z } from 'zod';
import { unlockedAchievementsSchema } from './achievements';
import type { LessonType } from './content';
import { itemSchema, lessonTypeSchema } from './content';
import { completionResponseSchema } from './exerciseRegistry';
import { DICTATION_TYPE } from './exercises/dictation';
import { LISTEN_CHOOSE_TYPE } from './exercises/listen_choose';
import { sentenceCreditSchema, tileSchema } from './sentence';
import {
  idParamSchema,
  idSchema,
  jsonObjectSchema,
  nonEmptyTextSchema,
  timestampSchema,
  typeIdSchema,
} from './primitives';

/** Lesson sessions (`POST /lessons/:id/sessions`; FR-041, FR-050, SDD section 6). */

/** FR-041: a lesson session holds 10 to 15 exercises. */
export const LESSON_MIN_EXERCISES = 10;
export const LESSON_MAX_EXERCISES = 15;

/**
 * SDD section 6: the exercise types generators fill a lesson with, in turn, per lesson type.
 * FR-049: kana, vocabulary, kanji and listening lessons are generated; unit review lessons use
 * their stored exercises. FR-091 (#291): a grammar lesson's stored exercises come first; the
 * plugin may add recognition (EX-01) and fill the blank (EX-05) for its grammar points (Japanese:
 * particle points only). Types the course's plugin has no generator for are skipped. The ids are
 * the exercise registry's type ids (EX-01 to EX-04, issues #32 to #34).
 */
export const lessonRecipes: Readonly<Record<LessonType, readonly string[]>> = {
  kana: ['choice', 'typed_answer', 'match_pairs'],
  vocabulary: ['choice', 'word_bank', 'typed_answer', 'match_pairs'],
  kanji: [
    'stroke_trace',
    'choice',
    'typed_answer',
    'reading_in_context',
    'match_pairs',
    'draw_memory',
  ],
  // FR-040, FR-045: audio only, over taught words (owner decision on #68).
  listening: [LISTEN_CHOOSE_TYPE, DICTATION_TYPE],
  grammar: ['choice', 'fill_blank'],
  unit_review: [],
};

/**
 * One step of a lesson flow: an exercise type, the facet it tests (passed to the generator as
 * `GeneratorContext.facet`) and what it is made for: the lesson's new items, or the taught items
 * that contain them (item links of kind `contains`, such as words that use a kanji). `everyItem`
 * steps are made for every new item.
 */
export interface LessonFlowStep {
  type: string;
  facet?: string;
  targets?: 'new' | 'containing';
  everyItem?: boolean;
  /** An `everyItem` step that comes after one exercise of each facet when the session is short. */
  optional?: boolean;
}

/**
 * Product Spec section 5: what a teaching card teaches. A kanji gets a `meaning` card first and a
 * `reading` card after its meaning exercises; other items get one card (no facet) with both.
 */
export const teachingCardFacetSchema = z.enum(['meaning', 'reading']);
export type TeachingCardFacet = z.infer<typeof teachingCardFacetSchema>;

/**
 * A lesson flow step that shows a teaching card of this facet for each new item (#237), at its
 * place among the exercises, instead of making exercises.
 */
export interface LessonFlowCard {
  card: TeachingCardFacet;
}

/** One entry of a lesson flow: exercises, or the teaching cards shown before the next ones. */
export type LessonFlowEntry = LessonFlowStep | LessonFlowCard;

export const isFlowCard = (entry: LessonFlowEntry): entry is LessonFlowCard => 'card' in entry;

/**
 * Product Spec section 5 (Kanji lesson flow), FR-040, FR-049: a kanji lesson in this order: the
 * meaning card (kanji, meaning, stroke animation); stroke trace (EX-11); meaning (EX-01, EX-04);
 * the reading card (main reading, 1 to 3 words that use it); reading (EX-09, EX-04); words that
 * use the kanji (EX-01, EX-02); and draw from memory (EX-12) for every kanji before the lesson ends.
 * A session holds at most 15, so when there are too many kanji the trace and the word exercises
 * give way first: every kanji keeps its draw from memory and one meaning and one reading exercise
 * (owner decision on #53).
 */
export const KANJI_LESSON_FLOW: readonly LessonFlowEntry[] = [
  { card: 'meaning' },
  { type: 'stroke_trace', everyItem: true, optional: true },
  { type: 'choice', facet: 'meaning' },
  { type: 'typed_answer', facet: 'meaning' },
  { card: 'reading' },
  { type: 'reading_in_context', facet: 'reading' },
  { type: 'typed_answer', facet: 'reading' },
  { type: 'choice', targets: 'containing' },
  { type: 'match_pairs', targets: 'containing' },
  { type: 'draw_memory', everyItem: true },
];

/** Lesson types whose sessions follow a flow, step by step, instead of the round-robin recipe. */
export const lessonFlows: Readonly<Partial<Record<LessonType, readonly LessonFlowEntry[]>>> = {
  kanji: KANJI_LESSON_FLOW,
};

/**
 * FR-257 (#457): the generator types of each round, in turn, for the lesson's own items and for
 * the earlier items a round brings back: recognition first, then a mix, then production.
 */
export const roundRecipes: Readonly<
  Partial<Record<LessonType, Readonly<Record<'intro' | 'mix' | 'final', readonly string[]>>>>
> = {
  vocabulary: {
    intro: ['choice', 'choice', 'choice', 'match_pairs'],
    mix: ['word_bank', 'choice', 'typed_answer', 'match_pairs'],
    final: ['typed_answer', 'word_bank'],
  },
  kanji: {
    intro: ['choice', 'match_pairs'],
    mix: ['choice', 'typed_answer', 'reading_in_context'],
    final: ['typed_answer', 'draw_memory'],
  },
  grammar: {
    intro: ['choice', 'fill_blank'],
    mix: ['fill_blank', 'word_bank', 'choice'],
    final: ['word_bank', 'fill_blank'],
  },
};

/**
 * FR-257: `KANJI_LESSON_FLOW` split over a kanji lesson's rounds: the cards, traces and
 * recognition in the first; reading and typing in the middle; typing, and drawing every kanji
 * from memory, in the last.
 */
export const roundFlows: Readonly<
  Partial<
    Record<LessonType, Readonly<Record<'intro' | 'mix' | 'final', readonly LessonFlowEntry[]>>>
  >
> = {
  kanji: {
    intro: [
      { card: 'meaning' },
      { type: 'stroke_trace', everyItem: true, optional: true },
      { type: 'choice', facet: 'meaning' },
      { card: 'reading' },
      { type: 'reading_in_context', facet: 'reading' },
      { type: 'choice', targets: 'containing' },
      { type: 'match_pairs', targets: 'containing' },
    ],
    mix: [
      { type: 'typed_answer', facet: 'meaning' },
      { type: 'choice', facet: 'meaning' },
      { type: 'reading_in_context', facet: 'reading' },
      { type: 'typed_answer', facet: 'reading' },
      { type: 'choice', targets: 'containing' },
      { type: 'match_pairs', targets: 'containing' },
    ],
    final: [
      { type: 'typed_answer', facet: 'meaning' },
      { type: 'typed_answer', facet: 'reading' },
      { type: 'choice', targets: 'containing' },
      { type: 'draw_memory', everyItem: true },
    ],
  },
};

/** Product Spec section 5: a kanji's reading card shows 1 to 3 words that use it. */
export const TEACHING_CARD_MAX_WORDS = 3;

/**
 * FR-091, Product Spec section 6: a grammar lesson's authored exercises in this order:
 * recognition (EX-01), formation (EX-05, EX-10), production (EX-06, EX-03), tracing (EX-11, FR-272), then one listening
 * exercise (EX-07). Authored exercises of other types are left out.
 */
export const GRAMMAR_EXERCISE_ORDER: readonly string[] = [
  'choice',
  'fill_blank',
  'conjugate',
  'reorder',
  'word_bank',
  'stroke_trace',
  'listen_choose',
];

/** `/lessons/:id/...`. */
export const lessonIdParamsSchema = z.object({ id: idParamSchema });

/**
 * FR-041, Product Spec sections 4 and 6: a teaching card per new item of the lesson, in lesson
 * order, with example sentences (their tiles for audio) and translations: one for most items,
 * two for a grammar point, fewer when fewer fit. Product Spec section 5: a kanji has two cards,
 * meaning then reading, and the reading card comes mid-lesson (`before`). Cards are in the order
 * they are shown, so `before` never goes down.
 */
export const teachingCardSchema = z.object({
  item: itemSchema,
  examples: z
    .array(
      z.object({
        /** FR-130: the sentence's id, for its clip; null in sessions saved before #66. */
        sentenceId: idSchema.nullable().default(null),
        text: nonEmptyTextSchema,
        translation: nonEmptyTextSchema,
        tiles: z.array(tileSchema),
        /** FR-239: null for an authored sentence, and in sessions saved before #81. */
        credit: sentenceCreditSchema.nullable().default(null),
      }),
    )
    .max(2)
    // Sessions saved before #59 have none; they still resume and complete.
    .default([]),
  /**
   * Product Spec section 5: taught items that contain this one (a kanji's words), shown with its
   * reading. Empty for other items, and in sessions saved before #53.
   */
  words: z.array(itemSchema).max(TEACHING_CARD_MAX_WORDS).default([]),
  /** FR-071: play the item's stroke-order animation (it has stroke data and the course draws). */
  strokeAnimation: z.boolean().default(false),
  /** What the card teaches; null for a card that shows everything (and sessions before #237). */
  facet: teachingCardFacetSchema.nullable().default(null),
  /**
   * The index of the exercise the card comes before: 0 for the cards before every exercise (and
   * sessions before #237), the exercise count for a card after the last one.
   */
  before: z.number().int().min(0).default(0),
  /**
   * FR-041 (#256): the card re-presents an item taught in an earlier lesson instead of
   * introducing a new one. False in sessions saved before #256.
   */
  refresher: z.boolean().default(false),
});
export type TeachingCard = z.infer<typeof teachingCardSchema>;

/**
 * FR-041 (#256): a lesson shows up to `cards` teaching cards for every `exercises` exercises
 * (3 for every 5 to 7; the API reads its ratio from LESSON_CARDS_PER_EXERCISES).
 */
export interface CardDensity {
  cards: number;
  exercises: number;
}
export const DEFAULT_CARD_DENSITY: CardDensity = { cards: 3, exercises: 5 };

/** FR-041: the most teaching cards a session of `exerciseCount` exercises may show. */
export const maxTeachingCards = (
  exerciseCount: number,
  density: CardDensity = DEFAULT_CARD_DENSITY,
) => Math.floor((exerciseCount * density.cards) / density.exercises);

/**
 * FR-041, FR-048 (#256): refresher cards for items taught in earlier lessons, chosen and placed
 * among a built session's exercises. `candidates` are the earlier items (never the lesson's own),
 * most in need of a refresher first; an item gets a card only when an exercise names it, and the
 * card comes before the first exercise that does. `authored` are the items the author added to
 * the lesson as refreshers (#270): they come ahead of `candidates`, and one that no exercise names
 * goes before the first exercise (owner decision on #270). Refreshers only fill what the density
 * cap leaves after the lesson's own cards (`existingCards`), which are never dropped. The result
 * is in showing order (by `before`, then authored, then candidate order).
 */
export function chooseRefreshers<T extends { id: number }>(
  candidates: readonly T[],
  exercises: readonly SessionExercise[],
  existingCards: number,
  density: CardDensity = DEFAULT_CARD_DENSITY,
  authored: readonly T[] = [],
): { item: T; before: number }[] {
  const budget = maxTeachingCards(exercises.length, density) - existingCards;
  if (budget <= 0) return [];
  const firstUse = new Map<number, number>();
  exercises.forEach((e, index) => {
    for (const id of payloadItemIds(e.payload)) if (!firstUse.has(id)) firstUse.set(id, index);
  });
  const chosen: { item: T; before: number; rank: number }[] = [];
  const seen = new Set<number>();
  [...authored, ...candidates].forEach((item, rank) => {
    const before = firstUse.get(item.id) ?? (rank < authored.length ? 0 : undefined);
    if (before === undefined || seen.has(item.id) || chosen.length >= budget) return;
    seen.add(item.id);
    chosen.push({ item, before, rank });
  });
  return chosen
    .sort((a, b) => a.before - b.before || a.rank - b.rank)
    .map(({ item, before }) => ({ item, before }));
}

/**
 * One exercise of a session: its registry type id and payload (prompt, options, accept list with
 * tiles). Items it uses are named by `itemId` fields inside the payload (tiles, refs).
 */
export const sessionExerciseSchema = z.object({
  type: typeIdSchema,
  payload: jsonObjectSchema,
  /** FR-130 (#276): see `Exercise.answerClip`. */
  answerClip: z
    .object({ type: z.enum(['item', 'sentence']), id: idSchema })
    .strict()
    .optional(),
});
export type SessionExercise = z.infer<typeof sessionExerciseSchema>;

/**
 * FR-257 (#457): what a round of a lesson is for. A lesson with one round is `whole`. Otherwise
 * the first round introduces the items with recognition, the last asks for production, and the
 * ones between mix both; all but the first bring back items from earlier lessons.
 */
export type RoundKind = 'whole' | 'intro' | 'mix' | 'final';
export const roundKind = (round: number, rounds: number): RoundKind =>
  rounds <= 1 ? 'whole' : round <= 1 ? 'intro' : round >= rounds ? 'final' : 'mix';

/** FR-257: how many exercises of a round use items from earlier lessons, when there are some. */
export const EARLIER_EXERCISES: Readonly<Record<RoundKind, number>> = {
  whole: 0,
  intro: 0,
  mix: 3,
  final: 4,
};

/** FR-257: exercise types that ask the learner to recognize an answer, not to produce it. */
export const RECOGNITION_EXERCISE_TYPES: readonly string[] = [
  'choice',
  'match_pairs',
  'listen_choose',
  'reading_in_context',
  'stroke_trace',
];

/**
 * FR-260, FR-262 (#456, #477): the answers checked so far, by exercise index: each exercise's
 * response as completion takes it. The first one saved for an exercise counts; it is never
 * replaced.
 */
export const sessionAnswersSchema = z.record(z.string().regex(/^\d+$/), completionResponseSchema);

/** What `lesson_sessions.state` holds (FR-050). */
export const lessonSessionStateSchema = z.object({
  answers: sessionAnswersSchema.optional(),
  /**
   * FR-257: the round this session plays, from 1, and the lesson's rounds when it was built.
   * Absent for sessions that are no round: a replay, or one that is not a lesson's.
   */
  round: z.number().int().min(1).optional(),
  rounds: z.number().int().min(1).optional(),
  teachingCards: z.array(teachingCardSchema),
  exercises: z.array(sessionExerciseSchema).min(LESSON_MIN_EXERCISES).max(LESSON_MAX_EXERCISES),
});
export type LessonSessionState = z.infer<typeof lessonSessionStateSchema>;

/** FR-041, FR-050: a started or resumed lesson session. */
export const lessonSessionSchema = lessonSessionStateSchema.extend({
  id: idSchema,
  lessonId: idSchema,
  expiresAt: timestampSchema,
  /** Product Spec section 4: the intro names the lesson's title and type. */
  lessonTitle: z.string(),
  lessonType: lessonTypeSchema,
  /** The lesson's section level: the plugin's teaching cards depend on it (FR-141). */
  sectionLevel: z.string(),
  /** The course's language plugin code, so the player grades and shows items with it. */
  plugin: z.string(),
});
export type LessonSession = z.infer<typeof lessonSessionSchema>;

/** `/lesson-sessions/:id/...`. */
export const lessonSessionIdParamsSchema = z.object({ id: idParamSchema });

/**
 * FR-053: body of `POST /lesson-sessions/:id/complete`: the learner's response to each session
 * exercise, in session order, as answered before the retry round, or a skip marker for a
 * listening exercise (FR-134, FR-135). Any correctness the client adds is dropped; the server
 * re-grades. At least 1: a story's questions (FR-253) are 1 to 5; completion checks the count
 * against the session's exercises.
 */
export const lessonCompletionRequestSchema = z.object({
  responses: z.array(completionResponseSchema).min(1).max(LESSON_MAX_EXERCISES),
});
export type LessonCompletionRequest = z.infer<typeof lessonCompletionRequestSchema>;

/**
 * FR-051: the result of completing a lesson. Not the path, which can hold thousands of lessons: the
 * results screen does not show it, and the Learn page reads it when it opens.
 */
export const lessonCompletionSchema = z.object({
  lessonId: idSchema,
  /** Whole percentage of exercises right before the retry round, as the server graded them. */
  accuracy: z.number().int().min(0).max(100),
  /** FR-257: a lesson's rounds done and in all; it is completed when they are equal. */
  roundsDone: z.number().int().min(1).optional(),
  rounds: z.number().int().min(1).optional(),
  xpEarned: z.number().int().min(0),
  /** The course's XP total and level after the award (FR-162). */
  totalXp: z.number().int().min(0),
  level: z.number().int().min(1),
  /** FR-165: achievements this completion unlocked, to celebrate once. */
  achievements: unlockedAchievementsSchema,
});
export type LessonCompletion = z.infer<typeof lessonCompletionSchema>;

/**
 * FR-048: every `itemId` named anywhere in an exercise payload (tiles, option refs). Not the
 * `wrongWords` of a word-bank form (FR-144): they are not tested or answered.
 */
export function payloadItemIds(payload: unknown): number[] {
  if (Array.isArray(payload)) return payload.flatMap(payloadItemIds);
  if (typeof payload !== 'object' || payload === null) return [];
  return Object.entries(payload).flatMap(([key, value]) =>
    key === 'wrongWords'
      ? []
      : key === 'itemId' && typeof value === 'number'
        ? [value]
        : payloadItemIds(value),
  );
}

/** FR-024, Product Spec section 3: a unit test-out has 20 exercises and passes at 85%. */
export const TEST_OUT_EXERCISES = 20;
export const TEST_OUT_PASS_ACCURACY = 85;
/** FR-259: a section test-out is twice as long and passes at the same accuracy. */
export const SECTION_TEST_OUT_EXERCISES = 40;

/** `/units/:id/...`. */
export const unitIdParamsSchema = z.object({ id: idParamSchema });

/** FR-260: how long an unfinished test-out is kept after the learner last started or answered. */
export const TEST_OUT_RESUME_HOURS = 1;

/** What `lesson_sessions.state` holds for a test-out: exercises only, no teaching cards. */
export const testOutStateSchema = z.object({
  answers: sessionAnswersSchema.optional(),
  exercises: z.array(sessionExerciseSchema).length(TEST_OUT_EXERCISES),
});
export type TestOutState = z.infer<typeof testOutStateSchema>;

/** FR-024, FR-050: `POST /units/:id/test-out`, a started or resumed test-out session. */
export const testOutSessionSchema = testOutStateSchema.extend({
  id: idSchema,
  unitId: idSchema,
  unitTitle: z.string(),
  expiresAt: timestampSchema,
  sectionLevel: z.string(),
  plugin: z.string(),
});
export type TestOutSession = z.infer<typeof testOutSessionSchema>;

/** FR-259: a section test-out's state also names the units it tests, which a pass completes. */
export const sectionTestOutStateSchema = z.object({
  answers: sessionAnswersSchema.optional(),
  unitIds: z.array(idSchema).min(1),
  exercises: z.array(sessionExerciseSchema).length(SECTION_TEST_OUT_EXERCISES),
});
export type SectionTestOutState = z.infer<typeof sectionTestOutStateSchema>;

/** `/sections/:id/...`. */
export const sectionIdParamsSchema = z.object({ id: idParamSchema });

/** FR-259, FR-050: `POST /sections/:id/test-out`, a started or resumed test-out session. */
export const sectionTestOutSessionSchema = sectionTestOutStateSchema.extend({
  id: idSchema,
  sectionId: idSchema,
  sectionTitle: z.string(),
  expiresAt: timestampSchema,
  sectionLevel: z.string(),
  plugin: z.string(),
});
export type SectionTestOutSession = z.infer<typeof sectionTestOutSessionSchema>;

/**
 * FR-053: body of `POST /test-out-sessions/:id/complete`, one response per exercise of the unit
 * or section test-out; the server checks the number against the session.
 */
export const testOutCompletionRequestSchema = z.object({
  responses: z
    .array(completionResponseSchema)
    .min(TEST_OUT_EXERCISES)
    .max(SECTION_TEST_OUT_EXERCISES),
});
export type TestOutCompletionRequest = z.infer<typeof testOutCompletionRequestSchema>;

/** FR-260, FR-262: `/test-out-sessions/:id/answers/:index` and the same for lesson sessions; also `/lesson-sessions/:id/audio/:index` (#394). */
export const sessionAnswerParamsSchema = z.object({
  id: idParamSchema,
  index: z.coerce
    .number()
    .int()
    .min(0)
    .max(SECTION_TEST_OUT_EXERCISES - 1),
});

/** FR-024: the result of a test-out; a pass completes the unit and earns test-out XP. */
export const testOutCompletionSchema = lessonCompletionSchema.omit({ lessonId: true }).extend({
  unitId: idSchema,
  passed: z.boolean(),
});
export type TestOutCompletion = z.infer<typeof testOutCompletionSchema>;

/** FR-259: the result of a section test-out; a pass completes the units it tested. */
export const sectionTestOutCompletionSchema = lessonCompletionSchema
  .omit({ lessonId: true })
  .extend({ sectionId: idSchema, passed: z.boolean() });
export type SectionTestOutCompletion = z.infer<typeof sectionTestOutCompletionSchema>;

export const unitOrSectionTestOutCompletionSchema = z.union([
  testOutCompletionSchema,
  sectionTestOutCompletionSchema,
]);
