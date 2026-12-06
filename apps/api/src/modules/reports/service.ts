import type { Pool } from 'pg';
import {
  acceptsAnswerReports,
  FILL_BLANK_TYPE,
  getExerciseType,
  gradeResponse,
  idSchema,
  parseItemData,
  payloadItemIds,
  pluginIdSchema,
  SecondAttemptError,
  sessionExerciseSchema,
  z,
} from '@manabi/core';
import type {
  AcceptScope,
  AnswerReport,
  AnswerReportPage,
  AnswerReportReceipt,
  AnswerReportsQuery,
  CreateAnswerReportRequest,
  PinsToReview,
  PinToReview,
  LanguagePlugin,
  SessionExercise,
} from '@manabi/core';
import type { Queryable } from '../../db/db';
import { withTransaction } from '../../db/db';
import { AppError } from '../../errors';
import { languagePlugins } from '../../plugins';
import type { ScopedUserId } from '../auth/service';
import type { ItemRow, JsonObject } from '../content/rows';
import { segment } from '../authoring/lessonEditorService';
import { archiveExercise, deleteExercise, insertExercise } from '../authoring/lessonEditorQueries';
import { deleteOrArchive } from '../authoring/service';
import { setItemOverrides } from '../content/queries';
import { stableJson } from '../lessons/service';
import * as q from './queries';

// Answer reports (FR-054, FR-229; Product Spec sections 4 and 11). A learner files one from the
// feedback bar; an author accepts it (the answer joins the exercise's accept list) or dismisses
// it. Reports and accept lists are content: nothing here writes to a progress table.

/** The exercise as the session served it, and where it came from. */
interface Played {
  exercise: SessionExercise;
  courseId: number;
  plugin: string;
  lessonId: number | null;
  itemId: number | null;
}

// `itemIds` (unit challenge, topic sessions) names the item each exercise was made for.
const sessionStateSchema = z.object({
  exercises: z.array(sessionExerciseSchema),
  itemIds: z.array(idSchema).optional(),
});
const reviewStateSchema = z.object({
  exercises: z.array(
    sessionExerciseSchema.extend({ itemId: idSchema, courseId: idSchema, plugin: pluginIdSchema }),
  ),
});

/**
 * The server's copy of the exercise, found in the learner's own session by type and payload, so
 * a report never carries a payload the client made up. Null when the session is not theirs or
 * has no such exercise.
 */
async function findPlayed(
  db: Queryable,
  userId: number,
  body: CreateAnswerReportRequest,
): Promise<Played | null> {
  const wanted = stableJson({ type: body.exercise.type, payload: body.exercise.payload });
  const same = (e: SessionExercise) => stableJson({ type: e.type, payload: e.payload }) === wanted;
  if (body.session.kind === 'lesson') {
    const session = await q.findLessonSession(db, userId, body.session.id);
    if (!session) return null;
    const state = sessionStateSchema.parse(session.state);
    const index = state.exercises.findIndex(same);
    if (index < 0) return null;
    const exercise = state.exercises[index]!;
    return {
      exercise: { type: exercise.type, payload: exercise.payload },
      courseId: session.course_id,
      plugin: session.plugin,
      // A unit test-out has no lesson: accepting pins its exercise at item level.
      lessonId: session.lesson_id,
      // A drill's exercises are all for its item (a choice's first itemId may be a distractor);
      // #286: other generated questions name their item, in a tile or in `itemId`.
      itemId:
        session.item_id ?? state.itemIds?.[index] ?? payloadItemIds(exercise.payload)[0] ?? null,
    };
  }
  const session = await q.findReviewSession(db, userId, body.session.id);
  if (!session) return null;
  const exercise = reviewStateSchema.parse(session.state).exercises.find(same);
  if (!exercise) return null;
  return {
    exercise: { type: exercise.type, payload: exercise.payload },
    courseId: exercise.courseId,
    plugin: exercise.plugin,
    lessonId: null,
    itemId: exercise.itemId,
  };
}

const toReceipt = (row: q.AnswerReportRow): AnswerReportReceipt => ({
  id: row.id,
  status: row.status,
  createdAt: row.created_at.toISOString(),
});

/**
 * FR-054: files the learner's report that `answer` should be accepted for an exercise of their
 * session. Only exercises with an accept list can be reported, and only answers the grader marks
 * wrong. Filing the same open report again returns the first one.
 */
