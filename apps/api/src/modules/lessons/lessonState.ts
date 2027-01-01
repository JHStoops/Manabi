import {
  CHOICE_TYPE,
  chooseRefreshers,
  DRAWING_EXERCISE_TYPES,
  EARLIER_EXERCISES,
  GRAMMAR_EXERCISE_ORDER,
  LESSON_MAX_EXERCISES,
  LESSON_MIN_EXERCISES,
  lessonFlows,
  lessonRecipes,
  lessonSessionStateSchema,
  payloadItemIds,
  RECOGNITION_EXERCISE_TYPES,
  roundFlows,
  roundKind,
  roundRecipes,
  TEACHING_CARD_MAX_WORDS,
} from '@manabi/core';
import type {
  CardDensity,
  GeneratorContext,
  Item,
  LessonPreview,
  LessonSessionState,
  SessionExercise,
  TeachingCardFacet,
} from '@manabi/core';
import type { Queryable } from '../../db/db';
import { AppError } from '../../errors';
import { languagePlugins } from '../../plugins';
import type { ExerciseRow } from '../content/rows';
import {
  fillExercises,
  fillFlow,
  grammarExercises,
  shuffled,
  toItem,
  withAnswerClips,
  exerciseKey,
  withoutWrongWords,
} from './exercises';
import * as q from './queries';

// What a lesson session holds: its teaching cards and its exercises, round by round (FR-041,
// FR-256, FR-257), and an author's preview of it (FR-224).

/**
 * FR-041 (#256): the density cap on a session's teaching cards, and the highest SRS stage at which
 * an item from an earlier lesson gets a refresher card (from configuration).
 */
export interface RefresherOptions {
  density: CardDensity;
  maxStage: number;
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
    newItems,
    taughtItems.map((i) => i.id),
  );
  const context: GeneratorContext = { sectionLevel: lesson.level_code, taughtItems, sentences };
  // FR-072: only characters with stroke data can be drawn or animated; FR-273: so can a plugin's own.
  const strokeKeys = new Set([
    ...(await q.listStrokeItemKeys(
      db,
      taughtItems.map((i) => i.id),
    )),
    ...Object.keys(plugin.strokes ?? {}),
  ]);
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
export async function buildState(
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
    const seen = new Set(own.map(exerciseKey));
    own = [...own, ...more.filter((e) => !seen.has(exerciseKey(e))).slice(0, min - own.length)];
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
  const sentences = await q.listSentences(db, lesson.course_id, lesson.level_code, picked, ids);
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
    return withoutWrongWords(
      fillFlow(plugin, context, newItems, [], flow, containing, true, strokeKeys).exercises,
    );
  }
  return withoutWrongWords(
    fillExercises(
      plugin,
      context,
      newItems,
      [],
      lessonRecipes[lesson.type],
      LESSON_MAX_EXERCISES,
      LESSON_MAX_EXERCISES,
      true,
      strokeKeys,
    ),
  );
}
