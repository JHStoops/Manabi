import { createHash } from 'node:crypto';
import type { Pool } from 'pg';
import {
  CHALLENGE_RECIPE,
  CHOICE_TYPE,
  CHARACTER_PRACTICE_MIN,
  characterPracticeStateSchema,
  characterPracticeSessionSchema,
  componentSessionSchema,
  componentStateSchema,
  DRILL_EXERCISES,
  EARLIER_EXERCISES,
  RECOGNITION_EXERCISE_TYPES,
  roundFlows,
  roundKind,
  roundRecipes,
  DRAWING_EXERCISE_TYPES,
  DRAW_MEMORY_TYPE,
  drawMemoryPayloadSchema,
  GRAMMAR_EXERCISE_ORDER,
  LESSON_MAX_EXERCISES,
  LISTENING_EXERCISE_TYPES,
  listeningAudioSchema,
  listeningSessionSchema,
  listeningStateSchema,
  LESSON_MIN_EXERCISES,
  STROKE_TRACE_TYPE,
  SecondAttemptError,
  TEST_OUT_EXERCISES,
  TEST_OUT_PASS_ACCURACY,
  exerciseTypeIds,
  gradeResponse,
  learnerSettingsSchema,
  levelForXp,
  TEACHING_CARD_MAX_WORDS,
  chooseRefreshers,
  isFlowCard,
  lessonFlows,
  lessonRecipes,
  lessonSessionStateSchema,
  payloadItemIds,
  practiceModeSessionSchema,
  practiceModeStateSchema,
  studyListSessionSchema,
  studyListStateSchema,
  SECTION_TEST_OUT_EXERCISES,
  sectionTestOutStateSchema,
  unitOrSectionTestOutCompletionSchema,
  TEST_OUT_RESUME_HOURS,
  sessionAnswersSchema,
  sessionExerciseSchema,
  testOutStateSchema,
  drillStateSchema,
  teachingCardSchema,
  storySessionSchema,
  storyStateSchema,
  topicSessionSchema,
  topicStateSchema,
  unitChallengeStateSchema,
  lessonOrChallengeCompletionSchema,
  z,
} from '@manabi/core';
import type {
  CardDensity,
  CharacterPracticeCompletion,
  CharacterPracticeScript,
  CharacterPracticeList,
  CharacterPracticeSession,
  ComponentCompletion,
  ComponentSession,
  CompletionResponse,
  CoursePath,
  DrillCompletion,
  DrillSession,
  DrillState,
  GeneratorContext,
  Item,
  LanguagePlugin,
  LessonCompletion,
  LessonCompletionRequest,
  LessonFlowEntry,
  LessonFlowStep,
  LessonSession,
  LessonPreview,
  LessonType,
  LessonSessionState,
  ListeningCompletion,
  ListeningSession,
  ListeningStart,
  PracticeMode,
  PracticeModeCompletion,
  PracticeModeList,
  PracticeModeSession,
  PracticeModeStart,
  SessionExercise,
  StudyListCompletion,
  StudyListSession,
  StudyListState,
  TeachingCardFacet,
  SectionTestOutCompletion,
  SectionTestOutSession,
  SectionTestOutState,
  TestOutCompletion,
  TestOutCompletionRequest,
  TestOutSession,
  TestOutState,
  StoryCompletion,
  StorySession,
  StoryState,
  TopicCompletion,
  TopicSession,
  TopicState,
  UnitChallengeCompletion,
  UnitChallengeSession,
  UnitChallengeState,
} from '@manabi/core';
import type { Queryable } from '../../db/db';
import { withTransaction } from '../../db/db';
import { AppError } from '../../errors';
import { languagePlugins } from '../../plugins';
import type { ScopedUserId } from '../auth/service';
import type { ExerciseRow, ItemRow } from '../content/rows';
import {
  LESSON_METRICS,
  REVIEW_METRICS,
  TEST_OUT_METRICS,
  evaluateAchievements,
  recordDrawnCharacters,
} from '../achievements/service';
import type { XpAward } from '../courses/service';
import {
  awardXp,
  awardChallengeXp,
  awardLessonXp,
  grantEarnedBoosters,
  challengePools,
  getPath,
  recordTestOut,
} from '../courses/service';
import type { ChallengeSentenceRow } from '../courses/queries';
import { findCourse, lockEnrollmentForAward } from '../courses/queries';
import type { LessonSessionRow } from './rows';
import { spokenClip } from '../media/service';
import { listStoredReviewExercises } from '../reviews/queries';
import { applyReviewAnswers, createReviewEntries, pinsByOriginal } from '../reviews/service';
import * as q from './queries';

// Lesson, unit test-out and unit challenge sessions: build, save, resume and complete (FR-024,
// FR-041, FR-048, FR-050, FR-051 to FR-053, FR-056 to FR-058; SDD sections 6 and 7).

/** JSON with object keys sorted, so equal values compare equal (jsonb reorders keys). */
export function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );
}

/**
 * What a pin stands for. A generated exercise with the same key as a pinned one is that pin's
 * original: accepting an answer report (FR-229) pins a copy with a longer accept list, which
 * replaces its original instead of being served next to it. #286: a sentence question is keyed by
 * its type, sentence and item, so its pin outlasts edits to the sentence's text; any other by the
 * exercise without its accept list (its question has no random parts left once pinned, #303).
 */
export function questionKey(e: SessionExercise): string {
  const { sentenceId, itemId } = e.payload as { sentenceId?: unknown; itemId?: unknown };
  if (typeof sentenceId === 'number') return stableJson({ type: e.type, sentenceId, itemId });
  const payload = { ...e.payload };
  delete payload.accept;
  // An isolated question's `itemId` (#286) is newer than pins recorded without it.
  delete payload.itemId;
  // FR-138: what the prompt's word shows when opened is not part of the question.
  delete payload.promptWord;
  return stableJson({ type: e.type, payload });
}

/**
 * The question key of a pin's generated original (#254): recorded when it was pinned, so an author
 * editing the pin (its prompt, say) does not untie it from its original. A row without a recorded
 * original (none in the database since migration 0014) falls back to its own payload.
 */
export function originalKey(e: Pick<ExerciseRow, 'type' | 'payload' | 'original_payload'>): string {
  return questionKey({ type: e.type, payload: e.original_payload ?? e.payload });
}

/**
 * FR-130 (#322): the exercises with the clip that says their answer, for those a generator did
 * not make (pins, authored, saved before #276). Derived here, never stored, so no id reaches a
 * payload or a pack.
 */
export function withAnswerClips(
  plugin: LanguagePlugin,
  context: GeneratorContext,
  exercises: SessionExercise[],
): SessionExercise[] {
  // In place: the challenge traces its generated objects back to their items by identity.
  for (const e of exercises) {
    const answerClip = e.answerClip ?? plugin.answerClip?.(e, context);
    if (answerClip) e.answerClip = answerClip;
  }
  return exercises;
}

/** The question keys of the generated originals of the pinned exercises among `stored`. */
const pinnedQuestions = (stored: readonly ExerciseRow[]) =>
  new Set(stored.filter((e) => e.origin === 'pinned').map(originalKey));

export function toItem(row: ItemRow): Item {
  return {
    id: row.id,
    courseId: row.course_id,
    key: row.key,
    type: row.type,
    levelCode: row.level_code,
    data: row.data,
    overrides: row.overrides,
    source: row.source,
    datasetVersion: row.dataset_version,
    archivedAt: row.archived_at?.toISOString() ?? null,
  };
}

/**
 * FR-041, FR-050: the learner's unexpired session for the lesson, kept 24 more hours, or a new one
 * built and saved for 24 hours. Only lessons the learner can see, has unlocked and whose course
 * they are enrolled in can be started.
 */
export async function startSession(
  db: Pool,
  userId: ScopedUserId,
  lessonId: number,
  refreshers: RefresherOptions,
  challengeMinSentences: number,
): Promise<LessonSession> {
  const lesson = await q.findLesson(db, lessonId);
  if (!lesson) throw new AppError('not_found', 'Lesson not found');
  const path = await getPath(db, userId, lesson.course_id, false, challengeMinSentences);
  const place = path.sections
    .flatMap((s) => s.units)
    .flatMap((u) => u.lessons)
    .find((l) => l.id === lessonId);
  if (!place) throw new AppError('not_found', 'Lesson not found');
  if (place.state === 'locked') throw new AppError('forbidden', 'This lesson is still locked');
  // Same error as an XP award without enrollment (courses awardXp), checked before any work.
  if (!(await q.isEnrolled(db, userId, lesson.course_id))) {
    throw new AppError('conflict', 'Not enrolled in this course');
  }

  const row = await withTransaction(db, async (client) => {
    await q.lockLessonSessions(client, userId, lessonId);
    return (
      (await q.resumeOpenSession(client, userId, lessonId)) ??
      q.insertSession(
        client,
        userId,
        lessonId,
        await buildState(
          client,
          lesson,
          await drawingOn(client, userId),
          { ...refreshers, userId },
          // FR-257, FR-055: a completed lesson is replayed as its last round, with its cards.
          place.state === 'completed'
            ? { round: place.rounds, rounds: place.rounds, replay: true }
            : { round: place.roundsDone + 1, rounds: place.rounds, replay: false },
        ),
      )
    );
  });
  return {
    id: row.id,
    lessonId,
    expiresAt: row.expires_at.toISOString(),
    lessonTitle: lesson.title,
    lessonType: lesson.type,
    sectionLevel: lesson.level_code,
    plugin: lesson.plugin,
    ...lessonSessionStateSchema.parse(row.state),
  };
}

/**
 * FR-041 (#256): the density cap on a session's teaching cards, and the highest SRS stage at which
 * an item from an earlier lesson gets a refresher card (from configuration).
 */
export interface RefresherOptions {
  density: CardDensity;
  maxStage: number;
}

/** FR-074: whether the learner wants drawing exercises (EX-11, EX-12) in new sessions. */
async function drawingOn(db: Queryable, userId: number): Promise<boolean> {
  return learnerSettingsSchema.parse((await q.findSettings(db, userId))?.settings ?? {})
    .drawingExercises;
}

/** What building a lesson's exercises needs: its plugin, new items and generator context. */
async function lessonInputs(db: Queryable, lesson: q.LessonContextRow) {
  const plugin = languagePlugins.get(lesson.plugin);
  const taughtItems = (await q.listTaughtItems(db, lesson.id)).map(toItem);
  // FR-040 (owner decision on #68): a listening lesson has no new items; its exercises practise
  // the taught items, the unit's first.
  const newItems =
    lesson.type === 'listening'
      ? await recentFirst(db, lesson.id, taughtItems)
      : (await q.listLessonItems(db, lesson.id)).map(toItem);
  // FR-041 (#256): taught in an earlier lesson, so an item can get a refresher card.
  const newIds = new Set(newItems.map((i) => i.id));
  const earlierItems = taughtItems.filter((i) => !newIds.has(i.id));
  // FR-056, FR-048: sentences at or below the section level, not challenging, taught items only.
  const sentences = await q.listSentences(
    db,
    lesson.course_id,
    lesson.level_code,
    newItems.map((i) => i.id),
    taughtItems.map((i) => i.id),
  );
  const context: GeneratorContext = { sectionLevel: lesson.level_code, taughtItems, sentences };
  // FR-072: only characters with stroke data can be drawn or animated.
  const strokeKeys = await q.listStrokeItemKeys(
    db,
    taughtItems.map((i) => i.id),
  );
  // Product Spec section 5: the taught items that contain each new item (a kanji's words).
  const containing = new Map<number, Item[]>();
  if (lessonFlows[lesson.type]) {
    const byId = new Map(taughtItems.map((i) => [i.id, i]));
    for (const link of await q.listContainingLinks(
      db,
      newItems.map((i) => i.id),
    )) {
      const container = byId.get(link.container_id);
      if (container)
        containing.set(link.item_id, [...(containing.get(link.item_id) ?? []), container]);
    }
  }
  return { plugin, newItems, earlierItems, context, sentences, strokeKeys, containing };
}

async function recentFirst(db: Queryable, lessonId: number, items: Item[]): Promise<Item[]> {
  const byId = new Map(items.map((i) => [i.id, i]));
  return (await q.listTaughtItemIdsRecentFirst(db, lessonId)).flatMap((id) => {
    const item = byId.get(id);
    return item ? [item] : [];
  });
}

/**
 * SDD section 6: teaching cards for the new items, then the stored exercises, filled up to 10 by
 * the plugin's generators per the lesson type's recipe. Exercises use taught items only (FR-048).
 * The author's refresher items get refresher cards (#270); with a learner (`refreshers.userId`),
 * so do items from earlier lessons that the exercises use and the learner is at a low stage on,
 * up to the density cap (FR-041, #256). FR-257: `play` is the round to build. Without it, or for a
 * lesson of one round, the session holds the whole lesson.
 */
