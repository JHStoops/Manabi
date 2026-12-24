import type { Pool } from 'pg';
import { CHOICE_TYPE, storySessionSchema, storyStateSchema } from '@manabi/core';
import type { StoryCompletion, StorySession, StoryState } from '@manabi/core';
import { withTransaction } from '../../db/db';
import { AppError } from '../../errors';
import { languagePlugins } from '../../plugins';
import type { ScopedUserId } from '../auth/service';
import { finishPractice } from './completion';
import type { Finishing } from './completion';
import * as q from './queries';

// A story's comprehension questions (FR-253).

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
export async function completeStory(finishing: Finishing): Promise<StoryCompletion> {
  const { client, session } = finishing;
  const story = await q.findStoryById(client, session.story_id!);
  if (!story) throw new AppError('not_found', 'Story not found');
  const done = await finishPractice(finishing, {
    courseId: story.course_id,
    plugin: languagePlugins.get(story.plugin),
    exercises: storyStateSchema.parse(session.state).exercises,
  });
  return { storyKey: story.key, ...done };
}
