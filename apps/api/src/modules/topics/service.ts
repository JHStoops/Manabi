import type { Topic, TopicDetail, TopicList } from '@manabi/core';
import type { Queryable } from '../../db/db';
import { AppError } from '../../errors';
import { toItem } from '../lessons/service';
import * as q from './queries';

// Study by topic (FR-245): the topic grid and a topic's words with the learner's stages.

const toTopic = (row: q.TopicRow): Topic => ({
  key: row.key,
  courseId: row.course_id,
  title: row.title,
  icon: row.icon,
  learned: row.learned,
  total: row.total,
});

export async function listTopics(db: Queryable, userId: number): Promise<TopicList> {
  return { topics: (await q.listTopics(db, userId)).map(toTopic) };
}

/** A topic of a course the learner is not enrolled in is not found, as in the list. */
export async function getTopic(db: Queryable, userId: number, key: string): Promise<TopicDetail> {
  const row = await q.findTopic(db, userId, key);
  if (!row) throw new AppError('not_found', 'Topic not found');
  const words = await q.listTopicWords(db, userId, row.id);
  return {
    ...toTopic(row),
    words: words.map((w) => ({ item: toItem(w), stage: w.stage, taught: w.taught })),
  };
}
