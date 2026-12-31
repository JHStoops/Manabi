import type { Pool } from 'pg';
import {
  FixedLadderScheduler,
  KANA_LESSON_START_STAGE,
  LISTENING_EXERCISE_TYPES,
  REVIEW_FIRST_DUE,
  REVIEW_SESSION_ITEMS,
  SecondAttemptError,
  gradeResponse,
  learnerSettingsSchema,
  payloadItemIds,
  reviewAnswerResultSchema,
  reviewSessionStateSchema,
  z,
} from '@manabi/core';
import type {
  Item,
  ItemProgressRequest,
  ItemProgressResult,
  LanguagePlugin,
  LessonType,
  ReviewAnswerRequest,
  ReviewAnswerResult,
  ReviewSession,
  ReviewSessionState,
  ReviewSummary,
  ExerciseResponse,
  SessionExercise,
} from '@manabi/core';
import type { Queryable } from '../../db/db';
import { withTransaction } from '../../db/db';
import { AppError } from '../../errors';
import { languagePlugins } from '../../plugins';
import type { ScopedUserId } from '../auth/service';
import type { ExerciseRow, ItemRow } from '../content/rows';
import { REVIEW_METRICS, evaluateAchievements } from '../achievements/service';
import { awardXp, grantEarnedBoosters, lockForProgress } from '../courses/service';
import {
  completeOnce,
  originalKey,
  questionKey,
  toItem,
  withAnswerClips,
} from '../lessons/service';
import * as q from './queries';
import type { ReviewSessionRow, Stage } from './rows';

// Review entries, review sessions and answers (FR-110 to FR-114, FR-117; SDD sections 6 and 7).

const HOUR = 3_600_000;

/**
 * Due items read at a time to fill one session. Items with a facet no exercise can be built for
 * are skipped (they stay due), so the session pages past them instead of stalling on them.
 */
const DUE_PAGE_ITEMS = 100;

/**
 * FR-110: inside the lesson-completion transaction, a review entry per facet for each of the
 * lesson's new items. A kana lesson's items start at stage 4 (Product Spec section 7), the rest
 * at stage 1; each is due after its stage's interval. A replay keeps existing entries.
 */
export async function createReviewEntries(
  db: Queryable,
  userId: number,
  lessonType: LessonType,
  items: readonly Pick<ItemRow, 'id' | 'type' | 'data' | 'overrides'>[],
  plugin: LanguagePlugin,
  intervalHours: readonly number[],
  now = new Date(),
): Promise<void> {
  const entries = items.flatMap((item) =>
    Object.keys(plugin.reviewFacets(item.type, item)).map((facet) => ({ itemId: item.id, facet })),
  );
  if (entries.length === 0) return;
  // A facet an item in reviews has gained since (an override, a replay) joins it at its stage.
  await q.insertMissingFacets(db, entries, userId);
  const stage = (lessonType === 'kana' ? KANA_LESSON_START_STAGE : 1) as Stage;
  const dueAt = new Date(now.getTime() + intervalHours[stage - 1]! * HOUR);
  await q.insertReviewEntries(db, userId, entries, stage, dueAt);
}

/**
 * FR-058, FR-112, FR-117: answers given outside a review session (a unit challenge) that count as
 * review answers. An answer counts for each of its item's due facets that its exercise tests (the
 * plugin's facet types and `testsFacet`), and gets a review_log row; then each such item moves
 * once: down when any was wrong, up when all were right and every due facet was asked (FR-112),
 * else not at all. Items with no due facet are untouched. No review XP: the session earns its own.
 */
