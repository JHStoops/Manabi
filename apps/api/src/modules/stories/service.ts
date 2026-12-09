import type { StoryDetail, StoryList, StoryProgress, StorySummary } from '@manabi/core';
import type { Queryable } from '../../db/db';
import { AppError } from '../../errors';
import { toItem } from '../lessons/service';
import * as q from './queries';

// Short stories (FR-253): the Stories list, a story's sentences and the reading position.

const toSummary = (row: q.StoryRow): StorySummary => ({
  key: row.key,
  courseId: row.course_id,
  title: row.title,
  icon: row.icon,
  levelCode: row.level_code,
  // Nothing is locked: the learner has not finished the recommended unit (owner decision, #296).
  beyond:
    row.beyond_unit === null ? null : { levelCode: row.level_code, unitTitle: row.beyond_unit },
  sentenceCount: row.sentence_count,
  position: Math.min(row.position, row.sentence_count),
  questionCount: row.question_count,
  credit: { source: row.source, licence: row.licence, ...(row.url ? { url: row.url } : {}) },
});

export async function listStories(db: Queryable, userId: number): Promise<StoryList> {
  return { stories: (await q.listStories(db, userId)).map(toSummary) };
}

/** A story of a course the learner is not enrolled in is not found, as in the list. */
async function requireStory(db: Queryable, userId: number, key: string): Promise<q.StoryRow> {
  const row = await q.findStory(db, userId, key);
  if (!row) throw new AppError('not_found', 'Story not found');
  return row;
}

export async function getStory(db: Queryable, userId: number, key: string): Promise<StoryDetail> {
  const row = await requireStory(db, userId, key);
  const sentences = await q.listStorySentences(db, row.id);
  const paragraphs: StoryDetail['paragraphs'] = [];
  let last = -1;
  for (const s of sentences) {
    if (s.story_paragraph !== last) {
      paragraphs.push([]);
      last = s.story_paragraph;
    }
    paragraphs.at(-1)!.push({
      id: s.id,
      text: s.text,
      translation: s.translation,
      tiles: s.tokens,
    });
  }
  return {
    ...toSummary(row),
    plugin: row.plugin,
    paragraphs,
    learnedItems: (await q.listLearnedStoryItems(db, userId, row.id)).map(toItem),
  };
}

export async function saveProgress(
  db: Queryable,
  userId: number,
  key: string,
  position: number,
): Promise<StoryProgress> {
  const row = await requireStory(db, userId, key);
  return { position: await q.saveProgress(db, userId, row.id, position, row.sentence_count) };
}