export async function fileReport(
  pool: Pool,
  userId: ScopedUserId,
  body: CreateAnswerReportRequest,
): Promise<{ report: AnswerReportReceipt; created: boolean }> {
  return withTransaction(pool, async (db) => {
    await q.lockUserReports(db, userId);
    const played = await findPlayed(db, userId, body);
    if (!played) throw new AppError('not_found', 'Exercise not found in this session');
    const { exercise } = played;
    if (!acceptsAnswerReports(exercise)) {
      throw new AppError('validation_failed', 'This exercise has no accept list to add to', [
        { location: 'body', path: ['exercise'], message: 'Not a typed exercise' },
      ]);
    }
    let result;
    try {
      result = gradeResponse(
        exercise,
        { attempts: [body.answer] },
        languagePlugins.get(played.plugin),
      ).result;
    } catch (err) {
      if (!(err instanceof z.ZodError || err instanceof SecondAttemptError)) throw err;
      throw new AppError('validation_failed', 'Not a valid answer for this exercise', [
        { location: 'body', path: ['answer'], message: 'Not a valid answer' },
      ]);
    }
    if (result !== 'wrong') throw new AppError('conflict', 'This answer is already accepted');

    const duplicate = await q.findOpenDuplicate(db, {
      userId,
      type: exercise.type,
      payload: exercise.payload,
      answer: body.answer,
    });
    if (duplicate) return { report: toReceipt(duplicate), created: false };

    const exerciseId = await q.findStoredExercise(
      db,
      { courseId: played.courseId, lessonId: played.lessonId, itemId: played.itemId },
      exercise.type,
      exercise.payload,
    );
    if (exerciseId === null && played.itemId === null && played.lessonId === null) {
      // A test-out's or practice mode's generated exercise names no item (a test-out's, answered in
      // English), and has no lesson.
      throw new AppError('conflict', 'This exercise cannot be reported');
    }
    const row = await q.insertReport(db, {
      userId,
      exerciseId,
      itemId: played.itemId,
      lessonId: played.lessonId,
      type: exercise.type,
      payload: exercise.payload,
      answer: body.answer,
    });
    return { report: toReceipt(row), created: true };
  });
}

const encodeCursor = (id: number) => Buffer.from(String(id)).toString('base64url');

function decodeCursor(cursor: string): number {
  const id = Number(Buffer.from(cursor, 'base64url').toString());
  if (!Number.isSafeInteger(id) || id < 0) throw new AppError('bad_request', 'Invalid cursor');
  return id;
}

/**
 * FR-229 (#303): where a report's answer can go, the default first. A generated question about
 * the item alone whose generator takes the item's also-accepted answers: the item only (isolated
 * questions are not pinned). A sentence-based one: that question first (a pin keyed by its
 * sentence, #286), or the item. Every other report (owner decision on #286: the answer is the
 * written form): the exercise.
 */
function acceptScopes(row: q.InboxReportRow): AcceptScope[] {
  if (row.exercise_id !== null || row.item_type === null) return ['exercise'];
  const plugin = languagePlugins.get(row.plugin);
  const exercise = { type: row.exercise_type, payload: row.exercise_payload };
  if ((plugin.alsoAcceptedFacet?.(exercise, row.item_type) ?? null) === null) return ['exercise'];
  return plugin.sentenceTypes?.includes(row.exercise_type) ? ['exercise', 'item'] : ['item'];
}

function toReport(row: q.InboxReportRow): AnswerReport {
  const accept = Array.isArray(row.current_accept) ? (row.current_accept as unknown[]) : null;
  return {
    id: row.id,
    status: row.status,
    exerciseType: row.exercise_type,
    exercisePayload: row.exercise_payload,
    givenAnswer: row.given_answer,
    exerciseId: row.exercise_id,
    currentAccept:
      accept?.flatMap((a) =>
        a && typeof (a as { text?: unknown }).text === 'string'
          ? [(a as { text: string }).text]
          : [],
      ) ?? null,
    itemId: row.item_id,
    lessonId: row.lesson_id,
    courseId: row.course_id,
    courseTitle: row.course_title,
    plugin: row.plugin,
    reporter: row.reporter,
    acceptScopes: acceptScopes(row),
    createdAt: row.created_at.toISOString(),
    resolvedAt: row.resolved_at?.toISOString() ?? null,
  };
}

/** FR-229: one page of reports of a status (open by default), oldest first. */
export async function listReports(
  db: Queryable,
  query: AnswerReportsQuery,
): Promise<AnswerReportPage> {
  const rows = await q.listReports(db, {
    status: query.status,
    afterId: query.cursor === undefined ? null : decodeCursor(query.cursor),
    // One extra row tells whether another page follows.
    limit: query.limit + 1,
  });
  const page = rows.slice(0, query.limit);
  return {
    items: page.map(toReport),
    nextCursor: rows.length > query.limit ? encodeCursor(page.at(-1)!.id) : null,
  };
}

