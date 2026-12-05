import type { Pool } from 'pg';
import { withTransaction } from '../../db/db';
import { AppError } from '../../errors';
import { hashPassword } from '../auth/passwords';
import { refreshLibraryFields } from '../library/service';
import * as q from './queries';
import type { SeedSizes } from './queries';

/** NFR-06: 50 accounts, 5,000 items in the course and 5 million review-log rows. */
export const CAPACITY: SeedSizes = {
  users: 50,
  items: 5_000,
  learnedLessons: 200,
  reviewLogRows: 5_000_000,
};

/**
 * `manabi perf seed` (#84): fills an empty database with the capacity dataset for the load
 * script, in one transaction. Refuses a database that has any account, so it never mixes
 * synthetic progress into a real one. Every learner signs in with `password`.
 */
export async function seedCapacity(
  pool: Pool,
  password: string,
  sizes: SeedSizes = CAPACITY,
): Promise<string> {
  const lessons = Math.ceil(sizes.items / q.ITEMS_PER_LESSON);
  if (sizes.learnedLessons >= lessons) {
    throw new AppError('validation_failed', 'Learners need a lesson left to take');
  }
  const passwordHash = await hashPassword(password);
  await withTransaction(pool, async (db) => {
    if (await q.hasUsers(db)) {
      throw new AppError('conflict', 'The capacity seed needs an empty database (it has accounts)');
    }
    const courseId = await q.insertCourse(db, lessons);
    await q.insertItems(db, courseId, sizes.items);
    await refreshLibraryFields(db, courseId);
    await q.insertLearners(db, courseId, sizes.users, passwordHash);
    await q.insertProgress(db, sizes.learnedLessons);
    await q.insertReviewLog(db, sizes.reviewLogRows);
  });
  await q.analyze(pool);
  return (
    `Seeded ${sizes.users} learners (learner01...), ${sizes.items} items in ${lessons} lessons, ` +
    `${sizes.reviewLogRows} review-log rows`
  );
}
