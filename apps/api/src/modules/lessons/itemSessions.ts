import type { Pool } from 'pg';
import {
  componentSessionSchema,
  componentStateSchema,
  DRILL_EXERCISES,
  drillStateSchema,
  lessonRecipes,
  LISTENING_EXERCISE_TYPES,
  listeningSessionSchema,
  listeningStateSchema,
  studyListSessionSchema,
  studyListStateSchema,
  teachingCardSchema,
  topicSessionSchema,
  topicStateSchema,
} from '@manabi/core';
import type {
  ComponentCompletion,
  ComponentSession,
  DrillCompletion,
  DrillSession,
  DrillState,
  GeneratorContext,
  Item,
  LessonSessionState,
  ListeningCompletion,
  ListeningSession,
  ListeningStart,
  SessionExercise,
  StudyListCompletion,
  StudyListSession,
  StudyListState,
  TopicCompletion,
  TopicSession,
  TopicState,
} from '@manabi/core';
import { withTransaction } from '../../db/db';
import type { Queryable } from '../../db/db';
import { AppError } from '../../errors';
import { languagePlugins } from '../../plugins';
import type { ScopedUserId } from '../auth/service';
import { findCourse } from '../courses/queries';
import { listStoredReviewExercises } from '../reviews/queries';
import { finishPractice, practisedCourse } from './completion';
import type { Finishing } from './completion';
import { drawingOn, fillExercises, toItem } from './exercises';
import { enrolledCourse } from './practiceModes';
import * as q from './queries';

// Practice on chosen items: a drill on one (FR-094), or a few of a topic (FR-245), a component
// (FR-248), a study list (FR-250) or a level's listening (FR-254).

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
export async function completeDrill(finishing: Finishing): Promise<DrillCompletion> {
  const { client, session } = finishing;
  const [item] = await q.listItemsByIds(client, [session.item_id!]);
  if (!item) throw new AppError('not_found', 'Item not found');
  const course = await findCourse(client, item.course_id);
  if (!course) throw new AppError('not_found', 'Course not found');
  const done = await finishPractice(finishing, {
    courseId: item.course_id,
    plugin: languagePlugins.forCourse(course),
    exercises: drillStateSchema.parse(session.state).exercises,
    refId: item.id,
  });
  return { itemKey: item.key, ...done };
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
export async function buildItemSetState(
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
export async function completeTopic(finishing: Finishing): Promise<TopicCompletion> {
  const { client, session } = finishing;
  const topic = await q.findTopicById(client, session.topic_id!);
  if (!topic) throw new AppError('not_found', 'Topic not found');
  const { exercises, itemIds } = topicStateSchema.parse(session.state);
  const done = await finishPractice(finishing, {
    courseId: topic.course_id,
    plugin: languagePlugins.get(topic.plugin),
    exercises,
    itemIds,
  });
  return { topicKey: topic.key, ...done };
}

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
  const items = await q.listStudyListPracticeItems(db, userId, listId);
  const none = 'This list has no learned items to practise yet';
  // The items are all learned, so none brings a teaching card or a note about the path.
  return studyListStateSchema.parse({
    studyList: true,
    ...(await buildItemSetState(db, items, drawing, none)),
  });
}

/**
 * FR-250, NFR-20: completes a list session inside `completeSession`'s transaction, as a topic
 * session: re-graded, drill XP (reason `drill`, no ref_id), answers on due items applied as review
 * answers (FR-058). No review entries or path progress (owner decision on #293).
 */
export async function completeStudyList(finishing: Finishing): Promise<StudyListCompletion> {
  const { client, userId, session } = finishing;
  // The session is the learner's own, and deleting the list deletes its session.
  const list = (await q.findStudyList(client, userId, session.study_list_id!))!;
  const { exercises, itemIds } = studyListStateSchema.parse(session.state);
  const done = await finishPractice(finishing, {
    courseId: list.course_id,
    plugin: languagePlugins.get(list.plugin),
    exercises,
    itemIds,
  });
  return { studyListId: list.id, ...done };
}

/**
 * FR-248: a component session is stored as a practice mode session whose mode is this prefix and
 * the component (no migration); a plugin's mode id never has a colon (`practiceModeIdSchema`).
 */
export const COMPONENT_MODE = 'component:';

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
export const LISTENING_MODE = 'listening:';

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
export async function completeListening(finishing: Finishing): Promise<ListeningCompletion> {
  const { exercises, itemIds } = listeningStateSchema.parse(finishing.session.state);
  const done = await finishPractice(finishing, {
    ...(await practisedCourse(finishing)),
    exercises,
    itemIds,
  });
  return { listening: true, ...done };
}

/** FR-248: completes a component session as a topic session (`completeItemSet`). */
export async function completeComponent(finishing: Finishing): Promise<ComponentCompletion> {
  const { component, exercises, itemIds } = componentStateSchema.parse(finishing.session.state);
  const done = await finishPractice(finishing, {
    ...(await practisedCourse(finishing)),
    exercises,
    itemIds,
  });
  return { component, ...done };
}
