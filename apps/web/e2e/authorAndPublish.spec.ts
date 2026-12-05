import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { LessonSession } from '@manabi/core';
import {
  createLearner,
  dismissAchievements,
  FIRST_LESSON_ACHIEVEMENTS,
  openLesson,
  playLesson,
  uniqueUsername,
  withDb,
} from './helpers';

// FR-220, FR-223, FR-224, FR-225 (#86): the admin builds a lesson in a new section, previews it
// in the real player without recording anything, and publishes it; a learner sees it on the path
// only once published, and publishing leaves their progress as it was.
// The lesson sits in a section of its own, at the end of the path, so the other specs' learners
// (who share the database) never reach it and their section achievements stay as they are.

/** Everything the learner's progress is made of, as one comparable value. */
function progressOf(username: string) {
  return withDb(async (db) => {
    const { rows } = await db.query(
      `SELECT (SELECT json_agg(p ORDER BY p.item_id, p.facet) FROM item_progress p
                WHERE p.user_id = u.id) AS items,
              (SELECT json_agg(l ORDER BY l.lesson_id) FROM lesson_progress l
                WHERE l.user_id = u.id) AS lessons,
              (SELECT json_agg(c ORDER BY c.unit_id) FROM unit_completions c
                WHERE c.user_id = u.id) AS units,
              (SELECT json_agg(x ORDER BY x.id) FROM xp_events x WHERE x.user_id = u.id) AS xp
         FROM users u WHERE u.username = $1`,
      [username],
    );
    return rows[0] as Record<string, unknown>;
  });
}

/** Fills and submits one of the course tree's add forms. */
async function add(page: Page, form: string, fields: Record<string, string>) {
  const scope = page.getByRole('form', { name: form });
  for (const [label, value] of Object.entries(fields)) {
    if (label === 'Type') await scope.getByRole('combobox', { name: label }).selectOption(value);
    else await scope.getByLabel(label, { exact: true }).fill(value);
  }
  await scope.getByRole('button', { name: form }).click();
}

test('author, preview and publish a lesson', async ({ page }, testInfo) => {
  const key = uniqueUsername('author', testInfo);
  const section = `Section ${key}`;
  const unit = `Unit ${key}`;
  const lesson = `Lesson ${key}`;
  const adminCookies = await page.context().cookies();

  // FR-220: a new section, unit and lesson, the last two as drafts.
  await page.goto('/authoring');
  await add(page, 'Add section', { Key: key, Title: section, Level: 'kana' });
  await add(page, `Add unit to ${section}`, { Key: key, Title: unit });
  await add(page, `Add lesson to ${unit}`, { Key: key, Title: lesson, Type: 'kana' });
  const lessonRow = page.getByRole('listitem', { name: lesson, exact: true });
  await expect(lessonRow).toContainText('Draft');

  // FR-223: two of the fixture's kana as its new items.
  await lessonRow.getByRole('link', { name: `Edit ${lesson}` }).click();
  const lessonId = Number(/\/authoring\/lessons\/(\d+)$/.exec(page.url())![1]);
  const newItems = page.getByRole('region', { name: 'New items' });
  await newItems.getByLabel('Find items by key').fill('ja:kana:');
  await newItems.getByRole('button', { name: 'Search' }).click();
  for (const item of ['ja:kana:あ', 'ja:kana:い']) {
    await newItems.getByRole('button', { name: `Add ${item}` }).click();
    await expect(newItems.getByRole('button', { name: `Remove ${item}` })).toBeVisible();
  }

  // FR-224: the preview plays the lesson in the real player and records nothing.
  const previewResponse = page.waitForResponse(
    (r) => r.url().endsWith(`/authoring/lessons/${lessonId}/preview`) && r.ok(),
  );
  await page.getByRole('link', { name: 'Preview' }).click();
  const preview = (await (await previewResponse).json()) as LessonSession;
  await playLesson(page, preview);
  await expect(page.getByText('Accuracy 100%')).toBeVisible();
  await expect(page.getByText('Preview: nothing is recorded.')).toBeVisible();
  const recorded = await withDb(async (db) => {
    const { rows } = await db.query<{ n: number }>(
      `SELECT (SELECT count(*) FROM lesson_progress WHERE lesson_id = $1)::int
            + (SELECT count(*) FROM item_progress p JOIN users u ON u.id = p.user_id
                WHERE u.username = 'e2eadmin')::int
            + (SELECT count(*) FROM xp_events x JOIN users u ON u.id = x.user_id
                WHERE u.username = 'e2eadmin')::int AS n`,
      [lessonId],
    );
    return rows[0]!.n;
  });
  expect(recorded).toBe(0);

  // A learner with progress of their own does not see the draft.
  const username = uniqueUsername('author-learner', testInfo);
  await createLearner(page, username);
  await page.getByRole('button', { name: 'Enroll in Japanese for English speakers' }).click();
  await playLesson(page, await openLesson(page, /Kana lesson, available/));
  await dismissAchievements(page, FIRST_LESSON_ACHIEVEMENTS);
  await page.getByRole('link', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: /Kana lesson, completed/ })).toBeVisible();
  const lessonNode = page.getByRole('button', { name: new RegExp(`^${lesson}, `) });
  await expect(lessonNode).toHaveCount(0);
  const progressBefore = await progressOf(username);
  const learnerCookies = await page.context().cookies();

  // FR-225: the admin publishes the lesson, then its unit.
  await page.context().clearCookies();
  await page.context().addCookies(adminCookies);
  await page.goto('/authoring');
  await lessonRow.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(lessonRow.getByRole('button', { name: 'Unpublish' })).toBeVisible();
  const unitRow = page.getByRole('listitem', { name: unit, exact: true });
  await unitRow.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(unitRow.getByRole('button', { name: 'Unpublish' })).toHaveCount(2);

  // The learner now sees it at the end of the path (locked behind the N5 section), and their
  // progress is exactly as it was.
  await page.context().clearCookies();
  await page.context().addCookies(learnerCookies);
  await page.goto('/learn');
  await expect(page.getByRole('button', { name: `${lesson}, Kana lesson, locked` })).toBeVisible();
  expect(await progressOf(username)).toEqual(progressBefore);
});