async function buildState(
  db: Queryable,
  lesson: q.LessonContextRow,
  drawing: boolean,
  refreshers?: RefresherOptions & { userId?: number },
  play: LessonPlay = { round: 1, rounds: 1, replay: false },
): Promise<LessonSessionState> {
  const inputs = await lessonInputs(db, lesson);
  const { plugin, newItems, earlierItems, context, sentences, strokeKeys, containing } = inputs;
  const stored = await q.listStoredExercises(db, lesson.id);
  const flow = lessonFlows[lesson.type];
  const kind = roundKind(play.round, play.rounds);
  const round =
    kind !== 'whole' && roundRecipes[lesson.type]
      ? await buildRound(db, lesson, inputs, stored, drawing, play)
      : undefined;
  const flowSession =
    round || !flow
      ? undefined
      : fillFlow(plugin, context, newItems, stored, flow, containing, drawing, strokeKeys);
  // FR-257: the first round introduces the items; the later ones ask for them without the cards.
  const showCards = !round || kind === 'intro' || play.replay;
  const flowCards = flowSession?.cards ?? round?.cards;
  // A replay is one session, not a round of several.
  const place = play.replay ? {} : { round: play.round, rounds: play.rounds };
  const exercises =
    round?.exercises ??
    flowSession?.exercises ??
    fillExercises(
      plugin,
      context,
      newItems,
      lesson.type === 'grammar' ? grammarExercises(stored, context) : stored,
      lessonRecipes[lesson.type],
      LESSON_MIN_EXERCISES,
      LESSON_MAX_EXERCISES,
      drawing,
      strokeKeys,
    );
  if (exercises.length < LESSON_MIN_EXERCISES) {
    throw new AppError('conflict', 'This lesson does not have enough exercises yet', {
      exercises: exercises.length,
      required: LESSON_MIN_EXERCISES,
    });
  }
  // FR-040 (#68): a listening lesson is audio only: no teaching cards, which would show the text.
  if (lesson.type === 'listening') {
    return lessonSessionStateSchema.parse({ ...place, teachingCards: [], exercises });
  }
  // FR-041: the first fitting sentence is a new item's example, the first two a grammar point's
  // (Product Spec section 6, sentences where it was detected); none when none fits.
  const examples = (item: Item, max = lesson.type === 'grammar' ? 2 : 1) =>
    sentences
      .filter((s) => s.tokens.some((t) => t.itemId === item.id) || s.grammar.includes(item.key))
      .slice(0, max)
      .map((s) => ({
        sentenceId: s.id,
        text: s.text,
        translation: s.translation,
        tiles: s.tokens,
        credit: s.credit,
      }));
  // Product Spec section 5: a kanji's card shows 1 to 3 words that use it and its strokes.
  const words = (item: Item) => (containing.get(item.id) ?? []).slice(0, TEACHING_CARD_MAX_WORDS);
  const strokeAnimation = (item: Item) =>
    lesson.type === 'kanji' && plugin.features.strokeDrawing && strokeKeys.has(item.key);
  // A flow places its cards among the exercises (#237): the kanji, meaning and strokes before
  // the exercises; the reading, words and example after the meaning exercises.
  const lessonCards = !showCards
    ? []
    : flowCards
      ? flowCards.flatMap(({ facet, before }) =>
          newItems.map((item) => ({
            item,
            facet,
            before,
            examples: facet === 'meaning' ? [] : examples(item),
            words: facet === 'meaning' ? [] : words(item),
            strokeAnimation: facet !== 'reading' && strokeAnimation(item),
          })),
        )
      : newItems.map((item) => ({
          item,
          examples: examples(item),
          words: words(item),
          strokeAnimation: strokeAnimation(item),
        }));
  // FR-041 (#256): a refresher card per chosen earlier item, before the first exercise that uses
  // it, after the lesson's own cards at the same place. The plain one-card form (no facet).
  const byId = new Map(earlierItems.map((i) => [i.id, i]));
  const candidates =
    refreshers?.userId !== undefined
      ? (
          await q.listLowStageItems(db, refreshers.userId, [...byId.keys()], refreshers.maxStage)
        ).map((r) => byId.get(r.item_id)!)
      : [];
  // #270: the author's refreshers come first; FR-048, only those an earlier lesson teaches.
  const authored = (showCards ? await q.listLessonRefreshers(db, lesson.id) : [])
    .map((r) => byId.get(r.id))
    .filter((i) => i !== undefined);
  const refresherCards = chooseRefreshers(
    candidates,
    exercises,
    lessonCards.length,
    refreshers?.density,
    authored,
  ).map(({ item, before }) => ({ item, before, refresher: true, examples: examples(item, 1) }));
  const placeOf = (card: object) => ('before' in card ? Number(card.before) : 0);
  const teachingCards = [...lessonCards, ...refresherCards]
    .map((card, order) => ({ card, order }))
    .sort((a, b) => placeOf(a.card) - placeOf(b.card) || a.order - b.order)
    .map(({ card }) => card);
  return lessonSessionStateSchema.parse({ ...place, teachingCards, exercises });
}

/** FR-257: the round of a lesson a session plays; a replay (FR-055) plays the last one again. */
interface LessonPlay {
  round: number;
  rounds: number;
  replay: boolean;
}

/**
 * FR-257: the stored exercises one round gets, in list order. Each round's share matches how many
 * of the lesson's own exercises it plays: the first has none from earlier lessons, so it gets most.
 */
function dealtToRound<T>(stored: readonly T[], round: number, rounds: number): T[] {
  const own = Array.from({ length: rounds }, (_, i) => {
    const kind = roundKind(i + 1, rounds) as 'intro' | 'mix' | 'final';
    return LESSON_MIN_EXERCISES - EARLIER_EXERCISES[kind];
  });
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const upTo = (r: number) => Math.round((stored.length * sum(own.slice(0, r))) / sum(own));
  return stored.slice(upTo(round - 1), upTo(round));
}

