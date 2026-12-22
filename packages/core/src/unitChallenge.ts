import { z } from 'zod';
import { CHOICE_TYPE } from './exercises/choice';
import { FILL_BLANK_TYPE } from './exercises/fill_blank';
import { REORDER_TYPE } from './exercises/reorder';
import { WORD_BANK_TYPE } from './exercises/word_bank';
import {
  LESSON_MAX_EXERCISES,
  LESSON_MIN_EXERCISES,
  lessonCompletionSchema,
  sessionAnswersSchema,
  sessionExerciseSchema,
} from './lessonSession';
import { idSchema, timestampSchema } from './primitives';
import { drillCompletionSchema } from './drill';
import { practiceModeCompletionSchema } from './practiceModes';
import { studyListCompletionSchema } from './studyLists';
import { topicCompletionSchema } from './topics';
import { characterPracticeCompletionSchema } from './characterPractice';
import { componentCompletionSchema } from './components';
import { storyCompletionSchema } from './stories';
import { listeningCompletionSchema } from './listening';

// Unit challenges (FR-057, FR-058, DR-13; SDD section 6 "Unit challenge").

/** FR-057: the default of CHALLENGE_MIN_SENTENCES, below which a unit offers no challenge. */
export const DEFAULT_CHALLENGE_MIN_SENTENCES = 5;

/** SDD section 6: the plugin's sentence generators a challenge is built with, in turn. */
export const CHALLENGE_RECIPE: readonly string[] = [
  WORD_BANK_TYPE,
  FILL_BLANK_TYPE,
  REORDER_TYPE,
  CHOICE_TYPE,
];

/** What the pool rule reads from a sentence (DR-13), with the items its tiles link. */
export interface ChallengeCandidate {
  itemIds: readonly number[];
  vocabLevelCode: string | null;
  grammarLevelCode: string | null;
  challengeOverride: boolean | null;
}

/**
 * FR-057: the unit's challenging sentences. Every linked item is taught by the end of the unit
 * and at least one is taught in it; then `challengeOverride` true is in and false is out, and
 * otherwise the vocabulary level is at or below the section's level (none counts as lowest) and
 * the grammar level exactly one above it. `levels` are the course's level codes in section order.
 */
export function unitChallengePool<T extends ChallengeCandidate>(
  sentences: readonly T[],
  unit: {
    levels: readonly string[];
    sectionLevel: string;
    unitItemIds: ReadonlySet<number>;
    taughtItemIds: ReadonlySet<number>;
  },
): T[] {
  const rank = unit.levels.indexOf(unit.sectionLevel);
  return sentences.filter((s) => {
    if (s.challengeOverride === false) return false;
    if (!s.itemIds.every((id) => unit.taughtItemIds.has(id))) return false;
    if (!s.itemIds.some((id) => unit.unitItemIds.has(id))) return false;
    if (s.challengeOverride === true) return true;
    const vocab = s.vocabLevelCode === null ? -1 : unit.levels.indexOf(s.vocabLevelCode);
    const vocabFits = s.vocabLevelCode === null || (vocab >= 0 && vocab <= rank);
    return (
      rank >= 0 &&
      vocabFits &&
      s.grammarLevelCode !== null &&
      unit.levels.indexOf(s.grammarLevelCode) === rank + 1
    );
  });
}

const challengeExercisesSchema = z
  .array(sessionExerciseSchema)
  .min(LESSON_MIN_EXERCISES)
  .max(LESSON_MAX_EXERCISES);

/**
 * What `lesson_sessions.state` holds for a challenge (FR-057): the exercises and, per exercise,
 * the item it was built for, whose due review facets its answer counts toward (FR-058).
 */
export const unitChallengeStateSchema = z
  .object({
    challenge: z.literal(true),
    answers: sessionAnswersSchema.optional(),
    exercises: challengeExercisesSchema,
    itemIds: z.array(idSchema),
  })
  .refine((s) => s.itemIds.length === s.exercises.length, {
    message: 'One item per exercise',
    path: ['itemIds'],
  });
export type UnitChallengeState = z.infer<typeof unitChallengeStateSchema>;

/** FR-057, FR-050: `POST /units/:id/challenge`, a started or resumed challenge session. */
export const unitChallengeSessionSchema = z.object({
  id: idSchema,
  challenge: z.literal(true),
  unitId: idSchema,
  unitTitle: z.string(),
  expiresAt: timestampSchema,
  sectionLevel: z.string(),
  plugin: z.string(),
  answers: sessionAnswersSchema.optional(),
  exercises: challengeExercisesSchema,
});
export type UnitChallengeSession = z.infer<typeof unitChallengeSessionSchema>;

/** FR-058: the result of a challenge, completed through `POST /lesson-sessions/:id/complete`. */
export const unitChallengeCompletionSchema = lessonCompletionSchema
  .omit({ lessonId: true })
  .extend({ unitId: idSchema });
export type UnitChallengeCompletion = z.infer<typeof unitChallengeCompletionSchema>;

/**
 * `POST /lesson-sessions/:id/complete` answers for a lesson, unit challenge, drill, topic
 * session (FR-245), practice mode session (FR-246), component session (FR-248), study list
 * session (FR-250), story question session (FR-253), character practice session (FR-252) or
 * listening session (FR-254).
 */
export const lessonOrChallengeCompletionSchema = z.union([
  lessonCompletionSchema,
  unitChallengeCompletionSchema,
  drillCompletionSchema,
  topicCompletionSchema,
  practiceModeCompletionSchema,
  studyListCompletionSchema,
  componentCompletionSchema,
  storyCompletionSchema,
  listeningCompletionSchema,
  characterPracticeCompletionSchema,
]);