export async function applyReviewAnswers(
  db: Queryable,
  userId: number,
  answers: readonly { item: Item; exercise: SessionExercise; correct: boolean }[],
  plugin: LanguagePlugin,
  intervalHours: readonly number[],
  now = new Date(),
): Promise<void> {
  const due = await q.listDueFacetsOf(
    db,
    userId,
    answers.map((a) => a.item.id),
    now,
  );
  const counted = new Map<number, { facet: string; exerciseType: string; correct: boolean }[]>();
  for (const { item, exercise, correct } of answers) {
    const types = plugin.reviewFacets(item.type, item);
    for (const { facet } of due.filter((row) => row.item_id === item.id)) {
      if (!(types[facet] ?? []).includes(exercise.type)) continue;
      if (!(plugin.testsFacet?.(exercise, item.type, facet) ?? true)) continue;
      counted.set(item.id, [
        ...(counted.get(item.id) ?? []),
        { facet, exerciseType: exercise.type, correct },
      ]);
    }
  }
  const scheduler = new FixedLadderScheduler(intervalHours);
  for (const [itemId, itemAnswers] of counted) {
    let before: Stage | undefined;
    for (const a of itemAnswers) {
      const row = await q.recordFacetAnswer(db, userId, itemId, a.facet, a.correct, now);
      before ??= row!.stage;
    }
    const right = itemAnswers.every((a) => a.correct);
    // FR-112: up only when every due facet of the item was asked; untested facets keep it put.
    const allAsked = due
      .filter((row) => row.item_id === itemId)
      .every((row) => itemAnswers.some((a) => a.facet === row.facet));
    const next =
      right && !allAsked
        ? { stage: before!, dueAt: undefined }
        : scheduler.next(before!, right, now);
    if (next.dueAt !== undefined) {
      await q.setItemStage(db, userId, itemId, next.stage as Stage, next.dueAt);
    }
    // As in a review, the last answer's log row shows the move.
    for (const [i, a] of itemAnswers.entries()) {
      await q.insertReviewLog(db, {
        userId,
        itemId,
        ...a,
        stageBefore: before!,
        stageAfter: i === itemAnswers.length - 1 ? (next.stage as Stage) : before!,
      });
    }
  }
}

/**
 * #282, FR-110, FR-112: makes the review entries of items in reviews match the facets their
 * plugin returns for them now. A facet an item lacks an entry for joins at the item's current
 * stage and due time (its lowest-stage facet's), so it is reviewed without starting over (#53:
 * kanji meaning; #225: a word gaining kanji gains its reading). An entry for a facet the item no
 * longer has (a word now written only in kana) is deleted; the item's other entries keep their
 * stage and the review log is untouched. Runs after an item edit, a pack import or a dataset
 * import, in its transaction. Items of a course whose plugin is not installed are left alone.
 */
export async function syncReviewFacets(
  db: Queryable,
  items: readonly (Pick<ItemRow, 'id' | 'type' | 'data' | 'overrides'> & { plugin: string })[],
): Promise<void> {
  const codes = new Set(languagePlugins.codes());
  const known = items.filter((item) => codes.has(item.plugin));
  if (known.length === 0) return;
  const facets = known.flatMap((item) =>
    Object.keys(languagePlugins.get(item.plugin).reviewFacets(item.type, item)).map((facet) => ({
      itemId: item.id,
      facet,
    })),
  );
  // Deleted first, so a gained facet copies its stage from a facet the item keeps.
  await q.deleteFacetsNotIn(
    db,
    known.map((item) => item.id),
    facets,
  );
  if (facets.length > 0) await q.insertMissingFacets(db, facets);
}

/**
 * FR-110: at API start, items in reviews get an entry for each facet they lack (a plugin release
 * that adds one). Insert-only: a start never deletes, so rolling back to a release without a
 * facet keeps its progress.
 */
export async function backfillReviewFacets(db: Queryable): Promise<void> {
  const codes = new Set(languagePlugins.codes());
  const facets = (await q.listItemsInReviews(db)).flatMap((item) =>
    codes.has(item.plugin)
      ? Object.keys(languagePlugins.get(item.plugin).reviewFacets(item.type, item)).map(
          (facet) => ({ itemId: item.id, facet }),
        )
      : [],
  );
  if (facets.length > 0) await q.insertMissingFacets(db, facets);
}

/** #282: `syncReviewFacets` for these items of a course, after they were edited. */
export async function syncEditedItemFacets(
  db: Queryable,
  courseId: number,
  keys: readonly string[],
): Promise<void> {
  await syncReviewFacets(db, await q.listItemsInReviews(db, { courseId, keys }));
}

