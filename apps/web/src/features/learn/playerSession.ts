import type { TFunction } from 'i18next';
import { gradeResponse } from '@manabi/core';
import type { CompletionResponse, LanguagePlugin, ReviewExercise } from '@manabi/core';
import { plugins } from '../../state/plugins';
import { savedAnswers } from './lessonPlayer';
import type { PlayerSession } from './lessonPlayer';

// What the player reads from a session, whatever its kind.

/**
 * FR-262, FR-047: which of the answers the server kept were wrong in the end (as the player graded
 * them: the last try alone), so a resumed session still brings those exercises back.
 */
export function missedAnswers(session: PlayerSession): number[] {
  const answers = savedAnswers(session);
  return session.exercises.flatMap((exercise, index) => {
    const answer = answers[index];
    if (!answer || !('attempts' in answer)) return [];
    const plugin = plugins.get(pluginOf(exercise) || ('plugin' in session ? session.plugin : ''));
    const last = { attempts: answer.attempts.slice(-1) };
    return gradeResponse(exercise, last, plugin).result === 'wrong' ? [index] : [];
  });
}

/**
 * FR-053's accuracy, computed here for a preview (FR-224), which records nothing: the whole
 * percentage of first-pass responses the shared grader counts right (near-misses count).
 */
export function previewAccuracy(
  session: PlayerSession,
  responses: CompletionResponse[],
  plugin: LanguagePlugin,
) {
  // FR-134, FR-074: skipped exercises count neither way, as on the server.
  const answered = session.exercises.flatMap((exercise, i) => {
    const response = responses[i]!;
    return 'skipped' in response ? [] : [{ exercise, response }];
  });
  const right = answered.filter(({ exercise, response }) => {
    try {
      return gradeResponse(exercise, response, plugin).result !== 'wrong';
    } catch {
      return false;
    }
  }).length;
  return answered.length ? Math.round((100 * right) / answered.length) : 0;
}

/** What the session is: its intro's heading and the page's title. */
export function sessionTitle(
  t: TFunction,
  session: PlayerSession,
  plugin?: LanguagePlugin,
): string {
  if ('drill' in session) {
    const term = plugin?.teachingCard(session.item, session.sectionLevel).term ?? '';
    return `${t('drill.title')} ${term}`;
  }
  if ('topic' in session) return t('topics.sessionTitle', { topic: session.topicTitle });
  if ('storyTitle' in session) return t('stories.sessionTitle', { story: session.storyTitle });
  if ('studyList' in session) return t('studyLists.sessionTitle', { name: session.studyListName });
  if ('component' in session) return t('components.sessionTitle', { component: session.component });
  if ('listening' in session) return t('listening.sessionTitle');
  if ('script' in session) return t('characterPractice.sessionTitle', { title: session.title });
  if ('practiceMode' in session) return session.modeTitle;
  if ('challenge' in session) return t('challenge.title', { unit: session.unitTitle });
  if ('unitId' in session) return t('testOut.title', { unit: session.unitTitle });
  if ('sectionId' in session) return t('testOut.title', { unit: session.sectionTitle });
  if ('lessonTitle' in session) return session.lessonTitle;
  return t('area.review');
}

/** A review mixes courses, so each of its exercises names its own plugin. */
export const pluginOf = (exercise: object) => (exercise as Partial<ReviewExercise>).plugin;
/** The plugins a session is played with, by code. */
export const pluginsOf = (session: PlayerSession): string[] =>
  'plugin' in session ? [session.plugin] : session.exercises.map((e) => pluginOf(e)!);
export const unknownPlugin = (session: PlayerSession) =>
  pluginsOf(session).find((id) => !plugins.has(id));
