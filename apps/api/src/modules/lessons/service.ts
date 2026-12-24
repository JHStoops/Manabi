import type { Pool } from 'pg';
import {
  lessonOrChallengeCompletionSchema,
  lessonSessionStateSchema,
  listeningAudioSchema,
  TEST_OUT_RESUME_HOURS,
} from '@manabi/core';
import type {
  CharacterPracticeCompletion,
  CompletionResponse,
  ComponentCompletion,
  DrillCompletion,
  LessonCompletion,
  LessonCompletionRequest,
  LessonSession,
  ListeningCompletion,
  PracticeModeCompletion,
  StoryCompletion,
  StudyListCompletion,
  TopicCompletion,
  UnitChallengeCompletion,
} from '@manabi/core';
import { withTransaction } from '../../db/db';
import { AppError } from '../../errors';
import { languagePlugins } from '../../plugins';
import {
  evaluateAchievements,
  LESSON_METRICS,
  recordDrawnCharacters,
} from '../achievements/service';
import type { ScopedUserId } from '../auth/service';
import { awardLessonXp, awardXp, getPath, grantEarnedBoosters } from '../courses/service';
import type { XpAward } from '../courses/service';
import { spokenClip } from '../media/service';
import { createReviewEntries } from '../reviews/service';
import { completeChallenge, isChallenge } from './challenges';
import { CHARACTER_MODE, completeCharacterPractice } from './characterPractice';
import {
  accuracyOf,
  answeredStateSchema,
  completeOnce,
  drawnItemKeys,
  gradeAll,
  withSavedAnswers,
} from './completion';
import { drawingOn, SESSION_RESUME_HOURS } from './exercises';
import {
  completeComponent,
  completeDrill,
  completeListening,
  completeStudyList,
  completeTopic,
  COMPONENT_MODE,
  LISTENING_MODE,
} from './itemSessions';
import { buildState } from './lessonState';
import type { RefresherOptions } from './lessonState';
import { completePracticeMode } from './practiceModes';
import * as q from './queries';
import { completeStory } from './storySessions';
import { isTestOut } from './testOuts';

// The lessons module's front: starting and finishing a lesson session, and what every session
// shares while it is played (FR-041, FR-050 to FR-053; SDD sections 6 and 7). Each other kind of
// session has a file of its own.

export { previewLesson, generateExercises } from './lessonState';
export { completeOnce } from './completion';
export { startTestOut, startSectionTestOut, completeTestOut } from './testOuts';
export { startChallenge } from './challenges';
export { startStorySession } from './storySessions';
export { listPracticeModes, startPracticeModeSession, enrolledCourse } from './practiceModes';
export { listCharacterPractice, startCharacterPracticeSession } from './characterPractice';
export { originalKey, questionKey, stableJson, toItem, withAnswerClips } from './exercises';
export type { RefresherOptions } from './lessonState';
export {
  startComponentSession,
  startDrill,
  startListeningSession,
  startStudyListSession,
  startTopicSession,
} from './itemSessions';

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
      if (session) {
        const finishing = { client, userId, session, body, srsIntervalHours };
        if (session.item_id) return completeDrill(finishing);
        if (session.story_id) return completeStory(finishing);
        if (session.topic_id) return completeTopic(finishing);
        if (session.practice_mode?.startsWith(COMPONENT_MODE)) return completeComponent(finishing);
        if (session.practice_mode?.startsWith(LISTENING_MODE)) return completeListening(finishing);
        if (session.practice_mode?.startsWith(CHARACTER_MODE)) {
          return completeCharacterPractice(finishing);
        }
        if (session.course_id) return completePracticeMode(finishing);
        if (session.study_list_id) return completeStudyList(finishing);
        if (isChallenge(session)) return completeChallenge(finishing, challengeMinSentences);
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