/** FR-115: items the learner may still review today, and whether new items reached the cap. */
async function todaysAllowance(db: Queryable, userId: number, now: Date) {
  const row = (await q.findTodaysCounts(db, userId, now))!;
  const settings = learnerSettingsSchema.parse(row.settings ?? {});
  return {
    reviewsLeftToday: Math.max(0, settings.reviewCap - row.reviewed),
    newItemCapReached: row.new_items >= settings.newItemCap,
  };
}

/**
 * FR-113: items due now and the 7-day forecast in the learner's time zone. FR-115: what the
 * daily caps leave today, and whether to suggest reviewing first (more than 150 due).
 */
export async function getSummary(
  db: Pool,
  userId: ScopedUserId,
  courseId?: number,
  now = new Date(),
): Promise<ReviewSummary> {
  let dueNow = await q.countDueItems(db, userId, now, courseId);
  // #353, FR-113: items with no servable exercise (FR-112) are not due to the learner.
  // shortcut: dueNow still counts unservable items while some servable item is due, count only servable items if learners notice the drop
  if (dueNow > 0 && !(await hasServableItem(db, userId, now, courseId))) dueNow = 0;
  return {
    dueNow,
    forecast: await q.forecastDueItems(db, userId, now, courseId),
    ...(await todaysAllowance(db, userId, now)),
    reviewFirst: dueNow > REVIEW_FIRST_DUE,
  };
}

function pickRandom<T>(items: readonly T[]): T | undefined {
  return items[Math.floor(Math.random() * items.length)];
}

function toSession(row: ReviewSessionRow, state: ReviewSessionState): ReviewSession {
  return {
    id: row.id,
    expiresAt: row.expires_at.toISOString(),
    // The response and course stay on the server.
    exercises: state.exercises.map(({ response: _r, courseId: _c, ...e }) => e),
  };
}

/**
 * FR-114, NFR-02: the learner's unexpired review session, or a new one of up to 20 due items,
 * oldest due first. Each due facet of an item gets one exercise of a type suited to it: an
 * authored stored one when there is one, else one of the generated ones or the item's pins (item
 * level, or in a lesson teaching only that item), a pin taking the place of its own generated
 * original (#241, #254, #255). 409 when nothing due can be reviewed.
 */
export async function startSession(
  db: Pool,
  userId: ScopedUserId,
  courseId?: number,
  now = new Date(),
): Promise<ReviewSession> {
  return withTransaction(db, async (client) => {
    await q.lockReviewSessions(client, userId);
    const open = await q.resumeReviewSession(client, userId);
    const openState = open && reviewSessionStateSchema.parse(open.state);
    // #639: a session holding another course's exercises is replaced; answers are saved as given.
    if (
      open &&
      openState &&
      !openState.exercises.some((e) => courseId && e.courseId !== courseId)
    ) {
      return toSession(open, openState);
    }

    // FR-115: no more items than the daily review cap leaves.
    const { reviewsLeftToday } = await todaysAllowance(client, userId, now);
    if (reviewsLeftToday === 0) {
      throw new AppError('conflict', "Today's review limit is reached");
    }
    const state = await buildState(
      client,
      userId,
      now,
      Math.min(REVIEW_SESSION_ITEMS, reviewsLeftToday),
      undefined,
      courseId,
    );
    if (state.exercises.length === 0) throw new AppError('conflict', 'No reviews are due');
    return toSession(await q.replaceReviewSession(client, userId, state), state);
  });
}

/**
 * `first` with the accept-list answers of `other` it lacks (by text) appended: two pins of one
 * generated original, served as one so every accepted answer is graded right (#254, #255).
 */
function withAnswersOf(first: SessionExercise, other: SessionExercise): SessionExercise {
  const answers = (e: SessionExercise) =>
    Array.isArray(e.payload.accept) ? (e.payload.accept as { text?: unknown }[]) : [];
  const texts = new Set(answers(first).map((a) => a.text));
  const extra = answers(other).filter((a) => !texts.has(a.text));
  if (extra.length === 0 || !Array.isArray(first.payload.accept)) return first;
  return {
    ...first,
    payload: { ...first.payload, accept: [...answers(first), ...extra] },
  };
}

