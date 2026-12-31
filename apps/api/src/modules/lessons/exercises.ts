import {
  CHOICE_TYPE,
  DRAWING_EXERCISE_TYPES,
  exerciseTypeIds,
  GRAMMAR_EXERCISE_ORDER,
  isFlowCard,
  learnerSettingsSchema,
  LESSON_MAX_EXERCISES,
  LESSON_MIN_EXERCISES,
  listeningAudioSchema,
  payloadItemIds,
  pickWrongWords,
} from '@manabi/core';
import type {
  GeneratorContext,
  Item,
  LanguagePlugin,
  LessonFlowEntry,
  LessonFlowStep,
  SessionExercise,
  TeachingCardFacet,
} from '@manabi/core';
import type { Queryable } from '../../db/db';
import type { ExerciseRow, ItemRow } from '../content/rows';
import * as q from './queries';

// What every session is built with: how its exercises are chosen and made, from stored ones, pins
// and the plugin's generators (FR-041, FR-048, FR-056; SDD section 6).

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
 * not make (pins, authored, saved before #276). FR-144: and the wrong words of a typed sentence's
 * word bank. Derived here, never stored, so no id reaches a payload or a pack.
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
    // FR-144: wrong words for the word-bank form of a typed sentence.
    const p = e.payload as { wrongWords?: unknown };
    if (!p.wrongWords) {
      const wrongWords = pickWrongWords(e.type, e.payload, plugin, context);
      if (wrongWords.length) p.wrongWords = wrongWords;
    }
  }
  return exercises;
}

/**
 * FR-144: the exercises without `wrongWords`. The lesson editor's generated exercises are pinned
 * into authored content and compared to fresh ones by question key, so they carry no random words.
 */
export function withoutWrongWords(exercises: SessionExercise[]): SessionExercise[] {
  for (const e of exercises) delete (e.payload as { wrongWords?: unknown }).wrongWords;
  return exercises;
}

/** FR-144: an exercise's identity for dedupe: fresh wrong words do not make a question another. */
export const exerciseKey = (e: SessionExercise): string =>
  stableJson(withoutWrongWords([structuredClone(e)])[0]);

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

/** FR-074: whether the learner wants drawing exercises (EX-11, EX-12) in new sessions. */
export async function drawingOn(db: Queryable, userId: number): Promise<boolean> {
  return learnerSettingsSchema.parse((await q.findSettings(db, userId))?.settings ?? {})
    .drawingExercises;
}

export function shuffled<T>(items: readonly T[]): T[] {
  return items
    .map((item) => ({ item, at: Math.random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);
}

/**
 * FR-091, Product Spec section 6: a grammar lesson's authored exercises in the spec's order, of
 * the grammar types only, with at most one listening exercise (last). A type not registered is
 * left out, so the lesson still plays.
 */
export function grammarExercises(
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

/** The lists' first entries, then their second ones, and so on. */
export function inTurn<T>(lists: readonly (readonly T[])[]): T[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  return Array.from({ length: longest }, (_, k) =>
    lists.flatMap((list) => (k < list.length ? [list[k]!] : [])),
  ).flat();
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
export function fillExercises(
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
export function fillFlow(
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

/** FR-050: how long a session that is no test-out is kept (the queries say `24 hours`). */
export const SESSION_RESUME_HOURS = 24;

/** #394: listening exercises about made-up values, each told where the session's clip of it is. */
export const withSessionClips = (
  sessionId: number,
  exercises: SessionExercise[],
): SessionExercise[] =>
  exercises.map((exercise, index) => {
    const audio = listeningAudioSchema.safeParse(exercise.payload.audio).data;
    if (!audio || audio.itemId || audio.sentenceId) return exercise;
    const payload = { ...exercise.payload, audio: { ...audio, sessionClip: { sessionId, index } } };
    return { ...exercise, payload };
  });