function shuffled<T>(items: readonly T[]): T[] {
  return items
    .map((item) => ({ item, at: Math.random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);
}

/**
 * FR-257 (#457): the exercises of one round. The lesson's stored exercises are dealt over its
 * rounds, recognition first, so each round has its own; the round's generators fill it up; and all
 * rounds but the first mix in exercises on items from earlier lessons. A round still under the
 * minimum takes more of the lesson's other exercises, so every lesson that can be played in one
 * session can be played in rounds. `cards` are the places of a flow's cards (first round, replay).
 */
async function buildRound(
  db: Queryable,
  lesson: q.LessonContextRow,
  inputs: Awaited<ReturnType<typeof lessonInputs>>,
  allStored: ExerciseRow[],
  drawing: boolean,
  { round, rounds, replay }: LessonPlay,
): Promise<{
  exercises: SessionExercise[];
  cards?: { facet: TeachingCardFacet; before: number }[];
}> {
  const { plugin, newItems, context, strokeKeys, containing } = inputs;
  const kind = roundKind(round, rounds) as 'intro' | 'mix' | 'final';
  const recipe = roundRecipes[lesson.type]![kind];
  const grammar = lesson.type === 'grammar';
  const recognitionFirst = <T extends { type: string }>(list: readonly T[]) => [
    ...list.filter((e) => RECOGNITION_EXERCISE_TYPES.includes(e.type)),
    ...list.filter((e) => !RECOGNITION_EXERCISE_TYPES.includes(e.type)),
  ];
  const stored = recognitionFirst(
    grammar ? grammarExercises(allStored, context, Infinity) : allStored,
  );
  const dealt = dealtToRound(stored, round, rounds);

  const earlier = await earlierExercises(
    db,
    lesson,
    inputs,
    recipe,
    EARLIER_EXERCISES[kind],
    drawing,
  );
  const min = LESSON_MIN_EXERCISES - earlier.length;
  const max = LESSON_MAX_EXERCISES - earlier.length;
  const flow = roundFlows[lesson.type]?.[kind];
  const limits = { min, max, pinnedFrom: allStored };
  const flowRound = flow
    ? fillFlow(plugin, context, newItems, dealt, flow, containing, drawing, strokeKeys, limits)
    : undefined;
  let own =
    flowRound?.exercises ??
    fillExercises(
      plugin,
      context,
      newItems,
      dealt,
      recipe,
      min,
      max,
      drawing,
      strokeKeys,
      allStored,
    );

  if (own.length < min) {
    const wholeFlow = lessonFlows[lesson.type];
    const whole = recognitionFirst(
      wholeFlow
        ? fillFlow(plugin, context, newItems, stored, wholeFlow, containing, drawing, strokeKeys)
            .exercises
        : fillExercises(
            plugin,
            context,
            newItems,
            stored,
            lessonRecipes[lesson.type],
            2 * LESSON_MAX_EXERCISES,
            Math.max(stored.length, 2 * LESSON_MAX_EXERCISES),
            drawing,
            strokeKeys,
            allStored,
          ),
    );
    // Recognition first in the first round, production first in the last, from further along the
    // list in each round between, so the rounds do not all take the same ones.
    const from = Math.floor((whole.length * (round - 1)) / rounds);
    const more =
      kind === 'final' ? whole.reverse() : [...whole.slice(from), ...whole.slice(0, from)];
    const seen = new Set(own.map(stableJson));
    own = [...own, ...more.filter((e) => !seen.has(stableJson(e))).slice(0, min - own.length)];
  }
  if (grammar) {
    const rank = (e: SessionExercise) => GRAMMAR_EXERCISE_ORDER.indexOf(e.type);
    own = own.sort((a, b) => rank(a) - rank(b));
  }

  // The earlier items' exercises go between the lesson's own, evenly.
  const exercises = [...own];
  earlier.forEach((e, i) =>
    exercises.splice(Math.round(((i + 1) * own.length) / (earlier.length + 1)) + i, 0, e),
  );
  // A replay of a flow's last round has no card places of its own: its cards come first. In the
  // first round, cards with no exercise of their own to follow them (the reading of kanji no
  // taught word uses) go halfway, not after the last exercise.
  const half = Math.floor(own.length / 2);
  const cards =
    flowRound && replay
      ? (['meaning', 'reading'] as const).map((facet) => ({ facet, before: 0 }))
      : flowRound?.cards.map((c) => (c.before < own.length ? c : { ...c, before: half }));
  return { exercises, ...(cards && { cards }) };
}

/** How many of the most recently taught items count as recent for `earlierExercises`. */
const RECENT_ITEMS = 40;
const EARLIER_FALLBACK = ['typed_answer', CHOICE_TYPE];

/**
 * FR-257: up to `count` exercises on items from earlier lessons, one per item, made by the round's
 * generators. The items are picked at random, recently taught and older ones in turn, so words come
 * back both soon and much later; items of the lesson's own item types go first (a grammar lesson
 * takes any). Taught-only (FR-048), drawing (FR-074) and stroke data (FR-072) as in
 * `fillExercises`.
 */
async function earlierExercises(
  db: Queryable,
  lesson: q.LessonContextRow,
  { plugin, newItems, earlierItems, context, strokeKeys }: Awaited<ReturnType<typeof lessonInputs>>,
  recipe: readonly string[],
  count: number,
  drawing: boolean,
): Promise<SessionExercise[]> {
  if (count === 0 || earlierItems.length === 0) return [];
  const recentIds = await q.listTaughtItemIdsRecentFirst(db, lesson.id);
  const byId = new Map(earlierItems.map((i) => [i.id, i]));
  const ordered = recentIds.flatMap((id) => byId.get(id) ?? []);
  const inTurn = (items: Item[]) => {
    const recent = shuffled(items.slice(0, RECENT_ITEMS));
    const older = shuffled(items.slice(RECENT_ITEMS));
    return items.flatMap((_, i) => [recent[i], older[i]].filter((item) => item !== undefined));
  };
  const types = new Set(newItems.map((i) => i.type));
  const sameType = (i: Item) => lesson.type === 'grammar' || types.has(i.type);
  // Some items make no exercise (a word without a sentence for EX-02), so more than needed.
  const picked = [
    ...inTurn(ordered.filter(sameType)),
    ...inTurn(ordered.filter((i) => !sameType(i))),
  ].slice(0, 6 * count);
  const ids = context.taughtItems.map((i) => i.id);
  const sentences = await q.listSentences(
    db,
    lesson.course_id,
    lesson.level_code,
    picked.map((i) => i.id),
    ids,
  );
  const taught = new Set(ids);
  const usable = (type: string) =>
    Object.hasOwn(plugin.generators, type) && (drawing || !DRAWING_EXERCISE_TYPES.includes(type));
  const inRound = recipe.filter(usable);
  // Without sentences the round's own types may make nothing: any word can still be typed or chosen.
  const fallback = EARLIER_FALLBACK.filter(usable);
  const made: SessionExercise[] = [];
  for (const item of picked) {
    if (made.length >= count) break;
    const turn = made.length % Math.max(1, inRound.length);
    for (const type of [...inRound.slice(turn), ...inRound.slice(0, turn), ...fallback]) {
      const exercise = (
        plugin.generators[type]!(item, { ...context, sentences }) as SessionExercise[]
      ).find(
        (e) =>
          payloadItemIds(e.payload).every((id) => taught.has(id)) &&
          (!DRAWING_EXERCISE_TYPES.includes(e.type) || strokeKeys.has(String(e.payload.itemKey))),
      );
      if (exercise) {
        made.push(exercise);
        break;
      }
    }
  }
  return withAnswerClips(plugin, context, made);
}

/**
 * FR-091, Product Spec section 6: a grammar lesson's authored exercises in the spec's order, of
 * the grammar types only, with at most one listening exercise (last). A type not registered is
 * left out, so the lesson still plays.
 */
function grammarExercises(
  stored: ExerciseRow[],
  context: GeneratorContext,
  max = LESSON_MAX_EXERCISES,
): ExerciseRow[] {
  const registered = new Set(exerciseTypeIds());
  const rank = (e: ExerciseRow) => GRAMMAR_EXERCISE_ORDER.indexOf(e.type);
  // Taught-only first (FR-048), so the cap below keeps only exercises the session can use.
  const fits = storedFits(context);
  const ordered = stored
    .filter((e) => e.origin === 'authored' && rank(e) >= 0 && registered.has(e.type) && fits(e))
    .sort((a, b) => rank(a) - rank(b));
  const listening = ordered.filter((e) => e.type === 'listen_choose').slice(0, 1);
  return [
    ...ordered.filter((e) => e.type !== 'listen_choose').slice(0, max - listening.length),
    ...listening,
  ];
}

/** FR-048: whether a stored exercise uses taught items only. */
function storedFits(context: GeneratorContext) {
  const taught = new Set(context.taughtItems.map((i) => i.id));
  return (e: Pick<ExerciseRow, 'item_id' | 'payload'>) =>
    (e.item_id === null || taught.has(e.item_id)) &&
    payloadItemIds(e.payload).every((id) => taught.has(id));
}

/**
 * FR-224: the lesson's session as a learner would get it, drafts included, for an admin to
 * preview. Nothing is saved: no session row, so no completion can be recorded either.
 */
export async function previewLesson(
  db: Queryable,
  lessonId: number,
  density: CardDensity,
): Promise<LessonPreview> {
  const lesson = await q.findLesson(db, lessonId);
  if (!lesson) throw new AppError('not_found', 'Lesson not found');
  return {
    lessonId,
    lessonTitle: lesson.title,
    lessonType: lesson.type,
    sectionLevel: lesson.level_code,
    plugin: lesson.plugin,
    // No learner, so only the author's refresher cards (#270), none from stages (#256).
    ...(await buildState(db, lesson, true, { density, maxStage: 0 })),
  };
}

/**
 * FR-049, FR-223: what the lesson type's generators make from the new items, without the stored
 * exercises, up to a session's maximum, for the author to pin.
 */
export async function generateExercises(
  db: Queryable,
  lessonId: number,
): Promise<SessionExercise[]> {
  const lesson = await q.findLesson(db, lessonId);
  if (!lesson) throw new AppError('not_found', 'Lesson not found');
  const { plugin, newItems, context, strokeKeys, containing } = await lessonInputs(db, lesson);
  const flow = lessonFlows[lesson.type];
  if (flow) {
    return fillFlow(plugin, context, newItems, [], flow, containing, true, strokeKeys).exercises;
  }
  return fillExercises(
    plugin,
    context,
    newItems,
    [],
    lessonRecipes[lesson.type],
    LESSON_MAX_EXERCISES,
    LESSON_MAX_EXERCISES,
    true,
    strokeKeys,
  );
}

/** FR-024: 20 exercises drawn from the unit's items. */
async function buildTestOutState(
  db: Queryable,
  unit: q.UnitContextRow,
  drawing: boolean,
): Promise<TestOutState> {
  return testOutStateSchema.parse({
    exercises: await testOutExercises(db, unit, [unit.id], TEST_OUT_EXERCISES, drawing, 'unit'),
  });
}

/**
 * FR-259: 40 exercises drawn from the items of the section's units still to finish, the units in
 * turn, so every one of them is tested. They are picked at random, so a second try differs.
 */
async function buildSectionTestOutState(
  db: Queryable,
  section: q.UnitContextRow,
  unitIds: number[],
  drawing: boolean,
): Promise<SectionTestOutState> {
  const count = SECTION_TEST_OUT_EXERCISES;
  return sectionTestOutStateSchema.parse({
    unitIds,
    exercises: await testOutExercises(db, section, unitIds, count, drawing, 'section'),
  });
}

/** The lists' first entries, then their second ones, and so on. */
function inTurn<T>(lists: readonly (readonly T[])[]): T[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  return Array.from({ length: longest }, (_, k) =>
    lists.flatMap((list) => (k < list.length ? [list[k]!] : [])),
  ).flat();
}

/** In random order, with the exercise types in turn. */
function mixedTypes(exercises: readonly ExerciseRow[]): ExerciseRow[] {
  const byType = new Map<string, ExerciseRow[]>();
  for (const e of shuffled(exercises)) byType.set(e.type, [...(byType.get(e.type) ?? []), e]);
  return inTurn([...byType.values()]);
}

/**
 * A test-out's exercises, built like a lesson's: the stored exercises of the units' lessons, the
 * units in turn, then the generators of every lesson type in the units over all of their items.
 * One unit's exercises come from its lessons in turn. In a section a unit gets only a few, so they
 * are random ones of different types.
 */
async function testOutExercises(
  db: Queryable,
  { plugin: pluginId, course_id: courseId, level_code: levelCode }: q.UnitContextRow,
  unitIds: readonly number[],
  count: number,
  drawing: boolean,
  of: 'unit' | 'section',
): Promise<SessionExercise[]> {
  const plugin = languagePlugins.get(pluginId);
  const types = new Set<LessonType>();
  const seenItems = new Set<number>();
  const stored: ExerciseRow[][] = [];
  const items: Item[][] = [];
  let lastLessonId: number | undefined;
  for (const unitId of unitIds) {
    const unitStored: ExerciseRow[][] = [];
    const unitItems: Item[] = [];
    for (const lesson of await q.listUnitLessons(db, unitId)) {
      types.add(lesson.type);
      lastLessonId = lesson.id;
      for (const row of await q.listLessonItems(db, lesson.id)) {
        if (!seenItems.has(row.id)) unitItems.push(toItem(row));
        seenItems.add(row.id);
      }
      unitStored.push(await q.listStoredExercises(db, lesson.id));
    }
    stored.push(of === 'section' ? mixedTypes(unitStored.flat()) : inTurn(unitStored));
    items.push(of === 'section' ? shuffled(unitItems) : unitItems);
  }
  const newItems = inTurn(items);
  const taughtItems =
    lastLessonId === undefined ? [] : (await q.listTaughtItems(db, lastLessonId)).map(toItem);
  const taughtIds = taughtItems.map((i) => i.id);
  const exercises = fillExercises(
    plugin,
    {
      sectionLevel: levelCode,
      taughtItems,
      sentences: await q.listSentences(
        db,
        courseId,
        levelCode,
        newItems.map((i) => i.id),
        taughtIds,
      ),
    },
    newItems,
    inTurn(stored),
    // A guided trace (EX-11) tests nothing a test-out should: it shows every stroke.
    [...new Set([...types].flatMap((type) => lessonRecipes[type]))].filter(
      (type) => type !== STROKE_TRACE_TYPE,
    ),
    count,
    count,
    drawing,
    await q.listStrokeItemKeys(db, taughtIds),
  );
  if (exercises.length < count) {
    throw new AppError('conflict', `This ${of} does not have enough exercises for a test-out yet`, {
      exercises: exercises.length,
      required: count,
    });
  }
  return exercises;
}

/**
 * FR-057, SDD section 6: 10 to 15 exercises from the unit's challenge pool, made like a lesson's
 * by the plugin's sentence generators (`CHALLENGE_RECIPE`) over the unit's items that the pool's
 * sentences use, with the items taught by the end of the unit as distractors (FR-048). Each
 * exercise keeps the item it was made for, for its review answer (FR-058).
 */
async function buildChallengeState(
  db: Queryable,
  unit: q.UnitContextRow,
  pool: readonly ChallengeSentenceRow[],
): Promise<UnitChallengeState> {
  const plugin = languagePlugins.get(unit.plugin);
  const lessons = await q.listUnitLessons(db, unit.id);
  const last = lessons.at(-1);
  const taughtItems = last ? (await q.listTaughtItems(db, last.id)).map(toItem) : [];
  const used = new Set(pool.flatMap((s) => s.item_ids));
  const items = new Map<number, Item>();
  for (const lesson of lessons) {
    for (const row of await q.listLessonItems(db, lesson.id)) {
      if (used.has(row.id)) items.set(row.id, toItem(row));
    }
  }
  // #286: accepting a report from a challenge pins at item level (FR-229); the pin stands in for
  // the generated exercise it is the original of.
  const pins = pinsByOriginal(
    (await listStoredReviewExercises(db, [...items.keys()])).filter((e) => e.origin === 'pinned'),
  );
  // fillExercises keeps the generated objects, so each one is traced back to its item.
  const itemOf = new Map<SessionExercise, number>();
  const generators = Object.fromEntries(
    Object.entries(plugin.generators).map(([type, generate]) => [
      type,
      (item: Item, context: GeneratorContext) => {
        const made = generate(item, context).map(
          (e) => pins.get(questionKey(e as SessionExercise)) ?? e,
        );
        for (const e of made) itemOf.set(e as SessionExercise, item.id);
        return made;
      },
    ]),
  );
  const exercises = fillExercises(
    { ...plugin, generators },
    {
      sectionLevel: unit.level_code,
      taughtItems,
      sentences: await q.listSentencesByIds(
        db,
        pool.map((s) => s.id),
      ),
    },
    [...items.values()],
    [],
    CHALLENGE_RECIPE,
    LESSON_MIN_EXERCISES,
    LESSON_MAX_EXERCISES,
    true,
    new Set(),
  );
  // shortcut: the path offers a challenge by pool size, so a pool whose sentences make too few
  // exercises shows the node and then answers 409; build on the path too if that happens in content.
  if (exercises.length < LESSON_MIN_EXERCISES) {
    throw new AppError('conflict', 'This unit does not have enough exercises for a challenge yet', {
      exercises: exercises.length,
      required: LESSON_MIN_EXERCISES,
    });
  }
  return unitChallengeStateSchema.parse({
    challenge: true,
    exercises,
    itemIds: exercises.map((e) => itemOf.get(e)!),
  });
}

/**
 * SDD section 6: the stored exercises (up to `max`), then the recipe's generators over the new
 * items until there are `target`. Every exercise uses taught items only (FR-048), no two are
 * identical (same type and deeply equal payload), and no generated one is a pinned one's original
 * (`originalKey`). With `drawing` off, a stored drawing exercise
 * becomes the plugin's EX-01 for the same item, and the recipe's drawing types are skipped (FR-074).
 * A drawing exercise for a character without stroke data (not in `strokeKeys`) is treated the
 * same way, since it could not be drawn (FR-072). `pinnedFrom` are all the lesson's stored
 * exercises when `stored` is only a round's part of them (FR-257).
 */
function fillExercises(
  plugin: LanguagePlugin,
  context: GeneratorContext,
  newItems: Item[],
  stored: ExerciseRow[],
  recipe: readonly string[],
  target: number,
  max: number,
  drawing: boolean,
  strokeKeys: ReadonlySet<string>,
  pinnedFrom: readonly ExerciseRow[] = stored,
): SessionExercise[] {
  const offDrawing = (type: string) => !drawing && DRAWING_EXERCISE_TYPES.includes(type);
  const drawable = (e: SessionExercise) =>
    !DRAWING_EXERCISE_TYPES.includes(e.type) || strokeKeys.has(String(e.payload.itemKey));
  const taught = new Set(context.taughtItems.map((i) => i.id));
  const usesTaughtOnly = (payload: unknown) =>
    payloadItemIds(payload).every((id) => taught.has(id));

  const exercises: SessionExercise[] = [];
  const seen = new Set<string>();
  const pinned = pinnedQuestions(pinnedFrom);
  const add = (e: SessionExercise, generated = true) => {
    const key = stableJson(e);
    if (seen.has(key) || exercises.length >= max) return false;
    if (generated && pinned.has(questionKey(e))) return false;
    seen.add(key);
    exercises.push(e);
    return true;
  };
  const fits = storedFits(context);
  const swapped = new Set<number>();
  for (const e of stored) {
    if (exercises.length >= max) break;
    if (!fits(e)) continue;
    if (!offDrawing(e.type) && drawable(e)) {
      add({ type: e.type, payload: e.payload }, false);
      continue;
    }
    // Drawing payloads name their character by item key (EX-11, EX-12). One EX-01 per item, so
    // an item's EX-11 and EX-12 do not become two near-identical choices.
    // shortcut: when the plugin makes no EX-01 for the item (too few distractors), the drawing
    // exercise is dropped and the recipe fill below makes up the count; add another recognition
    // fallback if drawing-off learners hit "not enough exercises".
    const item = context.taughtItems.find((i) => i.key === e.payload.itemKey);
    if (!item || swapped.has(item.id)) continue;
    swapped.add(item.id);
    const choice = Object.hasOwn(plugin.generators, CHOICE_TYPE)
      ? (plugin.generators[CHOICE_TYPE]!(item, context) as SessionExercise[])[0]
      : undefined;
    if (choice && usesTaughtOnly(choice.payload)) add(choice);
  }

  const generators = recipe.flatMap((type) =>
    Object.hasOwn(plugin.generators, type) && !offDrawing(type) ? [plugin.generators[type]!] : [],
  );
  if (generators.length > 0 && newItems.length > 0 && exercises.length < target) {
    // Step k takes the recipe's types round-robin (each type gets a turn before any gets a second)
    // and the new items in turn; the item shifts by one every lcm(types, items) steps, so a pass
    // of types × items steps pairs every type with every item. Passes repeat until full, or a pass
    // adds nothing new.
    const types = generators.length;
    const items = newItems.length;
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    const lcm = (types * items) / gcd(types, items);
    // Limit: in a large lesson where a type often generates nothing, the session can reach its
    // target before every new item is covered.
    for (let added = true; added && exercises.length < target;) {
      added = false;
      // Stops at the target, so a lesson over many taught items (listening) stays fast (NFR-02).
      for (let k = 0; k < types * items && exercises.length < target; k++) {
        const generate = generators[k % types]!;
        const item = newItems[(k + Math.floor(k / lcm)) % items]!;
        for (const e of generate(item, context) as SessionExercise[]) {
          if (exercises.length >= target) break;
          if (usesTaughtOnly(e.payload) && drawable(e) && add(e)) added = true;
        }
      }
    }
  }
  return withAnswerClips(plugin, context, exercises);
}

/**
 * Product Spec section 5, SDD section 6: a session that follows a lesson flow (kanji lessons).
 * The stored exercises come first, as in other lessons (up to a session's maximum). Then the steps
 * fill what is left, by priority: for every new item, the `everyItem` steps that are not optional
 * (draw from memory), then one exercise of each facet step (meaning, then reading); then the
 * optional `everyItem` steps (trace); then the `containing` steps over the taught items that contain
 * the new items (words). Up to 15 exercises; then, only while the session is under 10, more rounds
 * of the facet and word steps. The exercises are ordered by step at the end; a stored exercise goes
 * to the step it fits (`storedStep`). Taught-only, no duplicates, drawing off (FR-074) and stroke
 * data (FR-072) as in `fillExercises`. Each card entry of the flow (#237) comes before the
 * exercises of the steps after it: `cards` gives, in flow order, the index of the first of them.
 */
function fillFlow(
  plugin: LanguagePlugin,
  context: GeneratorContext,
  newItems: Item[],
  stored: ExerciseRow[],
  flow: readonly LessonFlowEntry[],
  containing: ReadonlyMap<number, readonly Item[]>,
  drawing: boolean,
  strokeKeys: ReadonlySet<string>,
  // FR-257: a round leaves room for the items it brings back, and holds part of the stored ones.
  limits: { min?: number; max?: number; pinnedFrom?: readonly ExerciseRow[] } = {},
): { exercises: SessionExercise[]; cards: { facet: TeachingCardFacet; before: number }[] } {
  const { min = LESSON_MIN_EXERCISES, max = LESSON_MAX_EXERCISES, pinnedFrom = stored } = limits;
  const taught = new Set(context.taughtItems.map((i) => i.id));
  const usable = (e: SessionExercise) =>
    payloadItemIds(e.payload).every((id) => taught.has(id)) &&
    (!DRAWING_EXERCISE_TYPES.includes(e.type) ||
      (drawing && strokeKeys.has(String(e.payload.itemKey))));
  const placed: { step: number; exercise: SessionExercise }[] = [];
  const seen = new Set<string>();
  const pinned = pinnedQuestions(pinnedFrom);
  const add = (exercise: SessionExercise, step: number, generated = true) => {
    const key = stableJson(exercise);
    if (placed.length >= max || seen.has(key) || !usable(exercise)) return false;
    if (generated && pinned.has(questionKey(exercise))) return false;
    seen.add(key);
    placed.push({ step, exercise });
    return true;
  };
  const generate = (step: LessonFlowStep, item: Item) =>
    Object.hasOwn(plugin.generators, step.type)
      ? (plugin.generators[step.type]!(item, {
          ...context,
          ...(step.facet ? { facet: step.facet } : {}),
        }) as SessionExercise[])
      : [];
  /** Adds the first new exercise of the first of these steps that makes one for the item. */
  const addOne = (steps: { step: LessonFlowStep; index: number }[], item: Item) =>
    steps.some(({ step, index }) => generate(step, item).some((e) => add(e, index)));

  // Stored exercises keep the lesson's own rules (drawing off becomes EX-01).
  const newIds = new Set(newItems.map((i) => i.id));
  // The exercise steps, with their places in the flow (card entries make no exercises).
  const steps = flow.flatMap((step, index) => (isFlowCard(step) ? [] : [{ step, index }]));
  for (const exercise of fillExercises(
    plugin,
    context,
    newItems,
    stored,
    [],
    0,
    max,
    drawing,
    strokeKeys,
  )) {
    add(exercise, storedStep(steps, exercise, newIds), false);
  }

  const required = steps.filter((s) => s.step.everyItem && !s.step.optional);
  const optional = steps.filter((s) => s.step.everyItem && s.step.optional);
  const forNew = steps.filter((s) => !s.step.everyItem && s.step.targets !== 'containing');
  const forContaining = steps.filter((s) => s.step.targets === 'containing');
  // One exercise per facet (meaning, reading), each from the first of its steps that makes one.
  const facets = [...new Set(forNew.map((s) => s.step.facet))].map((facet) =>
    forNew.filter((s) => s.step.facet === facet),
  );
  const containers = [
    ...new Map(newItems.flatMap((i) => containing.get(i.id) ?? []).map((c) => [c.id, c])).values(),
  ];

  for (const step of required) for (const item of newItems) addOne([step], item);
  for (const facetSteps of facets) for (const item of newItems) addOne(facetSteps, item);
  for (const step of optional) for (const item of newItems) addOne([step], item);
  for (const step of forContaining) for (const item of containers) addOne([step], item);

  // A short session (few new items, or few words) gets more of the facet and word steps, in turn.
  const rounds = [
    ...forNew.flatMap((s) => newItems.map((item) => () => addOne([s], item))),
    ...forContaining.flatMap((s) => containers.map((item) => () => addOne([s], item))),
  ];
  for (let added = true; added && placed.length < min;) {
    added = false;
    for (const next of rounds) {
      if (placed.length >= min) break;
      if (next()) added = true;
    }
  }
  placed.sort((a, b) => a.step - b.step);
  return {
    exercises: withAnswerClips(
      plugin,
      context,
      placed.map((p) => p.exercise),
    ),
    cards: flow.flatMap((entry, index) =>
      isFlowCard(entry)
        ? [{ facet: entry.card, before: placed.filter((p) => p.step < index).length }]
        : [],
    ),
  };
}

/**
 * The flow step a stored exercise belongs to: a step of its type, for the new items when the
 * exercise names one (else for the containing items), and of the facet a typed answer tests (in
 * the base language: meaning; in the target language: reading), the facet winning when no target
 * fits. A type the flow does not use goes before the last step.
 */
function storedStep(
  steps: readonly { step: LessonFlowStep; index: number }[],
  exercise: SessionExercise,
  newIds: ReadonlySet<number>,
): number {
  const candidates = steps.filter(({ step }) => step.type === exercise.type);
  if (candidates.length === 0) return steps.at(-1)!.index - 0.5;
  const targets = payloadItemIds(exercise.payload).some((id) => newIds.has(id))
    ? 'new'
    : 'containing';
  const facet =
    exercise.payload.answerLanguage === 'base'
      ? 'meaning'
      : exercise.payload.answerLanguage === 'target'
        ? 'reading'
        : undefined;
  const fits = (s: LessonFlowStep) => (s.targets ?? 'new') === targets;
  return (
    candidates.find(({ step }) => fits(step) && (!facet || step.facet === facet)) ??
    // An authored exercise may name no item in its payload; its facet still places it.
    (facet ? candidates.find(({ step }) => step.facet === facet) : undefined) ??
    candidates.find(({ step }) => fits(step)) ??
    candidates[0]!
  ).index;
}

/**
 * FR-165: the characters drawn from memory (EX-12) in a completed session. A draw-from-memory
 * answer is only reported once every stroke is right, so each one counts; a skipped one (graded
 * null, FR-074) was not drawn.
 */
function drawnItemKeys(
  exercises: readonly SessionExercise[],
  graded: readonly (boolean | null)[],
): string[] {
  return exercises
    .filter((e, i) => e.type === DRAW_MEMORY_TYPE && graded[i] !== null)
    .map((e) => drawMemoryPayloadSchema.parse(e.payload).itemKey);
}

/**
 * FR-053, FR-134: the whole percentage of answered exercises the shared grader counts right
 * (near-misses count). Skipped listening and drawing exercises are left out; with
 * none answered it is 0.
 */
function accuracyOf(graded: readonly (boolean | null)[]): number {
  const answered = graded.filter((g) => g !== null);
  return answered.length === 0
    ? 0
    : Math.round((100 * answered.filter(Boolean).length) / answered.length);
}

/**
 * FR-169, #409: a drill-XP session with nothing answered (every exercise skipped) earns no XP and
 * records no streak day; it still returns the learner's current total and level (read-only lock).
 */
async function awardDrillXp(
  client: Queryable,
  graded: readonly (boolean | null)[],
  award: { userId: number; courseId: number; refId: number | null },
): Promise<XpAward> {
  if (graded.some((g) => g !== null)) return awardXp(client, { ...award, reason: 'drill' });
  const enrollment = await lockEnrollmentForAward(client, award.userId, award.courseId, new Date());
  if (!enrollment) throw new AppError('conflict', 'Not enrolled in this course');
  return {
    xpEarned: 0,
    totalXp: enrollment.total_xp,
    level: levelForXp(enrollment.total_xp),
  };
}

/**
 * FR-053: whether the shared grader counts each response right (near-misses count); null for a
 * skipped listening (FR-134, FR-135) or drawing (FR-074) exercise, which counts neither way.
 */
function gradeAll(
  exercises: SessionExercise[],
  responses: CompletionResponse[],
  plugin: LanguagePlugin,
): (boolean | null)[] {
  if (responses.length !== exercises.length) {
    throw new AppError('validation_failed', 'Send one response per exercise', [
      { location: 'body', path: ['responses'], message: `Expected ${exercises.length} responses` },
    ]);
  }
  return exercises.map((exercise, i) => {
    const response = responses[i]!;
    if ('skipped' in response) {
      if (
        LISTENING_EXERCISE_TYPES.includes(exercise.type) ||
        DRAWING_EXERCISE_TYPES.includes(exercise.type)
      )
        return null;
      throw new AppError(
        'validation_failed',
        'Only listening and drawing exercises can be skipped',
        [{ location: 'body', path: ['responses', i], message: 'Not an exercise to skip' }],
      );
    }
    try {
      return gradeResponse(exercise, response, plugin).result !== 'wrong';
    } catch (err) {
      // A malformed payload or answer, or a second attempt that was not allowed; anything else
      // the grader or plugin throws is a server fault (500).
      if (!(err instanceof z.ZodError || err instanceof SecondAttemptError)) throw err;
      throw new AppError('validation_failed', 'A response is not a valid answer', [
        { location: 'body', path: ['responses', i], message: 'Not a valid answer' },
      ]);
    }
  });
}

/**
 * FR-052, NFR-20: runs a completion in one transaction. With an Idempotency-Key, a repeat of the
 * same request gets the first response and changes nothing; the key is saved with the result.
 * Review answers use it too (#369).
 */
export function completeOnce<T extends object>(
  db: Pool,
  userId: ScopedUserId,
  idempotencyKey: string | undefined,
  request: unknown,
  parse: (saved: unknown) => T,
  complete: (client: Queryable) => Promise<T>,
): Promise<T> {
  const requestHash = createHash('sha256').update(stableJson(request)).digest('hex');
  return withTransaction(db, async (client) => {
    if (idempotencyKey !== undefined) {
      await q.lockIdempotencyKey(client, userId, idempotencyKey);
      const saved = await q.findIdempotencyKey(client, userId, idempotencyKey);
      if (saved) {
        if (saved.request_hash !== requestHash) {
          throw new AppError(
            'idempotency_conflict',
            'This Idempotency-Key was already used for a different request',
          );
        }
        return parse(saved.response);
      }
    }
    const result = await complete(client);
    if (idempotencyKey !== undefined) {
      await q.insertIdempotencyKey(client, userId, idempotencyKey, requestHash, result);
    }
    return result;
  });
}

/**
 * FR-051 to FR-053, NFR-20: completes the learner's session in one transaction. The server
 * re-grades every response with the shared grader; then it records lesson progress, awards XP,
 * records a finished unit and uses the session up. A unit challenge session completes here too
 * (FR-058, `completeChallenge`). With an Idempotency-Key, a repeat of the same request gets the
 * first response and changes nothing (FR-052).
 */
export async function completeSession(
  db: Pool,
  userId: ScopedUserId,
  sessionId: number,
  request: LessonCompletionRequest,
  idempotencyKey: string | undefined,
  srsIntervalHours: readonly number[],
  challengeMinSentences: number,
): Promise<
  | LessonCompletion
  | UnitChallengeCompletion
  | DrillCompletion
  | TopicCompletion
  | StoryCompletion
  | PracticeModeCompletion
  | StudyListCompletion
  | ComponentCompletion
  | ListeningCompletion
  | CharacterPracticeCompletion
> {
  return completeOnce(
    db,
    userId,
    idempotencyKey,
    { sessionId, body: request },
    // A response saved before achievements existed has none.
    (saved) => lessonOrChallengeCompletionSchema.parse({ achievements: [], ...(saved as object) }),
    async (client) => {
      const session = await q.lockOwnSession(client, userId, sessionId);
      const body = withSavedAnswers(session, request);
      if (session?.item_id) return completeDrill(client, userId, session, body);
      if (session?.story_id) return completeStory(client, userId, session, body);
      if (session?.topic_id) {
        return completeTopic(client, userId, session, body, srsIntervalHours);
      }
      if (session?.practice_mode?.startsWith(COMPONENT_MODE)) {
        return completeComponent(client, userId, session, body, srsIntervalHours);
      }
      if (session?.practice_mode?.startsWith(LISTENING_MODE)) {
        return completeListening(client, userId, session, body, srsIntervalHours);
      }
      if (session?.practice_mode?.startsWith(CHARACTER_MODE)) {
        return completeCharacterPractice(client, userId, session, body);
      }
      if (session?.course_id) return completePracticeMode(client, userId, session, body);
      if (session?.study_list_id) {
        return completeStudyList(client, userId, session, body, srsIntervalHours);
      }
      if (session && isChallenge(session)) {
        return completeChallenge(
          client,
          userId,
          session,
          body,
          srsIntervalHours,
          challengeMinSentences,
        );
      }
      if (!session?.lesson_id) throw new AppError('not_found', 'Lesson session not found');
      const lesson = await q.findLesson(client, session.lesson_id);
      if (!lesson) throw new AppError('not_found', 'Lesson not found');
      const { exercises } = lessonSessionStateSchema.parse(session.state);
      const graded = gradeAll(exercises, body.responses, languagePlugins.get(lesson.plugin));
      const accuracy = accuracyOf(graded);

      // FR-257: the server counts the rounds. The last one completes the lesson; the ones before
      // it earn round XP and add the items to reviews, but record no lesson progress.
      const counted = await q.recordLessonRound(client, userId, lesson.id);
      const completed = counted === null || counted >= lesson.rounds;
      let xp: XpAward;
      let unitDone = false;
      if (completed) {
        await q.upsertLessonProgress(client, userId, lesson.id, accuracy);
        await q.deleteLessonRounds(client, userId, lesson.id);
        xp = await awardLessonXp(client, userId, lesson.id, accuracy, lesson.type);
        unitDone = await q.insertUnitCompletionIfDone(client, userId, lesson.id);
      } else {
        xp = await awardXp(client, {
          userId,
          courseId: lesson.course_id,
          reason: 'lesson_round',
          refId: lesson.id,
        });
      }
      await createReviewEntries(
        client,
        userId,
        lesson.type,
        await q.listLessonItems(client, lesson.id),
        languagePlugins.get(lesson.plugin),
        srsIntervalHours,
      );
      await recordDrawnCharacters(client, userId, drawnItemKeys(exercises, graded));
      await q.deleteSession(client, session.id);
      // FR-169: a perfect lesson has no exercise marked incorrect; skipped listening exercises
      // (FR-134) don't count, but a lesson with nothing answered (accuracy 0) is not perfect.
      await grantEarnedBoosters(client, userId, xp.xpEarned, [
        ...(accuracy === 100 ? (['perfect_lesson'] as const) : []),
        ...(unitDone ? (['unit_complete'] as const) : []),
      ]);
      // FR-165: last, so every metric sees this completion's writes.
      const achievements = await evaluateAchievements(
        client,
        userId,
        LESSON_METRICS,
        lesson.course_id,
      );

      return {
        lessonId: lesson.id,
        accuracy,
        roundsDone: completed ? lesson.rounds : counted,
        rounds: lesson.rounds,
        ...xp,
        path: await getPath(client, userId, lesson.course_id, false, challengeMinSentences),
        achievements,
      };
    },
  );
}

/**
 * FR-024, FR-260: the learner's unexpired test-out session for the unit, or a new one. Only a
 * unit the path offers a test-out for (open, not finished) can be started.
 */
export async function startTestOut(
  db: Pool,
  userId: ScopedUserId,
  unitId: number,
  challengeMinSentences: number,
): Promise<TestOutSession> {
  const unit = await q.findUnit(db, unitId);
  if (!unit) throw new AppError('not_found', 'Unit not found');
  const pathUnit = (
    await getPath(db, userId, unit.course_id, false, challengeMinSentences)
  ).sections
    .flatMap((s) => s.units)
    .find((u) => u.id === unitId);
  if (!pathUnit) throw new AppError('not_found', 'Unit not found');
  if (pathUnit.lessons[0]!.state === 'locked') {
    throw new AppError('forbidden', 'This unit is still locked');
  }
  if (!pathUnit.testOutAvailable) throw new AppError('conflict', 'This unit is already finished');
  if (!(await q.isEnrolled(db, userId, unit.course_id))) {
    throw new AppError('conflict', 'Not enrolled in this course');
  }

  const row = await withTransaction(db, async (client) => {
    await q.lockUnitSessions(client, userId, unitId);
    return (
      (await q.resumeOpenUnitSession(client, userId, unitId, false, TEST_OUT_RESUME_HOURS)) ??
      q.insertUnitSession(
        client,
        userId,
        unitId,
        await buildTestOutState(client, unit, await drawingOn(client, userId)),
        TEST_OUT_RESUME_HOURS,
      )
    );
  });
  return {
    id: row.id,
    unitId,
    unitTitle: unit.title,
    expiresAt: row.expires_at.toISOString(),
    sectionLevel: unit.level_code,
    plugin: unit.plugin,
    ...testOutStateSchema.parse(row.state),
  };
}

/**
 * FR-259, FR-260: the learner's unexpired test-out session for the section, or a new one over its
 * units not finished yet. Only a section the path offers a test-out for can be started.
 */
export async function startSectionTestOut(
  db: Pool,
  userId: ScopedUserId,
  sectionId: number,
  challengeMinSentences: number,
): Promise<SectionTestOutSession> {
  const section = await q.findSection(db, sectionId);
  if (!section) throw new AppError('not_found', 'Section not found');
  const pathSection = (
    await getPath(db, userId, section.course_id, false, challengeMinSentences)
  ).sections.find((s) => s.id === sectionId);
  if (!pathSection) throw new AppError('not_found', 'Section not found');
  if (pathSection.units[0]!.lessons[0]!.state === 'locked') {
    throw new AppError('forbidden', 'This section is still locked');
  }
  if (!pathSection.testOutAvailable) {
    throw new AppError('conflict', 'This section has fewer than two units left to test out of');
  }
  if (!(await q.isEnrolled(db, userId, section.course_id))) {
    throw new AppError('conflict', 'Not enrolled in this course');
  }

  const row = await withTransaction(db, async (client) => {
    await q.lockSectionSessions(client, userId, sectionId);
    return (
      (await q.resumeOpenSectionSession(client, userId, sectionId)) ??
      q.insertSectionSession(
        client,
        userId,
        sectionId,
        await buildSectionTestOutState(
          client,
          section,
          await q.listUnfinishedUnitIds(client, userId, sectionId),
          await drawingOn(client, userId),
        ),
      )
    );
  });
  return {
    id: row.id,
    sectionId,
    sectionTitle: section.title,
    expiresAt: row.expires_at.toISOString(),
    sectionLevel: section.level_code,
    plugin: section.plugin,
    ...sectionTestOutStateSchema.parse(row.state),
  };
}

/** What a test-out session tests: its unit, or the units its section's state names (FR-259). */
async function testedOutOf(client: Queryable, session: LessonSessionRow | null) {
  if (session?.section_id) {
    const context = await q.findSection(client, session.section_id);
    if (!context) throw new AppError('not_found', 'Section not found');
    const { exercises, unitIds } = sectionTestOutStateSchema.parse(session.state);
    const reason = 'section_test_out' as const;
    return { context, exercises, unitIds, reason, result: { sectionId: context.id } };
  }
  if (!session?.unit_id || isChallenge(session)) {
    throw new AppError('not_found', 'Test-out session not found');
  }
  const context = await q.findUnit(client, session.unit_id);
  if (!context) throw new AppError('not_found', 'Unit not found');
  const { exercises } = testOutStateSchema.parse(session.state);
  const reason = 'test_out' as const;
  return { context, exercises, unitIds: [context.id], reason, result: { unitId: context.id } };
}

/** FR-050: how long a session that is no test-out is kept (the queries say `24 hours`). */
const SESSION_RESUME_HOURS = 24;

/** A unit or section test-out; a unit challenge is none. */
const isTestOut = (session: LessonSessionRow) =>
  session.section_id !== null || (session.unit_id !== null && !isChallenge(session));

/** What every session's state holds, whatever its kind. */
const answeredStateSchema = z.object({
  exercises: z.array(sessionExerciseSchema),
  answers: sessionAnswersSchema.optional(),
});

/**
 * FR-260, FR-262 (#456, #477): keeps one checked answer of a session in progress, so a refresh or
 * a closed tab does not lose it. It is graded only to refuse an answer that completion could not
 * grade; nothing about the result is decided or returned here. `kind` is the route's: a test-out
 * and any other session have their own, as for completing.
 */
export async function saveAnswer(
  db: Pool,
  userId: ScopedUserId,
  kind: 'testOut' | 'lesson',
  sessionId: number,
  index: number,
  response: CompletionResponse,
): Promise<void> {
  await withTransaction(db, async (client) => {
    const session = await q.lockOwnSession(client, userId, sessionId);
    const course = session && (await q.findSessionPlugin(client, sessionId));
    if (!course || isTestOut(session) !== (kind === 'testOut')) {
      throw new AppError('not_found', 'Session not found');
    }
    const exercise = answeredStateSchema.parse(session.state).exercises[index];
    if (!exercise) throw new AppError('not_found', 'Exercise not found');
    gradeAll([exercise], [response], languagePlugins.get(course.plugin));
    const hours = kind === 'testOut' ? TEST_OUT_RESUME_HOURS : SESSION_RESUME_HOURS;
    await q.saveSessionAnswer(client, sessionId, index, response, hours);
  });
}

/**
 * FR-247 (#394): the clip of a listening exercise about a value the plugin made up, from the
 * learner's own session. An item's or a sentence's clip has its own route (FR-131).
 */
export async function sessionClip(
  db: Pool,
  userId: ScopedUserId,
  sessionId: number,
  index: number,
  media: Parameters<typeof spokenClip>[0],
): Promise<Buffer> {
  const session = await q.findOwnSessionState(db, userId, sessionId);
  const exercise = session && answeredStateSchema.parse(session.state).exercises[index];
  const audio = listeningAudioSchema.safeParse(exercise?.payload.audio).data;
  const course = audio && (await q.findSessionPlugin(db, sessionId));
  if (!course || audio.itemId || audio.sentenceId) {
    throw new AppError('not_found', 'No such clip');
  }
  return spokenClip(media, languagePlugins.get(course.plugin), audio);
}

/** #394: listening exercises about made-up values, each told where the session's clip of it is. */
const withSessionClips = (sessionId: number, exercises: SessionExercise[]): SessionExercise[] =>
  exercises.map((exercise, index) => {
    const audio = listeningAudioSchema.safeParse(exercise.payload.audio).data;
    if (!audio || audio.itemId || audio.sentenceId) return exercise;
    const payload = { ...exercise.payload, audio: { ...audio, sessionClip: { sessionId, index } } };
    return { ...exercise, payload };
  });

/** FR-260, FR-262: the responses to grade: an answer saved while playing is the one that counts. */
function withSavedAnswers<T extends { responses: CompletionResponse[] }>(
  session: LessonSessionRow | null,
  body: T,
): T {
  const answers = session && answeredStateSchema.parse(session.state).answers;
  if (!answers) return body;
  return { ...body, responses: body.responses.map((r, i) => answers[i] ?? r) };
}

/**
 * FR-024, FR-259, FR-021, FR-052, NFR-20: completes a unit or section test-out in one transaction,
 * re-graded on the server. At 85% or better the units tested are finished by test-out (their
 * lessons open, the next unit unlocks) and it earns test-out XP; below, nothing changes. Either
 * way the session is used up.
 */
export async function completeTestOut(
  db: Pool,
  userId: ScopedUserId,
  sessionId: number,
  body: TestOutCompletionRequest,
  idempotencyKey: string | undefined,
  srsIntervalHours: readonly number[],
  challengeMinSentences: number,
): Promise<TestOutCompletion | SectionTestOutCompletion> {
  return completeOnce(
    db,
    userId,
    idempotencyKey,
    { testOutSessionId: sessionId, body },
    (saved) =>
      unitOrSectionTestOutCompletionSchema.parse({ achievements: [], ...(saved as object) }),
    async (client) => {
      const session = await q.lockOwnSession(client, userId, sessionId);
      const { context, exercises, unitIds, reason, result } = await testedOutOf(client, session);
      const plugin = languagePlugins.get(context.plugin);
      const graded = gradeAll(exercises, withSavedAnswers(session, body).responses, plugin);
      const accuracy = accuracyOf(graded);
      // #382: pass on the exact ratio; the rounded accuracy is for display (11/13 rounds to 85).
      const answered = graded.filter((g) => g !== null);
      const passed =
        answered.length > 0 &&
        answered.filter(Boolean).length * 100 >= TEST_OUT_PASS_ACCURACY * answered.length;

      const xp = await recordTestOut(client, {
        userId,
        courseId: context.course_id,
        unitIds,
        passed,
        reason,
        refId: context.id,
      });
      // FR-110: a pass puts the units' items into reviews, as completing their lessons would.
      for (const unitId of passed ? unitIds : []) {
        for (const lesson of await q.listUnitLessons(client, unitId)) {
          await createReviewEntries(
            client,
            userId,
            lesson.type,
            await q.listLessonItems(client, lesson.id),
            plugin,
            srsIntervalHours,
          );
        }
      }
      // FR-165: a failed test-out changes no progress, its drawings included.
      if (passed) await recordDrawnCharacters(client, userId, drawnItemKeys(exercises, graded));
      await q.deleteSession(client, sessionId);
      // FR-169: a pass that finished a unit (and so earned test-out XP) completes it.
      await grantEarnedBoosters(
        client,
        userId,
        xp.xpEarned,
        xp.xpEarned > 0 ? ['unit_complete'] : [],
      );
      // FR-165: last, so every metric sees this completion's writes.
      const achievements = await evaluateAchievements(
        client,
        userId,
        TEST_OUT_METRICS,
        context.course_id,
      );

      return {
        ...result,
        accuracy,
        passed,
        ...xp,
        path: await getPath(client, userId, context.course_id, false, challengeMinSentences),
        achievements,
      };
    },
  );
}

/** FR-057: a unit challenge session (its state is marked `challenge`; a test-out's is not). */
const isChallenge = (session: LessonSessionRow) =>
  session.unit_id !== null && Object.hasOwn(session.state, 'challenge');

/**
 * FR-057, FR-050: the learner's unexpired challenge session for the unit, or a new one. Only a
 * unit the path offers a challenge for (completed, with enough challenging sentences) can start
 * one; the challenge is never required for anything, so starting it changes no progress.
 */
export async function startChallenge(
  db: Pool,
  userId: ScopedUserId,
  unitId: number,
  challengeMinSentences: number,
): Promise<UnitChallengeSession> {
  const unit = await q.findUnit(db, unitId);
  if (!unit) throw new AppError('not_found', 'Unit not found');
  const path = await getPath(db, userId, unit.course_id, false, challengeMinSentences);
  const pathUnit = path.sections.flatMap((s) => s.units).find((u) => u.id === unitId);
  if (!pathUnit) throw new AppError('not_found', 'Unit not found');
  if (!pathUnit.challengeAvailable) {
    throw new AppError('conflict', 'This unit offers no challenge');
  }
  if (!(await q.isEnrolled(db, userId, unit.course_id))) {
    throw new AppError('conflict', 'Not enrolled in this course');
  }

  const row = await withTransaction(db, async (client) => {
    await q.lockUnitSessions(client, userId, unitId);
    const resumed = await q.resumeOpenUnitSession(
      client,
      userId,
      unitId,
      true,
      SESSION_RESUME_HOURS,
    );
    if (resumed) return resumed;
    // Only this unit's pool is needed, so only it counts as completed here.
    const units = path.sections.flatMap((s) =>
      s.units.map((u) => ({
        id: u.id,
        levelCode: s.levelCode,
        lessonIds: u.lessons.map((l) => l.id),
        completed: u.id === unitId,
      })),
    );
    const pool = (await challengePools(client, unit.course_id, units)).get(unitId) ?? [];
    return q.insertUnitSession(
      client,
      userId,
      unitId,
      await buildChallengeState(client, unit, pool),
      SESSION_RESUME_HOURS,
    );
  });
  const state = unitChallengeStateSchema.parse(row.state);
  return {
    id: row.id,
    challenge: true,
    unitId,
    unitTitle: unit.title,
    expiresAt: row.expires_at.toISOString(),
    sectionLevel: unit.level_code,
    plugin: unit.plugin,
    exercises: state.exercises,
    answers: state.answers,
  };
}

/**
 * FR-058, NFR-20: completes a unit challenge inside `completeSession`'s transaction: re-graded
 * like a lesson, 1.5 times a lesson's XP, and answers on the learner's due items applied as review
 * answers. It writes no lesson progress or unit completion, so unlocking never depends on it.
 */
async function completeChallenge(
  client: Queryable,
  userId: ScopedUserId,
  session: LessonSessionRow,
  body: LessonCompletionRequest,
  srsIntervalHours: readonly number[],
  challengeMinSentences: number,
): Promise<UnitChallengeCompletion> {
  const unit = await q.findUnit(client, session.unit_id!);
  if (!unit) throw new AppError('not_found', 'Unit not found');
  const { exercises, itemIds } = unitChallengeStateSchema.parse(session.state);
  const plugin = languagePlugins.get(unit.plugin);
  const graded = gradeAll(exercises, body.responses, plugin);
  const accuracy = accuracyOf(graded);

  const xp = await awardChallengeXp(client, {
    userId,
    courseId: unit.course_id,
    unitId: unit.id,
    accuracy,
  });
  const items = new Map((await q.listItemsByIds(client, itemIds)).map((r) => [r.id, toItem(r)]));
  await applyReviewAnswers(
    client,
    userId,
    exercises.flatMap((exercise, i) => {
      const item = items.get(itemIds[i]!);
      const correct = graded[i]!;
      return item && correct !== null ? [{ item, exercise, correct }] : [];
    }),
    plugin,
    srsIntervalHours,
  );
  await q.deleteSession(client, session.id);
  // FR-169: a challenge is not a lesson or a unit; only its XP can reach the daily goal or streak.
  await grantEarnedBoosters(client, userId, xp.xpEarned, []);
  // FR-165: a challenge changes what a review does (answers, stages) plus XP; last, as above.
  const achievements = await evaluateAchievements(client, userId, REVIEW_METRICS, unit.course_id);
  return {
    unitId: unit.id,
    accuracy,
    ...xp,
    path: await getPath(client, userId, unit.course_id, false, challengeMinSentences),
    achievements,
  };
}

/**
 * FR-094, FR-050: the learner's unexpired drill on the item, or a new one of 10 exercises. Nothing
 * is locked (owner decision on #76): an item the learner has not learned yet starts with its
 * teaching card, and the session says where the path teaches it. Only items a published lesson
 * teaches, in a course the learner is enrolled in, can be drilled; any other item is 404.
 */
export async function startDrill(
  db: Pool,
  userId: ScopedUserId,
  key: string,
): Promise<DrillSession> {
  const row = await q.findDrillItem(db, userId, key);
  if (!row) throw new AppError('not_found', 'Item not found');
  // 404, not 409: an item of a course the learner is not in must not confirm the key exists.
  if (!(await q.isEnrolled(db, userId, row.course_id))) {
    throw new AppError('not_found', 'Item not found');
  }
  if (row.lesson_id === null) {
    throw new AppError('conflict', 'No lesson teaches this item yet, so it has no drill');
  }
  const lesson = (await q.findLesson(db, row.lesson_id))!;
  const item = toItem(row);
  const beyond = row.learned ? null : { levelCode: row.section_level!, unitTitle: row.unit_title! };
  const session = await withTransaction(db, async (client) => {
    await q.lockItemSessions(client, userId, item.id);
    return (
      (await q.resumeOpenItemSession(client, userId, item.id)) ??
      q.insertItemSession(
        client,
        userId,
        item.id,
        await buildDrillState(client, item, lesson, beyond, await drawingOn(client, userId)),
      )
    );
  });
  return {
    id: session.id,
    item,
    expiresAt: session.expires_at.toISOString(),
    sectionLevel: lesson.level_code,
    plugin: lesson.plugin,
    ...drillStateSchema.parse(session.state),
  };
}

/**
 * FR-094, SDD section 6: a drill's exercises are built like its teaching lesson's, for the item
 * alone: its item-level exercises (those reviews use), then the generators of the lesson type's
 * recipe and of the item's review facets, asked for each facet, with the items taught by the end
 * of that lesson as distractors (FR-048). Also the item's teaching card (FR-041), with its
 * examples as a lesson would show them. Shared by drills and topic sessions (FR-245).
 */
async function itemPractice(
  db: Queryable,
  item: Item,
  lesson: q.LessonContextRow,
  drawing: boolean,
  max: number,
  family: readonly Item[] = [],
  only?: readonly string[],
): Promise<{ made: SessionExercise[]; card: LessonSessionState['teachingCards'][number] }> {
  const plugin = languagePlugins.get(lesson.plugin);
  // FR-248: a component's family are distractors too, at the item's level so the plugin takes
  // them whatever level teaches them (look-alikes, taught or not).
  const kin = family
    .filter((f) => f.id !== item.id)
    .map((f) => ({ ...f, levelCode: item.levelCode }));
  const taughtItems = [
    ...kin,
    ...(await q.listTaughtItems(db, lesson.id))
      .map(toItem)
      .filter((t) => !kin.some((f) => f.id === t.id)),
  ];
  const sentences = await q.listSentences(
    db,
    lesson.course_id,
    lesson.level_code,
    [item.id],
    taughtItems.map((i) => i.id),
  );
  const strokeKeys = await q.listStrokeItemKeys(db, [item.id]);
  // FR-110: as in reviews, every facet of the item is asked, with its review exercise types too.
  const facets = plugin.reviewFacets(item.type, item);
  const generators = Object.fromEntries(
    Object.entries(plugin.generators).map(([type, generate]) => [
      type,
      (target: Item, context: GeneratorContext) =>
        [undefined, ...Object.keys(facets)].flatMap((facet) =>
          generate(target, facet === undefined ? context : { ...context, facet }),
        ),
    ]),
  );
  const made = fillExercises(
    { ...plugin, generators },
    { sectionLevel: lesson.level_code, taughtItems, sentences },
    [item],
    // FR-254: stored and pinned exercises obey `only` too (a pinned EX-04 would show the text).
    (await listStoredReviewExercises(db, [item.id])).filter((e) => !only || only.includes(e.type)),
    // FR-254: a listening session asks only the listening types.
    only ?? [...new Set([...lessonRecipes[lesson.type], ...Object.values(facets).flat()])],
    max,
    max,
    drawing,
    strokeKeys,
  );
  const examples = sentences
    .filter((s) => s.tokens.some((t) => t.itemId === item.id) || s.grammar.includes(item.key))
    .slice(0, lesson.type === 'grammar' ? 2 : 1)
    .map((s) => ({
      sentenceId: s.id,
      text: s.text,
      translation: s.translation,
      tiles: s.tokens,
      credit: s.credit,
    }));
  const card = teachingCardSchema.parse({
    item,
    examples,
    strokeAnimation:
      lesson.type === 'kanji' && plugin.features.strokeDrawing && strokeKeys.has(item.key),
  });
  return { made, card };
}

/**
 * FR-094: 10 exercises on the item (`itemPractice`); too few distinct exercises are repeated in
 * turn up to 10. A teaching card first when the learner has not learned the item (FR-041).
 */
async function buildDrillState(
  db: Queryable,
  item: Item,
  lesson: q.LessonContextRow,
  beyond: DrillState['beyond'],
  drawing: boolean,
): Promise<DrillState> {
  const { made, card } = await itemPractice(db, item, lesson, drawing, DRILL_EXERCISES);
  if (made.length === 0) {
    throw new AppError('conflict', 'This item has no exercises for a drill yet');
  }
  const exercises = Array.from({ length: DRILL_EXERCISES }, (_, i) => made[i % made.length]!);
  const teachingCards = beyond ? [card] : [];
  return drillStateSchema.parse({ drill: true, teachingCards, exercises, beyond });
}

/**
 * FR-094, NFR-20: completes a drill inside `completeSession`'s transaction: re-graded like a
 * lesson, then drill XP. Practising writes no review answers and no path progress (owner decision
 * on #76), so nothing but XP depends on it.
 */
async function completeDrill(
  client: Queryable,
  userId: ScopedUserId,
  session: LessonSessionRow,
  body: LessonCompletionRequest,
): Promise<DrillCompletion> {
  const [item] = await q.listItemsByIds(client, [session.item_id!]);
  if (!item) throw new AppError('not_found', 'Item not found');
  const course = await findCourse(client, item.course_id);
  if (!course) throw new AppError('not_found', 'Course not found');
  const { exercises } = drillStateSchema.parse(session.state);
  const graded = gradeAll(exercises, body.responses, languagePlugins.forCourse(course));
  const accuracy = accuracyOf(graded);
  const xp = await awardDrillXp(client, graded, {
    userId,
    courseId: item.course_id,
    refId: item.id,
  });
  await q.deleteSession(client, session.id);
  // FR-169: a drill is not a lesson or a unit; only its XP can reach the daily goal or streak.
  await grantEarnedBoosters(client, userId, xp.xpEarned, []);
  // FR-165: only XP changed; last, so the metrics see the award.
  const achievements = await evaluateAchievements(
    client,
    userId,
    ['streak_days', 'xp_in_week'],
    item.course_id,
  );
  return { itemKey: item.key, accuracy, ...xp, achievements };
}

/** FR-245: the most words one topic session practises. */
const TOPIC_SESSION_WORDS = 5;

/**
 * FR-245, FR-050: the learner's unexpired session on the topic, or a new one of 10 exercises.
 * Nothing is locked (owner decision on #288): words the learner has not learned yet are
 * practised too, each after its teaching card, and the session says where the path teaches the
 * first of them. Only topics of a course the learner is enrolled in can be practised; any other
 * topic is 404.
 */
export async function startTopicSession(
  db: Pool,
  userId: ScopedUserId,
  key: string,
): Promise<TopicSession> {
  const topic = await q.findTopic(db, key);
  if (!topic) throw new AppError('not_found', 'Topic not found');
  if (!(await q.isEnrolled(db, userId, topic.course_id))) {
    throw new AppError('not_found', 'Topic not found');
  }
  const row = await withTransaction(db, async (client) => {
    await q.lockTopicSessions(client, userId, topic.id);
    return (
      (await q.resumeOpenTopicSession(client, userId, topic.id)) ??
      q.insertTopicSession(
        client,
        userId,
        topic.id,
        await buildTopicState(client, userId, topic.id, await drawingOn(client, userId)),
      )
    );
  });
  // Parsing drops `itemIds`, which only completion needs.
  return topicSessionSchema.parse({
    ...topicStateSchema.parse(row.state),
    id: row.id,
    topicKey: topic.key,
    topicTitle: topic.title,
    expiresAt: row.expires_at.toISOString(),
    plugin: topic.plugin,
  });
}

async function buildTopicState(
  db: Queryable,
  userId: number,
  topicId: number,
  drawing: boolean,
): Promise<TopicState> {
  const words = await q.listTopicPracticeWords(db, userId, topicId);
  return topicStateSchema.parse({
    topic: true,
    ...(await buildItemSetState(db, words, drawing, 'This topic has no words to practise yet')),
  });
}

/**
 * FR-245, FR-248, SDD section 6: up to 5 of the taught words (a topic's, a component's family),
 * due ones first (so the session helps reviews), the rest at random. Each word's exercises are
 * built as a drill's (`itemPractice`, with `family` as distractors); the session takes one per
 * word in turn, repeating in turn, up to 10. A word the learner has not learned gets its teaching
 * card first (FR-041).
 */
async function buildItemSetState(
  db: Queryable,
  words: q.PracticeItemRow[],
  drawing: boolean,
  none: string,
  family: readonly Item[] = [],
  only?: readonly string[],
): Promise<Omit<TopicState, 'topic'>> {
  const order = words
    .map((word) => ({ word, rank: Math.random() }))
    .sort((a, b) => Number(b.word.due) - Number(a.word.due) || a.rank - b.rank)
    .map(({ word }) => word);
  const picked: {
    word: (typeof words)[number];
    level: string;
    made: SessionExercise[];
    card: LessonSessionState['teachingCards'][number];
  }[] = [];
  for (const word of order) {
    if (picked.length >= TOPIC_SESSION_WORDS) break;
    const lesson = (await q.findLesson(db, word.lesson_id))!;
    const { made, card } = await itemPractice(
      db,
      toItem(word),
      lesson,
      drawing,
      DRILL_EXERCISES,
      family,
      only,
    );
    if (made.length > 0) {
      // FR-254: the session uses a word's first exercises, so mix the types in turn per word
      // (`made` lists all of the first type first).
      const byType = only?.map((type) => made.filter((e) => e.type === type));
      const mixed = byType
        ? Array.from({ length: made.length }, (_, r) => byType.map((g) => g[r]))
            .flat()
            .filter((e): e is SessionExercise => e !== undefined)
        : made;
      picked.push({ word, level: lesson.level_code, made: mixed, card });
    }
  }
  if (picked.length === 0) throw new AppError('conflict', none);
  const exercises: SessionExercise[] = [];
  const itemIds: number[] = [];
  for (let i = 0; exercises.length < DRILL_EXERCISES; i++) {
    const { word, made } = picked[i % picked.length]!;
    exercises.push(made[Math.floor(i / picked.length) % made.length]!);
    itemIds.push(word.id);
  }
  // Owner decision on #288: the notice names the earliest place on the path among the new words.
  const unlearned = picked.filter((p) => !p.word.learned);
  const first = unlearned.map((p) => p.word).sort((a, b) => words.indexOf(a) - words.indexOf(b))[0];
  return {
    teachingCards: unlearned.map((p) => p.card),
    exercises,
    itemIds,
    beyond: first ? { levelCode: first.section_level, unitTitle: first.unit_title } : null,
    sectionLevel: picked[0]!.level,
  };
}

/**
 * FR-245, NFR-20: completes a topic session inside `completeSession`'s transaction: re-graded
 * like a lesson, drill XP (reason `drill`, no ref_id: a drill's ref_id is an item), and answers
 * on the learner's due items applied as review answers (FR-058). Words without review entries are
 * never staged, and no path progress is written (owner decisions on #288).
 */
async function completeTopic(
  client: Queryable,
  userId: ScopedUserId,
  session: LessonSessionRow,
  body: LessonCompletionRequest,
  srsIntervalHours: readonly number[],
): Promise<TopicCompletion> {
  const topic = await q.findTopicById(client, session.topic_id!);
  if (!topic) throw new AppError('not_found', 'Topic not found');
  const done = await completeItemSet(
    client,
    userId,
    session,
    body,
    srsIntervalHours,
    topic.course_id,
    languagePlugins.get(topic.plugin),
    topicStateSchema.parse(session.state),
  );
  return { topicKey: topic.key, ...done };
}

/** FR-245, FR-248: completes a topic or component session (see `completeTopic`). */
async function completeItemSet(
  client: Queryable,
  userId: ScopedUserId,
  session: LessonSessionRow,
  body: LessonCompletionRequest,
  srsIntervalHours: readonly number[],
  courseId: number,
  plugin: LanguagePlugin,
  { exercises, itemIds }: Pick<TopicState, 'exercises' | 'itemIds'>,
): Promise<Omit<TopicCompletion, 'topicKey'>> {
  const graded = gradeAll(exercises, body.responses, plugin);
  const accuracy = accuracyOf(graded);
  const xp = await awardDrillXp(client, graded, { userId, courseId, refId: null });
  const items = new Map((await q.listItemsByIds(client, itemIds)).map((r) => [r.id, toItem(r)]));
  // Only due facets count (`applyReviewAnswers`), so a word with no review entries is untouched.
  await applyReviewAnswers(
    client,
    userId,
    exercises.flatMap((exercise, i) => {
      const item = items.get(itemIds[i]!);
      const correct = graded[i]!;
      return item && correct !== null ? [{ item, exercise, correct }] : [];
    }),
    plugin,
    srsIntervalHours,
  );
  await q.deleteSession(client, session.id);
  // FR-169: not a lesson or a unit; only its XP can reach the daily goal or streak.
  await grantEarnedBoosters(client, userId, xp.xpEarned, []);
  // FR-165: answers and stages may change, plus XP; last, so the metrics see the writes.
  const achievements = await evaluateAchievements(client, userId, REVIEW_METRICS, courseId);
  return { accuracy, ...xp, achievements };
}

/**
 * FR-253, FR-050: the learner's unexpired question session on the story, or a new one: a choice
 * exercise (EX-01) per question, options shuffled. 409 when the story has no questions.
 */
export async function startStorySession(
  db: Pool,
  userId: ScopedUserId,
  key: string,
): Promise<StorySession> {
  const story = await q.findStory(db, key);
  if (!story || !(await q.isEnrolled(db, userId, story.course_id))) {
    throw new AppError('not_found', 'Story not found');
  }
  if (story.questions.length === 0) throw new AppError('conflict', 'This story has no questions');
  const row = await withTransaction(db, async (client) => {
    await q.lockStorySessions(client, userId, story.id);
    return (
      (await q.resumeOpenStorySession(client, userId, story.id)) ??
      q.insertStorySession(client, userId, story.id, buildStoryState(story.questions))
    );
  });
  return storySessionSchema.parse({
    ...storyStateSchema.parse(row.state),
    id: row.id,
    storyKey: story.key,
    storyTitle: story.title,
    expiresAt: row.expires_at.toISOString(),
    plugin: story.plugin,
  });
}

function buildStoryState(questions: q.StoryContextRow['questions']): StoryState {
  return storyStateSchema.parse({
    story: true,
    teachingCards: [],
    exercises: questions.map(({ prompt, answer, wrong }) => {
      const options = [answer, ...wrong]
        .map((text) => ({ text, rank: Math.random() }))
        .sort((a, b) => a.rank - b.rank)
        .map(({ text }) => ({ text }));
      return {
        type: CHOICE_TYPE,
        payload: { prompt, options, correct: options.findIndex((o) => o.text === answer) },
      };
    }),
  });
}

/**
 * FR-253, NFR-20: completes a story's questions inside `completeSession`'s transaction: re-graded
 * like a lesson, drill XP (reason `drill`, no ref_id). No review answers, review entries or path
 * progress are written.
 */
async function completeStory(
  client: Queryable,
  userId: ScopedUserId,
  session: LessonSessionRow,
  body: LessonCompletionRequest,
): Promise<StoryCompletion> {
  const story = await q.findStoryById(client, session.story_id!);
  if (!story) throw new AppError('not_found', 'Story not found');
  const { exercises } = storyStateSchema.parse(session.state);
  const graded = gradeAll(exercises, body.responses, languagePlugins.get(story.plugin));
  const accuracy = accuracyOf(graded);
  const xp = await awardDrillXp(client, graded, { userId, courseId: story.course_id, refId: null });
  await q.deleteSession(client, session.id);
  // FR-169: not a lesson or a unit; only its XP can reach the daily goal or streak.
  await grantEarnedBoosters(client, userId, xp.xpEarned, []);
  // FR-165: only XP changed; last, so the metrics see the award.
  const achievements = await evaluateAchievements(
    client,
    userId,
    ['streak_days', 'xp_in_week'],
    story.course_id,
  );
  return { storyKey: story.key, accuracy, ...xp, achievements };
}

/** FR-250: the most items one list practice session uses, as for a topic. */
const STUDY_LIST_SESSION_ITEMS = 5;

/**
 * FR-250, FR-050: the learner's unexpired session on their list, or a new one of 10 exercises on
 * its learned items. Owner decision on #293 (2026-12-07): unlearned items are never practised, so
 * there are no teaching cards and no beyond notice. Another learner's list is not found.
 */
export async function startStudyListSession(
  db: Pool,
  userId: ScopedUserId,
  listId: number,
): Promise<StudyListSession> {
  const list = await q.findStudyList(db, userId, listId);
  if (!list) throw new AppError('not_found', 'Study list not found');
  const row = await withTransaction(db, async (client) => {
    await q.lockStudyListSessions(client, userId, list.id);
    return (
      (await q.resumeOpenStudyListSession(client, userId, list.id)) ??
      q.insertStudyListSession(
        client,
        userId,
        list.id,
        await buildStudyListState(client, userId, list.id, await drawingOn(client, userId)),
      )
    );
  });
  // Parsing drops `itemIds`, which only completion needs.
  return studyListSessionSchema.parse({
    ...studyListStateSchema.parse(row.state),
    id: row.id,
    studyListId: list.id,
    studyListName: list.name,
    expiresAt: row.expires_at.toISOString(),
    plugin: list.plugin,
  });
}

/**
 * FR-250, SDD section 6: up to 5 of the list's learned items, due ones first, the rest at random,
 * each built as a drill (`itemPractice`); one exercise per item in turn, repeating, up to 10.
 */
async function buildStudyListState(
  db: Queryable,
  userId: number,
  listId: number,
  drawing: boolean,
): Promise<StudyListState> {
  const items = (await q.listStudyListPracticeItems(db, userId, listId))
    .map((item) => ({ item, rank: Math.random() }))
    .sort((a, b) => Number(b.item.due) - Number(a.item.due) || a.rank - b.rank)
    .map(({ item }) => item);
  const picked: { id: number; level: string; made: SessionExercise[] }[] = [];
  for (const item of items) {
    if (picked.length >= STUDY_LIST_SESSION_ITEMS) break;
    const lesson = (await q.findLesson(db, item.lesson_id))!;
    const { made } = await itemPractice(db, toItem(item), lesson, drawing, DRILL_EXERCISES);
    if (made.length > 0) picked.push({ id: item.id, level: lesson.level_code, made });
  }
  if (picked.length === 0) {
    throw new AppError('conflict', 'This list has no learned items to practise yet');
  }
  const exercises: SessionExercise[] = [];
  const itemIds: number[] = [];
  for (let i = 0; exercises.length < DRILL_EXERCISES; i++) {
    const { id, made } = picked[i % picked.length]!;
    exercises.push(made[Math.floor(i / picked.length) % made.length]!);
    itemIds.push(id);
  }
  return studyListStateSchema.parse({
    studyList: true,
    teachingCards: [],
    exercises,
    itemIds,
    sectionLevel: picked[0]!.level,
  });
}

/**
 * FR-250, NFR-20: completes a list session inside `completeSession`'s transaction, as a topic
 * session: re-graded, drill XP (reason `drill`, no ref_id), answers on due items applied as review
 * answers (FR-058). No review entries or path progress (owner decision on #293).
 */
async function completeStudyList(
  client: Queryable,
  userId: ScopedUserId,
  session: LessonSessionRow,
  body: LessonCompletionRequest,
  srsIntervalHours: readonly number[],
): Promise<StudyListCompletion> {
  // The session is the learner's own, and deleting the list deletes its session.
  const list = (await q.findStudyList(client, userId, session.study_list_id!))!;
  const { exercises, itemIds } = studyListStateSchema.parse(session.state);
  const plugin = languagePlugins.get(list.plugin);
  const graded = gradeAll(exercises, body.responses, plugin);
  const accuracy = accuracyOf(graded);
  const xp = await awardDrillXp(client, graded, {
    userId,
    courseId: list.course_id,
    refId: null,
  });
  const items = new Map((await q.listItemsByIds(client, itemIds)).map((r) => [r.id, toItem(r)]));
  await applyReviewAnswers(
    client,
    userId,
    exercises.flatMap((exercise, i) => {
      const item = items.get(itemIds[i]!);
      const correct = graded[i]!;
      return item && correct !== null ? [{ item, exercise, correct }] : [];
    }),
    plugin,
    srsIntervalHours,
  );
  await q.deleteSession(client, session.id);
  // FR-169: not a lesson or a unit; only its XP can reach the daily goal or streak.
  await grantEarnedBoosters(client, userId, xp.xpEarned, []);
  // FR-165: last, so the metrics see the writes.
  const achievements = await evaluateAchievements(client, userId, REVIEW_METRICS, list.course_id);
  return { studyListId: list.id, accuracy, ...xp, achievements };
}

/** FR-246: the language plugin of a course the learner is enrolled in; 404 otherwise. */
export async function enrolledCourse(db: Queryable, userId: number, courseId: number) {
  const course = await findCourse(db, courseId);
  if (!course || !(await q.isEnrolled(db, userId, courseId))) {
    throw new AppError('not_found', 'Course not found');
  }
  return { course, plugin: languagePlugins.forCourse(course) };
}

/**
 * Owner decision on #290: nothing is locked. A mode whose recommended unit the learner has not
 * reached (every lesson in it still locked) says where the path recommends it.
 */
function modeBeyond(path: CoursePath, mode: PracticeMode): DrillState['beyond'] {
  const { levelCode, unit: n } = mode.recommendedFrom;
  // #449: a level can span several sections; its units are counted across them.
  const unit = path.sections.filter((s) => s.levelCode === levelCode).flatMap((s) => s.units)[
    n - 1
  ];
  // shortcut: a recommended unit the path does not have (yet) shows no notice; name the section alone if learners start such a drill unprepared.
  if (!unit || unit.lessons.some((l) => l.state !== 'locked')) return null;
  return { levelCode, unitTitle: unit.title };
}

/** FR-246: the course's practice modes, in the plugin's order; none when the plugin has none. */
export async function listPracticeModes(
  db: Pool,
  userId: ScopedUserId,
  courseId: number,
  challengeMinSentences: number,
): Promise<PracticeModeList> {
  const { plugin } = await enrolledCourse(db, userId, courseId);
  const modes = plugin.practiceModes ?? [];
  if (modes.length === 0) return { modes: [] };
  const path = await getPath(db, userId, courseId, false, challengeMinSentences);
  return {
    modes: await Promise.all(
      modes.map(async (mode) => {
        const learned = await learnedOptions(db, userId, courseId, mode);
        return {
          id: mode.id,
          title: mode.title,
          description: mode.description,
          beyond: modeBeyond(path, mode),
          options: (mode.options ?? []).map((o) => ({
            id: o.id,
            label: o.label,
            // FR-268: a choice that nothing teaches is not marked as not learned.
            learned: o.ticked !== undefined || learned.has(o.id),
            ticked: o.ticked ?? learned.has(o.id),
          })),
        };
      }),
    ),
  };
}

/**
 * FR-249 (owner decision on #289): the ids of the mode's options whose teaching item (a grammar
 * point) the learner has learned, which the picker ticks by default. Nothing is locked.
 */
async function learnedOptions(
  db: Queryable,
  userId: number,
  courseId: number,
  mode: PracticeMode,
): Promise<Set<string>> {
  const options = mode.options ?? [];
  const keys = options.flatMap((o) => o.teachingItemKey ?? []);
  if (keys.length === 0) return new Set();
  const learned = new Set(
    (await q.listLearnedItemKeys(db, userId, courseId, keys)).map((r) => r.key),
  );
  return new Set(
    options.filter((o) => o.teachingItemKey && learned.has(o.teachingItemKey)).map((o) => o.id),
  );
}

/** FR-249, FR-266: the most candidate items a mode is given (learned ones first). */
const PRACTICE_CANDIDATES = 1000;

/**
 * FR-246, FR-050: the learner's unexpired session on the course's practice mode, or a new one
 * with the exercises the plugin generates. They are stored, so completion re-grades the same ones.
 */
export async function startPracticeModeSession(
  db: Pool,
  userId: ScopedUserId,
  courseId: number,
  modeId: string,
  body: PracticeModeStart,
  challengeMinSentences: number,
): Promise<PracticeModeSession> {
  const { course, plugin } = await enrolledCourse(db, userId, courseId);
  const mode = plugin.practiceModes?.find((m) => m.id === modeId);
  if (!mode) throw new AppError('not_found', 'Practice mode not found');
  // FR-249: a mode with options needs a pick of known ones; a mode without takes none.
  const options = mode.options ?? [];
  const ids = body?.options;
  if (options.length === 0 && ids) {
    throw new AppError('bad_request', 'This practice mode takes no options');
  }
  if (options.length > 0 && !ids) throw new AppError('bad_request', 'Pick at least one option');
  const unknown = ids?.filter((id) => !options.some((o) => o.id === id)) ?? [];
  if (unknown.length > 0) {
    throw new AppError('bad_request', 'Unknown practice mode options', { unknown });
  }
  // In the mode's order, so the same pick in any order resumes the same session.
  const picked = options.filter((o) => ids?.includes(o.id));
  const learned = await learnedOptions(db, userId, courseId, mode);
  const unlearned = picked.filter((o) => o.ticked === undefined && !learned.has(o.id));
  const path = await getPath(db, userId, courseId, false, challengeMinSentences);
  let beyond = modeBeyond(path, mode);
  // FR-267: the levels with a lesson open or done.
  const levels = [
    ...new Set(
      path.sections
        .filter((s) => s.units.some((u) => u.lessons.some((l) => l.state !== 'locked')))
        .map((s) => s.levelCode),
    ),
  ];
  // Owner decision on #289: a picked option not learned yet says where the path teaches it.
  // shortcut: an option whose teaching item no published lesson teaches shows no notice (its
  // card still teaches it); name the section alone if that turns out confusing.
  if (!beyond && unlearned.length > 0) {
    const keys = unlearned.flatMap((o) => o.teachingItemKey ?? []);
    const place = keys.length > 0 ? await q.findFirstPathPlace(db, courseId, keys) : null;
    beyond = place && { levelCode: place.level_code, unitTitle: place.unit_title };
  }
  const pickedIds = picked.map((o) => o.id);
  const row = await withTransaction(db, async (client) => {
    await q.lockPracticeModeSessions(client, userId, courseId, mode.id);
    const resumed = await q.resumeOpenPracticeModeSession(
      client,
      userId,
      courseId,
      mode.id,
      pickedIds,
    );
    if (resumed) return resumed;
    // Only a new session loads candidates and generates.
    const itemTypes = [...new Set(picked.flatMap((o) => o.itemTypes))];
    const context = {
      levels,
      options: picked.map((o) => ({
        id: o.id,
        learned: o.ticked !== undefined || learned.has(o.id),
      })),
      items: mode.learnedItemTypes
        ? (
            await q.listLearnedItems(
              client,
              userId,
              courseId,
              mode.learnedItemTypes,
              PRACTICE_CANDIDATES,
            )
          ).map((r) => ({ item: toItem(r), learned: true }))
        : itemTypes.length > 0
          ? (
              await q.listPracticeCandidates(
                client,
                userId,
                courseId,
                itemTypes,
                PRACTICE_CANDIDATES,
              )
            ).map((r) => ({ item: toItem(r), learned: r.learned }))
          : [],
    };
    const { exercises, cards } = mode.generate(mode.exercises ?? DRILL_EXERCISES, context);
    // FR-266: a mode on learned items has none to ask about yet.
    if (exercises.length === 0) {
      throw new AppError(
        'conflict',
        'Nothing you have learned so far suits this practice. Do a lesson first, then come back.',
      );
    }
    return q.insertPracticeModeSession(
      client,
      userId,
      courseId,
      mode.id,
      practiceModeStateSchema.parse({
        practiceMode: true,
        // FR-041: not reached on the path yet, so the plugin's cards teach first. A mode with
        // options (FR-249) only has cards for picked options not learned, always shown, and a mode
        // may teach things the path never does (FR-267).
        teachingCards: beyond || picked.length > 0 || mode.alwaysTeach ? cards : [],
        exercises,
        beyond,
        options: pickedIds,
      }),
    );
  });
  const state = practiceModeStateSchema.parse(row.state);
  return practiceModeSessionSchema.parse({
    ...state,
    exercises: withSessionClips(row.id, state.exercises),
    id: row.id,
    courseId,
    modeId: mode.id,
    modeTitle: mode.title,
    expiresAt: row.expires_at.toISOString(),
    plugin: course.plugin,
  });
}

/**
 * FR-246, NFR-20: completes a practice mode session inside `completeSession`'s transaction:
 * re-graded like a lesson, drill XP (reason `drill`, no ref_id: no item is practised). Owner
 * decision on #290: no review answers, review entries or path progress.
 */
async function completePracticeMode(
  client: Queryable,
  userId: ScopedUserId,
  session: LessonSessionRow,
  body: LessonCompletionRequest,
): Promise<PracticeModeCompletion> {
  const course = await findCourse(client, session.course_id!);
  if (!course) throw new AppError('not_found', 'Course not found');
  const { exercises } = practiceModeStateSchema.parse(session.state);
  const graded = gradeAll(exercises, body.responses, languagePlugins.forCourse(course));
  const accuracy = accuracyOf(graded);
  const xp = await awardDrillXp(client, graded, { userId, courseId: course.id, refId: null });
  await q.deleteSession(client, session.id);
  // FR-169: not a lesson or a unit; only its XP can reach the daily goal or streak.
  await grantEarnedBoosters(client, userId, xp.xpEarned, []);
  // FR-165: only XP changed, as for a drill; last, so the metrics see the award.
  const achievements = await evaluateAchievements(
    client,
    userId,
    ['streak_days', 'xp_in_week'],
    course.id,
  );
  return { modeId: session.practice_mode!, accuracy, ...xp, achievements };
}

/**
 * FR-248: a component session is stored as a practice mode session whose mode is this prefix and
 * the component (no migration); a plugin's mode id never has a colon (`practiceModeIdSchema`).
 */
const COMPONENT_MODE = 'component:';

/**
 * FR-248, FR-050: the learner's unexpired session on the component's family in the course, or a
 * new one of 10 exercises built as a topic session's, with the family as choice distractors.
 * Nothing is locked (owner decision on #294): kanji not learned yet get their teaching card
 * first. 404 unless the course's plugin has character study (FR-241).
 */
export async function startComponentSession(
  db: Pool,
  userId: ScopedUserId,
  courseId: number,
  component: string,
): Promise<ComponentSession> {
  const { course, plugin } = await enrolledCourse(db, userId, courseId);
  if (!plugin.features.characterStudy) throw new AppError('not_found', 'Component not found');
  const mode = COMPONENT_MODE + component;
  const row = await withTransaction(db, async (client) => {
    await q.lockPracticeModeSessions(client, userId, courseId, mode);
    const open = await q.resumeOpenPracticeModeSession(client, userId, courseId, mode, []);
    if (open) return open;
    const family = await q.listComponentPracticeItems(client, userId, courseId, component);
    if (family.length === 0) throw new AppError('not_found', 'Component not found');
    const state = await buildItemSetState(
      client,
      family,
      await drawingOn(client, userId),
      'No lesson teaches a kanji with this component yet',
      family.map(toItem),
    );
    return q.insertPracticeModeSession(
      client,
      userId,
      courseId,
      mode,
      componentStateSchema.parse({ ...state, component }),
    );
  });
  return componentSessionSchema.parse({
    ...componentStateSchema.parse(row.state),
    id: row.id,
    courseId,
    name: plugin.componentInfo?.(component)?.name ?? null,
    expiresAt: row.expires_at.toISOString(),
    plugin: course.plugin,
  });
}

/** FR-254: the listening session mode, with the picked levels in order (`listening:N5,N4`). */
const LISTENING_MODE = 'listening:';

/** FR-254: the most candidate words a listening session picks its 5 from (learned ones first). */
const LISTENING_CANDIDATES = 15;

/**
 * FR-254, FR-050: the learner's unexpired listening session on the picked levels of the course
 * (stored as a practice mode session, no migration), or a new one of 10 listen-and-choose (EX-07)
 * and dictation (EX-08) exercises on words first taught in those levels, built as a topic
 * session's. Owner decisions on #295: nothing is locked; a word not learned yet gets its teaching
 * card first and `beyond` says where the path teaches the first. Unknown levels are a 400.
 */
export async function startListeningSession(
  db: Pool,
  userId: ScopedUserId,
  courseId: number,
  body: ListeningStart,
): Promise<ListeningSession> {
  const { course, plugin } = await enrolledCourse(db, userId, courseId);
  const known = await q.listCourseLevels(db, courseId);
  const unknown = body.levels.filter((l) => !known.includes(l));
  if (unknown.length > 0) throw new AppError('bad_request', 'Unknown levels', { unknown });
  // Sorted and deduplicated, so the same pick resumes the same session.
  const levels = [...new Set(body.levels)].sort();
  const mode = LISTENING_MODE + levels.join(',');
  const types = LISTENING_EXERCISE_TYPES.filter((type) => Object.hasOwn(plugin.generators, type));
  const row = await withTransaction(db, async (client) => {
    await q.lockPracticeModeSessions(client, userId, courseId, mode);
    const open = await q.resumeOpenPracticeModeSession(client, userId, courseId, mode, []);
    if (open) return open;
    const words = await q.listListeningItems(
      client,
      userId,
      courseId,
      levels,
      LISTENING_CANDIDATES,
    );
    const state = await buildItemSetState(
      client,
      words,
      false,
      'No words in these levels can be heard yet',
      [],
      types,
    );
    return q.insertPracticeModeSession(
      client,
      userId,
      courseId,
      mode,
      listeningStateSchema.parse({ ...state, listening: true, levels }),
    );
  });
  return listeningSessionSchema.parse({
    ...listeningStateSchema.parse(row.state),
    id: row.id,
    courseId,
    expiresAt: row.expires_at.toISOString(),
    plugin: course.plugin,
  });
}

/** FR-254: completes a listening session as a topic session (`completeItemSet`). */
async function completeListening(
  client: Queryable,
  userId: ScopedUserId,
  session: LessonSessionRow,
  body: LessonCompletionRequest,
  srsIntervalHours: readonly number[],
): Promise<ListeningCompletion> {
  const course = await findCourse(client, session.course_id!);
  if (!course) throw new AppError('not_found', 'Course not found');
  const done = await completeItemSet(
    client,
    userId,
    session,
    body,
    srsIntervalHours,
    course.id,
    languagePlugins.forCourse(course),
    listeningStateSchema.parse(session.state),
  );
  return { listening: true, ...done };
}

/** FR-248: completes a component session as a topic session (`completeItemSet`). */
async function completeComponent(
  client: Queryable,
  userId: ScopedUserId,
  session: LessonSessionRow,
  body: LessonCompletionRequest,
  srsIntervalHours: readonly number[],
): Promise<ComponentCompletion> {
  const course = await findCourse(client, session.course_id!);
  if (!course) throw new AppError('not_found', 'Course not found');
  const state = componentStateSchema.parse(session.state);
  const done = await completeItemSet(
    client,
    userId,
    session,
    body,
    srsIntervalHours,
    course.id,
    languagePlugins.forCourse(course),
    state,
  );
  return { component: state.component, ...done };
}

/**
 * FR-252: a character practice session is stored as a practice mode session whose mode is this
 * prefix and the script id (no migration); a plugin's mode id never has a colon.
 */
const CHARACTER_MODE = 'characters:';

/** FR-252: the learned active characters of the plugin's script in the course. */
async function learnedCharacters(
  db: Queryable,
  userId: number,
  courseId: number,
  script: CharacterPracticeScript,
): Promise<q.PracticeItemRow[]> {
  return (await q.listLearnedPracticeItems(db, userId, courseId, script.itemType)).filter((row) =>
    script.includes(toItem(row)),
  );
}

/** FR-252: the course plugin's character practice scripts with learned counts; none if it has none. */
export async function listCharacterPractice(
  db: Pool,
  userId: ScopedUserId,
  courseId: number,
): Promise<CharacterPracticeList> {
  const { plugin } = await enrolledCourse(db, userId, courseId);
  return {
    scripts: await Promise.all(
      (plugin.characterPractice ?? []).map(async (script) => ({
        id: script.id,
        title: script.title,
        learned: (await learnedCharacters(db, userId, courseId, script)).length,
      })),
    ),
  };
}

/**
 * FR-252, FR-050: the learner's unexpired character practice session on the script, or a new one
 * of 10 exercises on a random set of learned characters, with the learned set as choice
 * distractors. 404 for a script the plugin does not list; 409 below CHARACTER_PRACTICE_MIN.
 */
export async function startCharacterPracticeSession(
  db: Pool,
  userId: ScopedUserId,
  courseId: number,
  scriptId: string,
): Promise<CharacterPracticeSession> {
  const { course, plugin } = await enrolledCourse(db, userId, courseId);
  const script = plugin.characterPractice?.find((s) => s.id === scriptId);
  if (!script) throw new AppError('not_found', 'Script not found');
  const mode = CHARACTER_MODE + script.id;
  const row = await withTransaction(db, async (client) => {
    await q.lockPracticeModeSessions(client, userId, courseId, mode);
    const open = await q.resumeOpenPracticeModeSession(client, userId, courseId, mode, []);
    if (open) return open;
    const learned = await learnedCharacters(client, userId, courseId, script);
    if (learned.length < CHARACTER_PRACTICE_MIN) {
      throw new AppError(
        'conflict',
        `Learn at least ${CHARACTER_PRACTICE_MIN} ${script.title} characters to practise them`,
      );
    }
    const state = await buildItemSetState(
      client,
      // FR-252: a random set, not due ones first (practice never answers reviews).
      learned.map((row) => ({ ...row, due: false })),
      await drawingOn(client, userId),
      'These characters have no practice exercises yet',
      learned.map(toItem),
    );
    return q.insertPracticeModeSession(
      client,
      userId,
      courseId,
      mode,
      characterPracticeStateSchema.parse({ ...state, script: script.id }),
    );
  });
  return characterPracticeSessionSchema.parse({
    ...characterPracticeStateSchema.parse(row.state),
    id: row.id,
    courseId,
    title: script.title,
    expiresAt: row.expires_at.toISOString(),
    plugin: course.plugin,
  });
}

/**
 * FR-252: completes a character practice session: re-graded, drill XP, and (as for a practice
 * mode, #290) no review answers, review entries or path progress: practice never moves a stage.
 */
async function completeCharacterPractice(
  client: Queryable,
  userId: ScopedUserId,
  session: LessonSessionRow,
  body: LessonCompletionRequest,
): Promise<CharacterPracticeCompletion> {
  const course = await findCourse(client, session.course_id!);
  if (!course) throw new AppError('not_found', 'Course not found');
  const { exercises, script } = characterPracticeStateSchema.parse(session.state);
  const graded = gradeAll(exercises, body.responses, languagePlugins.forCourse(course));
  const accuracy = accuracyOf(graded);
  const xp = await awardDrillXp(client, graded, { userId, courseId: course.id, refId: null });
  await q.deleteSession(client, session.id);
  await grantEarnedBoosters(client, userId, xp.xpEarned, []);
  const achievements = await evaluateAchievements(
    client,
    userId,
    ['streak_days', 'xp_in_week'],
    course.id,
  );
  return { script, accuracy, ...xp, achievements };
}