/**
 * #254: pins keyed by the original they were pinned from, not by their (editable) payload. Two
 * pins of one original (one at item level, one in the single-item lesson) are served as one, the
 * first by id with the other's extra accepted answers added, so neither loses any.
 */
export function pinsByOriginal(rows: readonly ExerciseRow[]): Map<string, SessionExercise> {
  const pins = new Map<string, SessionExercise>();
  for (const e of rows) {
    const pin: SessionExercise = { type: e.type, payload: e.payload };
    const key = originalKey(e);
    const first = pins.get(key);
    pins.set(key, first ? withAnswersOf(first, pin) : pin);
  }
  return pins;
}

/**
 * #353, FR-112: whether any due item has a servable exercise. The oldest due items serve as the
 * learner's items first (more items only make more exercises possible), which nearly always answers
 * it without loading everything the learner knows; only a "no" is checked against all of it.
 */
async function hasServableItem(
  db: Queryable,
  userId: number,
  now: Date,
  courseId?: number,
): Promise<boolean> {
  const due = await q.listDueItemFacets(db, userId, now, DUE_PAGE_ITEMS, 0, courseId);
  if (due.length === 0) return false;
  const sample = new Map<number, Map<number, Item>>();
  for (const row of due) {
    const items = sample.get(row.course_id) ?? new Map<number, Item>();
    sample.set(row.course_id, items.set(row.id, items.get(row.id) ?? toItem(row)));
  }
  const learned = new Map([...sample].map(([course, items]) => [course, [...items.values()]]));
  return (
    (await buildState(db, userId, now, 1, { learned, due })).exercises.length > 0 ||
    (await buildState(db, userId, now, 1, undefined, courseId)).exercises.length > 0
  );
}

/**
 * Exercises for up to `maxItems` due items. `only` limits it to these due facets, with `learned`
 * as the learner's items by course; otherwise it pages through all due ones and loads the items.
 */