async function getReport(db: Queryable, id: number): Promise<AnswerReport> {
  const row = await q.findInboxReport(db, id);
  if (!row) throw new AppError('not_found', 'Report not found');
  return toReport(row);
}

async function openReport(db: Queryable, id: number): Promise<q.AnswerReportRow> {
  const report = await q.lockReport(db, id);
  if (!report) throw new AppError('not_found', 'Report not found');
  if (report.status !== 'open') throw new AppError('conflict', 'This report is already resolved');
  return report;
}

/**
 * The stored exercise the report's answer goes into, locked. A generated exercise is pinned
 * first, so the accept list persists: into the lesson it was played in, or at item level (where
 * reviews find it) for a review or test-out, or when that lesson is gone. A copy already pinned in
 * that context is extended instead of pinning another, and the other open reports of the same
 * generated exercise in that context are pointed at the pinned one.
 */
async function targetExercise(db: Queryable, report: q.AnswerReportRow) {
  if (report.exercise_id !== null) {
    const exercise = await q.lockExercise(db, report.exercise_id);
    if (!exercise || exercise.archived_at !== null) {
      throw new AppError('conflict', 'The exercise was removed; dismiss the report instead');
    }
    return exercise;
  }
  const pin = { type: report.exercise_type, payload: report.exercise_payload };
  const inLesson = report.lesson_id !== null && (await q.isActiveLesson(db, report.lesson_id));
  const context = {
    lessonId: inLesson ? report.lesson_id : null,
    itemId: inLesson ? null : report.item_id,
  };
  if (!inLesson && (context.itemId === null || !(await q.isActiveItem(db, context.itemId)))) {
    throw new AppError('conflict', "The exercise's lesson and item were removed; dismiss it");
  }
  const { course_id: courseId } = (await q.findInboxReport(db, report.id))!;
  const existing = await q.findStoredExercise(db, { courseId, ...context }, pin.type, pin.payload);
  const exerciseId =
    existing ??
    (context.lessonId !== null
      ? await insertExercise(db, { lessonId: context.lessonId, origin: 'pinned', ...pin })
      : await q.insertItemExercise(db, { itemId: context.itemId!, ...pin })
    ).id;
  await q.linkOpenReports(db, {
    ...pin,
    lessonId: report.lesson_id,
    itemId: report.item_id,
    exerciseId,
  });
  return (await q.lockExercise(db, exerciseId))!;
}

/**
 * FR-229 (#303): adds the answer to the item's also-accepted answers for the facet the question
 * asked, in `overrides` (FR-221: kept across re-imports). The list starts from the item's merged
 * one, so a pack's entries are kept. An answer that already folds to one of them is not added
 * again; the plugin's item schema checks the rest (FR-228).
 */
async function acceptForItem(db: Queryable, report: q.AnswerReportRow): Promise<void> {
  const item = report.item_id === null ? null : await q.lockItem(db, report.item_id);
  if (!item || item.archived_at !== null) {
    throw new AppError('conflict', 'The item was removed; dismiss the report instead');
  }
  const plugin = languagePlugins.get(item.plugin);
  const exercise = { type: report.exercise_type, payload: report.exercise_payload };
  const facet = plugin.alsoAcceptedFacet?.(exercise, item.type) ?? null;
  if (facet === null) throw new AppError('conflict', 'This answer cannot be accepted for the item');
  const issues = await addAlsoAccepted(db, item, facet, report.given_answer);
  if (issues) throw new AppError('conflict', 'The answer does not fit the item', issues);
}

/**
 * Adds `answer` to a locked item's also-accepted answers for `facet` (FR-221 overrides, updated
 * on `item` too). The list starts from the item's merged one, so a pack's entries are kept. An
 * answer that already folds to one of them is not added again. Returns the item schema's issues
 * when it rejects the answer (FR-228: one the item already teaches, say), else null.
 */
async function addAlsoAccepted(
  db: Queryable,
  item: ItemRow & { plugin: string },
  facet: string,
  answer: string,
): Promise<z.ZodIssue[] | null> {
  const plugin = languagePlugins.get(item.plugin);
  const merged = { ...item.data, ...item.overrides };
  const also = isObject(merged.alsoAccepted) ? merged.alsoAccepted : {};
  const list = Array.isArray(also[facet]) ? (also[facet] as unknown[]) : [];
  const fold = (text: unknown) => plugin.normalizeAnswer(String(text), {});
  if (list.some((a) => fold(a) === fold(answer))) return null;
  const overrides = { ...item.overrides, alsoAccepted: { ...also, [facet]: [...list, answer] } };
  try {
    parseItemData(plugin, item.type, { ...item.data, ...overrides });
  } catch (err) {
    if (!(err instanceof z.ZodError)) throw err;
    return err.issues;
  }
  await setItemOverrides(db, item.key, overrides);
  item.overrides = overrides;
  return null;
}