async function buildState(
  db: Queryable,
  userId: number,
  now: Date,
  maxItems: number,
  only?: { due: readonly q.DueFacetRow[]; learned: Map<number, Item[]> },
  courseId?: number,
): Promise<ReviewSessionState> {
  const learned = only?.learned ?? new Map<number, Item[]>();
  const exercises: ReviewSessionState['exercises'] = [];
  let items = 0;
  for (let offset = 0; items < maxItems; offset += DUE_PAGE_ITEMS) {
    if (only && offset > 0) break;
    const due =
      only?.due ?? (await q.listDueItemFacets(db, userId, now, DUE_PAGE_ITEMS, offset, courseId));
    if (due.length === 0) break;
    const byItem = new Map<number, q.DueFacetRow[]>();
    for (const row of due) byItem.set(row.id, [...(byItem.get(row.id) ?? []), row]);
    const stored = await q.listStoredReviewExercises(db, [...byItem.keys()]);

    for (const [itemId, facets] of byItem) {
      if (items === maxItems) break;
      const { course_id: courseId, plugin: pluginCode } = facets[0]!;
      const sectionLevel = facets[0]!.section_level ?? facets[0]!.level_code ?? '';
      const plugin = languagePlugins.get(pluginCode);
      if (!learned.has(courseId)) {
        learned.set(courseId, (await q.listLearnedItems(db, userId, courseId)).map(toItem));
      }
      const taughtItems = learned.get(courseId)!;
      const taught = new Set(taughtItems.map((i) => i.id));
      const item = toItem(facets[0]!);
      // An entry for a facet the item no longer has (#282 deletes those at each edit; this guards
      // rows written before it) is left due but not reviewed, so it never keeps
      // the item's other facets out of reviews.
      const itemFacets = plugin.reviewFacets(item.type, item);
      // Listening facets first (FR-134): a skipped listening exercise is then never the item's
      // last, so the answers after it still move the item.
      const listens = (facet: string) =>
        (itemFacets[facet] ?? []).every((t) => LISTENING_EXERCISE_TYPES.includes(t));
      const reviewed = facets
        .filter((row) => Object.hasOwn(itemFacets, row.facet))
        .sort((a, b) => Number(listens(b.facet)) - Number(listens(a.facet)));
      if (reviewed.length === 0) continue;

      const picked = reviewed.map((row): SessionExercise | undefined => {
        const types = itemFacets[row.facet] ?? [];
        const own = stored.filter(
          (e) =>
            e.for_item_id === itemId &&
            types.includes(e.type) &&
            (plugin.testsFacet?.({ type: e.type, payload: e.payload }, item.type, row.facet) ??
              true),
        );
        // #241, #255: a pin is a generated exercise kept with a longer accept list (FR-229), so it
        // competes with the generated ones instead of always winning, like authored ones do. That
        // holds for an item-level pin and for a pin in a lesson that teaches only this item
        // (accepting a report from that lesson pins there); authored ones keep winning.
        const isPin = (e: ExerciseRow) => e.origin === 'pinned';
        const authored = own.filter((e) => !isPin(e));
        const storedPick = authored.length > 0 ? pickRandom(authored) : undefined;
        if (storedPick) return { type: storedPick.type, payload: storedPick.payload };
        const usesTaughtOnly = (e: SessionExercise) =>
          payloadItemIds(e.payload).every((id) => taught.has(id));
        const pins = pinsByOriginal(
          own.filter((e) => isPin(e) && usesTaughtOnly({ type: e.type, payload: e.payload })),
        );
        // FR-048: generated exercises use the learner's items only. Each type is one slot, so pins
        // never crowd out the other types: its generated exercise (replaced by the pin it is the
        // original of), or one of the type's pins whose original was not generated this time.
        const slots: SessionExercise[][] = [];
        for (const type of types) {
          const generate = Object.hasOwn(plugin.generators, type) ? plugin.generators[type] : null;
          const made = (generate?.(item, {
            sectionLevel,
            taughtItems,
            sentences: [],
            facet: row.facet,
          }) ?? []) as SessionExercise[];
          // Each candidate with the question key of the generated exercise it stands for, so an
          // edited pin is recognised by its original's key, not its own payload's.
          const fit = made
            .filter(usesTaughtOnly)
            .map((e) => ({ key: questionKey(e), e }))
            .map(({ key, e }) => ({ key, e: pins.get(key) ?? e }));
          const pick = fit.find(({ key }) => pins.has(key)) ?? fit[0];
          const slot = [
            ...(pick ? [pick.e] : []),
            ...[...pins].flatMap(([key, pin]) =>
              pin.type === type && key !== pick?.key ? [pin] : [],
            ),
          ];
          if (slot.length > 0) slots.push(slot);
        }
        const slot = pickRandom(slots);
        return slot && pickRandom(slot);
      });
      // FR-112: an item is reviewed on all its due facets or not at all.
      if (picked.some((e) => e === undefined)) continue;
      // shortcut: no sentences are loaded here, so sentence clips (word bank, reorder) are not
      // derived for reviews; upgrade by loading the item's sentences into the context.
      const clipContext = { sectionLevel, taughtItems, sentences: [] };
      picked.forEach((e, i) =>
        exercises.push({
          ...withAnswerClips(plugin, clipContext, [e!])[0]!,
          itemId,
          facet: reviewed[i]!.facet,
          plugin: pluginCode,
          courseId,
          correct: null,
          retry: false,
          skipped: false,
        }),
      );
      items++;
    }
  }
  return { exercises };
}

/** The server's grade of one response; near-misses count as right (FR-053). */
function isRight(exercise: SessionExercise, response: ExerciseResponse, plugin: LanguagePlugin) {
  try {
    return gradeResponse(exercise, response, plugin).result !== 'wrong';
  } catch (err) {
    // A malformed answer, or a second attempt that was not allowed; anything else is a 500.
    if (!(err instanceof z.ZodError || err instanceof SecondAttemptError)) throw err;
    throw new AppError('validation_failed', 'The response is not a valid answer', [
      { location: 'body', path: ['response'], message: 'Not a valid answer' },
    ]);
  }
}

/**
 * FR-112, FR-114, FR-117, NFR-20: grades one answer on the server and saves it in one
 * transaction. A wrong answer queues its exercise again at the end of the session until it is
 * right; only the first answer of each exercise counts, and only it appends a review_log row.
 * Once all of an item's facets in the session are answered, the whole item moves: up one stage
 * when every facet was right (plus review XP), down when any was wrong. The log row of that last
 * answer shows the move; earlier ones show none. Stopping mid-session keeps every settled item.
 * FR-052, SDD section 8 (#369): with an Idempotency-Key, a retry whose first response was lost
 * gets that response again, even after the answer finished (and deleted) the session.
 */
export function answer(
  db: Pool,
  userId: ScopedUserId,
  sessionId: number,
  body: ReviewAnswerRequest,
  intervalHours: readonly number[],
  now = new Date(),
  idempotencyKey?: string,
): Promise<ReviewAnswerResult> {
  return completeOnce(
    db,
    userId,
    idempotencyKey,
    { review: { sessionId, body } },
    // Fields added to the result later get their defaults here, so an older saved one still parses.
    (saved) => reviewAnswerResultSchema.parse({ achievements: [], ...(saved as object) }),
    (client) => answerIn(client, userId, sessionId, body, intervalHours, now),
  );
}

async function answerIn(
  client: Queryable,
  userId: ScopedUserId,
  sessionId: number,
  body: ReviewAnswerRequest,
  intervalHours: readonly number[],
  now: Date,
): Promise<ReviewAnswerResult> {
  const session = await q.lockOwnReviewSession(client, userId, sessionId);
  if (!session) throw new AppError('not_found', 'Review session not found');
  const state = reviewSessionStateSchema.parse(session.state);
  const exercise = state.exercises[body.index];
  if (!exercise) {
    throw new AppError('validation_failed', 'No exercise at this index', [
      { location: 'body', path: ['index'], message: `Expected below ${state.exercises.length}` },
    ]);
  }
  if (exercise.correct !== null || exercise.skipped) {
    throw new AppError('conflict', 'This exercise is already answered');
  }
  // Issue #359: enrollment and user_stats before item_progress, the order lesson completions
  // take them in (`lockForProgress`); otherwise the two can deadlock.
  await lockForProgress(client, userId, exercise.courseId, now);
  // Saves the session (deleting it once every exercise is answered or skipped), then runs the
  // booster step: FR-169, finishing a session with nothing left due clears the reviews.
  // shortcut: a booster earned mid-session shows in the player only on the results screen;
  // re-read /me/stats after each answer if learners miss it.
  const save = async (xpEarned = 0) => {
    const finished = state.exercises.every((e) => e.correct !== null || e.skipped);
    if (finished) await q.deleteReviewSession(client, session.id);
    else await q.saveReviewSessionState(client, session.id, state);
    // #353: only servable items count as left due, or unservable ones block the booster forever.
    const cleared = finished && !(await hasServableItem(client, userId, now));
    await grantEarnedBoosters(client, userId, xpEarned, cleared ? ['reviews_cleared'] : [], now);
  };

  // FR-134, FR-135 (owner decision on #68): a skipped listening exercise counts for nothing,
  // with no review_log row; the item moves on its other facets. Listening comes first among an
  // item's exercises, so its other answers settle it.
  // shortcut: a skip sent after every other facet of the item was answered leaves the item
  // due and unmoved; settle it here too if clients ever answer out of order.
  if ('skipped' in body) {
    if (!LISTENING_EXERCISE_TYPES.includes(exercise.type)) {
      throw new AppError('validation_failed', 'Only listening exercises can be skipped', [
        { location: 'body', path: ['skipped'], message: 'Not a listening exercise' },
      ]);
    }
    exercise.skipped = true;
    await save();
    return { correct: false, stage: null, xpEarned: 0, retryIndex: null, achievements: [] };
  }

  const correct = isRight(exercise, body.response, languagePlugins.get(exercise.plugin));
  exercise.correct = correct;
  exercise.response = body.response;
  const retryIndex = correct
    ? null
    : state.exercises.push({ ...exercise, response: undefined, correct: null, retry: true }) - 1;
  if (exercise.retry) {
    await save();
    return { correct, stage: null, xpEarned: 0, retryIndex, achievements: [] };
  }

  const { itemId, facet } = exercise;
  const row = await q.recordFacetAnswer(client, userId, itemId, facet, correct, now);
  if (!row) {
    // #282: an edit removed this facet since the session started, or #374: it is no longer due
    // (another answer, a reset or a retire moved it). The answer counts for nothing, so the
    // session can still finish and the item's other facets still move.
    if (retryIndex !== null) state.exercises.pop();
    await save();
    return { correct, stage: null, xpEarned: 0, retryIndex: null, achievements: [] };
  }

  const siblings = state.exercises.filter((e) => e.itemId === itemId && !e.retry && !e.skipped);
  let next: { stage: Stage; dueAt: Date | null } | null = null;
  if (siblings.every((e) => e.correct !== null)) {
    const right = siblings.every((e) => e.correct);
    // An item's facets share one stage, so all its entries move together: also one for a facet
    // added since the session started (#267) or one the item no longer has (#225), which no
    // session serves.
    const scheduled = new FixedLadderScheduler(intervalHours).next(row.stage, right, now);
    next = { stage: scheduled.stage as Stage, dueAt: scheduled.dueAt };
    await q.setItemStage(client, userId, itemId, next.stage, next.dueAt);
  }
  const log = await q.insertReviewLog(client, {
    userId,
    itemId,
    facet,
    exerciseType: exercise.type,
    correct,
    stageBefore: row.stage,
    stageAfter: next?.stage ?? row.stage,
  });
  let xpEarned = 0;
  if (next && siblings.every((e) => e.correct)) {
    const xp = await awardXp(client, {
      userId,
      courseId: exercise.courseId,
      reason: 'review_correct',
      refId: log.id,
      at: now,
    });
    xpEarned = xp.xpEarned;
  }
  const stage = next?.stage ?? null;

  await save(xpEarned);
  // FR-165: only the metrics this answer could change (a log row always; the stage when the
  // item moved; streak and weekly XP when XP was awarded).
  const achievements = await evaluateAchievements(
    client,
    userId,
    REVIEW_METRICS.filter(
      (m) =>
        m === 'reviews_in_day' ||
        (m === 'familiar_items' && next !== null) ||
        ((m === 'streak_days' || m === 'xp_in_week') && xpEarned > 0),
    ),
    exercise.courseId,
  );
  return { correct, stage, xpEarned, retryIndex, achievements };
}