const acceptTexts = (payload: JsonObject) =>
  Array.isArray(payload.accept)
    ? (payload.accept as unknown[]).flatMap((a) =>
        isObject(a) && typeof a.text === 'string' ? [a.text] : [],
      )
    : [];

/**
 * #305 (owner decision on #287, Q5): sorts the report pins made before #286 into the new model,
 * once each (migration 0017 leaves them unsorted), logging what it does to each:
 * - an isolated question whose answer is the item's meaning or reading (`alsoAcceptedFacet`):
 *   the answers added to it since it was generated (its accept list then is in the report it was
 *   pinned from) join the item's alsoAccepted for that facet. If nothing else changed, the pin
 *   goes (archived when a report refers to it); otherwise, or with no report to compare with, it
 *   stays, listed for review (`edited`), so no author edit is lost;
 * - a fill the blank (the only sentence question with an accept list): re-keyed by the sentence
 *   its text came from and its item (#286), or listed for review when that sentence is gone;
 * - any other pin (answered with the written form, owner decision on #303) stays as it is.
 * A pin whose item cannot be found is listed for review. Pins of archived lessons or items wait
 * until those are restored. Each pin is one transaction; content rows only, no progress table is
 * touched. A rerun finds nothing left to sort.
 */
export async function sortReportPins(pool: Pool, log: (message: string) => void): Promise<void> {
  for (const id of await q.listUnsortedPins(pool)) {
    try {
      await withTransaction(pool, (db) => sortPin(db, id, (m) => log(`#305 pin ${id}: ${m}`)));
    } catch (err) {
      // A pin the plugin cannot read must not stop the API from starting; it stays unsorted.
      log(`#305 pin ${id}: not sorted (${err instanceof Error ? err.message : String(err)})`);
    }
  }
}

// shortcut: an added answer the item schema rejects is taken as already taught (FR-228 rejects
// taught ones); one rejected for its form would go with the pin, so it is logged. Upgrade if the
// log shows such answers.
async function sortPin(db: Queryable, id: number, log: (message: string) => void): Promise<void> {
  const pin = await q.lockUnsortedPin(db, id);
  if (!pin) return;
  const done = (review: q.PinReview, what: string, original?: JsonObject) => {
    log(`${pin.type}, ${what}`);
    return q.setPinSorted(db, id, review, original ?? null);
  };
  const itemId = pin.item_id ?? payloadItemIds(pin.payload)[0] ?? pin.report_item_id;
  const item = itemId === null ? null : await q.lockItem(db, itemId);
  if (!item || item.archived_at !== null) return done('no_item', 'item not found: for review');
  const plugin = languagePlugins.get(item.plugin);
  const original = pin.original_payload ?? omitAccept(pin.payload);

  if (pin.type === FILL_BLANK_TYPE) {
    if (typeof original.sentenceId === 'number') return done('none', 'already keyed');
    const blank = acceptTexts(pin.payload)[0] ?? '';
    const text = `${String(original.before)}${blank}${String(original.after)}`;
    const sentenceId = await q.findItemSentence(db, item.id, text);
    if (sentenceId === null) return done('no_sentence', 'sentence not found: for review');
    return done('none', `re-keyed to sentence ${sentenceId}`, {
      ...original,
      sentenceId,
      itemId: item.id,
    });
  }
  const facet = plugin.alsoAcceptedFacet?.({ type: pin.type, payload: pin.payload }, item.type);
  if (!facet) return done('none', 'kept: not a meaning or reading question');
  const texts = acceptTexts(pin.payload);
  const generated = pin.report_payload ? acceptTexts(pin.report_payload) : null;
  const moved: string[] = [];
  for (const answer of generated ? texts.filter((t) => !generated.includes(t)) : texts) {
    const issues = await addAlsoAccepted(db, item, facet, answer);
    if (issues) log(`"${answer}" not added (${issues[0]!.message})`);
    else moved.push(answer);
  }
  const what = `answers [${moved.join(', ')}] in ${item.key} alsoAccepted.${facet}`;
  const edited =
    generated === null ||
    generated.some((t) => !texts.includes(t)) ||
    stableJson(omitAccept(pin.payload)) !== stableJson(original);
  if (edited) return done('edited', `${what}; edited or nothing to compare with: for review`);
  await done('none', `${what}; pin removed`);
  await deleteOrArchive(
    db,
    () => deleteExercise(db, id),
    () => archiveExercise(db, id),
  );
}

function omitAccept(payload: JsonObject): JsonObject {
  const rest = { ...payload };
  delete rest.accept;
  return rest;
}

/** #305: the pins marked for review, for the authoring inbox. */
export async function listPinsToReview(db: Queryable): Promise<PinsToReview> {
  return {
    items: (await q.listPinsToReview(db)).map((r) => ({
      id: r.id,
      type: r.type,
      payload: r.payload,
      itemId: r.item_id,
      itemKey: r.item_key,
      lessonId: r.lesson_id,
      lessonTitle: r.lesson_title,
      reason: r.pin_review as PinToReview['reason'],
    })),
  };
}

/**
 * #305: an admin keeps a pin listed for review; it leaves the inbox. Not one whose sentence is
 * gone: it would never stand for a generated question again (#286), so it can only be removed.
 */
export async function keepPin(db: Queryable, id: number): Promise<PinsToReview> {
  if (!(await q.keepPin(db, id))) throw new AppError('not_found', 'Pin to review not found');
  return listPinsToReview(db);
}

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * FR-229: accepts the report: its answer joins the exercise's accept list, and the report closes.
 * An answer the grader already accepts with the current list (an earlier report added it, or it
 * matches after normalisation) is not added again. A course-language answer gets its tiles
 * segmented as the lesson editor does (DR-12); an answer in the base language has none, like the
 * generated ones. `wanted` picks one of the report's accept scopes (#303); the item scope adds
 * the answer to the item instead. One transaction; resolving is serialized, so concurrent accepts of one
 * generated exercise pin it once.
 */
export async function acceptReport(
  pool: Pool,
  adminId: ScopedUserId,
  id: number,
  wanted?: AcceptScope,
): Promise<AnswerReport> {
  await withTransaction(pool, async (db) => {
    await q.lockResolving(db);
    const report = await openReport(db, id);
    const scopes = acceptScopes((await q.findInboxReport(db, id))!);
    const scope = wanted ?? scopes[0]!;
    if (!scopes.includes(scope)) {
      throw new AppError('validation_failed', 'This report cannot be accepted that way', [
        { location: 'body', path: ['scope'], message: `Expected one of: ${scopes.join(', ')}` },
      ]);
    }
    if (scope === 'item') {
      await acceptForItem(db, report);
      await q.resolveReport(db, { id, status: 'accepted', resolvedBy: adminId });
      return;
    }
    const exercise = await targetExercise(db, report);
    const payload = structuredClone(exercise.payload);
    const accept = Array.isArray(payload.accept) ? (payload.accept as JsonObject[]) : null;
    if (!accept) throw new AppError('conflict', 'The exercise no longer has an accept list');
    const plugin = languagePlugins.get(exercise.plugin);
    if (!alreadyAccepted(exercise, report.given_answer, plugin)) {
      const tiles =
        payload.answerLanguage === 'base' ? [] : await segment(plugin, report.given_answer);
      // #251: marked, so a content pack re-import keeps it although the pack lacks it.
      accept.push({ text: report.given_answer, tiles, source: 'report' });
      const parsed = getExerciseType(exercise.type).payloadSchema.safeParse(payload);
      if (!parsed.success) {
        throw new AppError('conflict', 'The answer does not fit the exercise', parsed.error.issues);
      }
      await q.updateExercisePayload(db, exercise.id, payload);
    }
    await q.resolveReport(db, {
      id,
      status: 'accepted',
      resolvedBy: adminId,
      exerciseId: exercise.id,
    });
  });
  return getReport(pool, id);
}

/** Whether the stored exercise's grader already takes the answer (a near-miss counts). */
function alreadyAccepted(
  exercise: { type: string; payload: JsonObject },
  answer: string,
  plugin: LanguagePlugin,
): boolean {
  try {
    return gradeResponse(exercise, { attempts: [answer] }, plugin).result !== 'wrong';
  } catch {
    // A payload or answer the grader rejects: add the answer, and let the schema decide.
    return false;
  }
}

/** FR-229: dismisses the report; the exercise stays as it is. */
export async function dismissReport(
  pool: Pool,
  adminId: ScopedUserId,
  id: number,
): Promise<AnswerReport> {
  await withTransaction(pool, async (db) => {
    await q.lockResolving(db);
    await openReport(db, id);
    await q.resolveReport(db, { id, status: 'dismissed', resolvedBy: adminId });
  });
  return getReport(pool, id);
}