/**
 * FR-116: sends every facet of the learner's item back to stage 1 (due after its interval) or
 * retires it (stage 8, never due), in one transaction, with a review_log row per facet showing the
 * move (owner decision on #78). 404 when the item is not in the learner's reviews.
 * An open review session keeps the item's exercises; answering one counts for nothing, as the
 * item is no longer due (#374).
 */
export async function setItemProgress(
  db: Pool,
  userId: ScopedUserId,
  key: string,
  { action }: ItemProgressRequest,
  intervalHours: readonly number[],
  now = new Date(),
): Promise<ItemProgressResult> {
  return withTransaction(db, async (client) => {
    const entries = await q.lockItemEntries(client, userId, key);
    if (entries.length === 0) throw new AppError('not_found', 'Item not in your reviews');
    const stage: Stage = action === 'reset' ? 1 : 8;
    const dueAt = action === 'reset' ? new Date(now.getTime() + intervalHours[0]! * HOUR) : null;
    const itemId = entries[0]!.item_id;
    await q.setItemStage(client, userId, itemId, stage, dueAt);
    for (const e of entries) {
      await q.insertReviewLog(client, {
        userId,
        itemId,
        facet: e.facet,
        exerciseType: `manual_${action}`,
        // Not an answer: a reset reads as a miss, a retire as a pass.
        correct: action === 'retire',
        stageBefore: e.stage,
        stageAfter: stage,
      });
    }
    return {
      facets: entries.map((e) => ({
        facet: e.facet,
        stage,
        dueAt: dueAt?.toISOString() ?? null,
      })),
    };
  });
}
