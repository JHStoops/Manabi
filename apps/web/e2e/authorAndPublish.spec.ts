import { expect, test } from './sameOrigin';
import type { Page } from '@playwright/test';
import type { LessonSession } from '@manabi/core';
import {
  createLearner,
  dismissAchievements,
  FIRST_LESSON_ACHIEVEMENTS,
  openLesson,
  playLesson,
  showSection,
  uniqueUsername,
  withDb,
} from './helpers';

// FR-220, FR-223, FR-224, FR-225 (#86): the admin builds a lesson in a new section, previews it
// in the real player without recording anything, and publishes it; a learner sees it on the path
// only once published, and publishing leaves their progress as it was.
// The lesson sits in a section of its own, at the end of the path, so the other specs' learners
// (who share the database) never reach it and their section achievements stay as they are.

/** Every progress table the server writes for a learner (constant names, not input). */
const PROGRESS_TABLES = [
  'item_progress',
  'lesson_progress',
  'lesson_sessions',
  'unit_completions',
  'xp_events',
  'review_log',
  'user_stats',
  'user_achievements',
];

/** A user's rows in every progress table, as one comparable value. */
function progressOf(username: string) {
  const tables = PROGRESS_TABLES.map(
    (t) => `(SELECT json_agg(r ORDER BY r::text) FROM ${t} r WHERE r.user_id = u.id) AS ${t}`,
  );
  return withDb(async (db) => {
    const { rows } = await db.query(
      `SELECT ${tables.join(', ')} FROM users u WHERE u.username = $1`,
      [username],
    );
    return rows[0] as Record<string, unknown>;
  });
}

/** Fills and submits a page's add form. */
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

  // FR-220: a new section, unit and lesson; units and lessons start as drafts.
  // Each level is a page of its own (#520).
  await page.goto('/authoring');
  await page.getByRole('link', { name: 'Japanese for English speakers' }).click();
  await add(page, 'Add section', { Key: key, Title: section, Level: 'kana' });
  await page.getByRole('link', { name: section }).click();
  await add(page, 'Add unit', { Key: key, Title: unit });
  // FR-225: the unit is published first, so the lesson's own draft state is what hides it.
  const unitRow = page.getByRole('listitem', { name: unit, exact: true });
  await unitRow.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(unitRow.getByRole('button', { name: 'Unpublish' })).toBeVisible();
  await unitRow.getByRole('link', { name: unit }).click();
  await add(page, 'Add lesson', { Key: key, Title: lesson, Type: 'kana' });
  const lessonRow = page.getByRole('listitem', { name: lesson, exact: true });
  await expect(lessonRow).toContainText('Draft');
  const unitPage = page.url();

  // FR-223: two of the fixture's kana as its new items.
  await lessonRow.getByRole('link', { name: lesson }).click();
  await page.waitForURL(/\/authoring\/lessons\/\d+$/);
  // The breadcrumbs lead back up, and the back button returns to the lesson.
  const breadcrumbs = page.getByRole('navigation', { name: 'Breadcrumbs' });
  await breadcrumbs.getByRole('link', { name: section }).click();
  await expect(page.getByRole('heading', { level: 1, name: section })).toBeVisible();
  await page.goBack();
  const lessonId = Number(/\/authoring\/lessons\/(\d+)$/.exec(page.url())![1]);
  const newItems = page.getByRole('region', { name: 'New items' });
  await newItems.getByLabel('Find items by key').fill('ja:kana:');
  await newItems.getByRole('button', { name: 'Search' }).click();
  for (const item of ['ja:kana:あ', 'ja:kana:い']) {
    await newItems.getByRole('button', { name: `Add ${item}` }).click();
    await expect(newItems.getByRole('button', { name: `Remove ${item}` })).toBeVisible();
  }

  // FR-224: the preview plays the lesson in the real player and records nothing.
  const adminBefore = await progressOf('e2eadmin');
  const previewResponse = page.waitForResponse(
    (r) => r.url().endsWith(`/authoring/lessons/${lessonId}/preview`) && r.ok(),
  );
  await page.getByRole('link', { name: 'Preview' }).click();
  const preview = (await (await previewResponse).json()) as LessonSession;
  await playLesson(page, preview);
  await expect(page.getByText('Accuracy 100%')).toBeVisible();
  await expect(page.getByText('Preview: nothing is recorded.')).toBeVisible();
  expect(await progressOf('e2eadmin')).toEqual(adminBefore);

  // A learner with progress of their own does not see the draft lesson in the published unit.
  const username = uniqueUsername('author-learner', testInfo);
  await createLearner(page, username);
  await page.getByRole('button', { name: 'Enroll in Japanese for English speakers' }).click();
  await playLesson(page, await openLesson(page, /Kana lesson, available/));
  await dismissAchievements(page, FIRST_LESSON_ACHIEVEMENTS);
  await page.getByRole('link', { name: 'Done' }).click();
  // FR-258: the finished Kana section is closed until the learner opens it.
  await showSection(page, 'Kana');
  await expect(page.getByRole('button', { name: /Kana lesson, completed/ })).toBeVisible();
  const lessonNode = page.getByRole('button', { name: new RegExp(`^${lesson}, `) });
  await expect(lessonNode).toHaveCount(0);
  // The player records an achievement as seen without waiting, so let those writes land first.
  await expect
    .poll(async () =>
      ((await progressOf(username)).user_achievements as { seen_at: string | null }[]).every(
        (a) => a.seen_at !== null,
      ),
    )
    .toBe(true);
  const progressBefore = await progressOf(username);
  const learnerCookies = await page.context().cookies();

  // FR-225: the admin publishes the lesson.
  await page.context().clearCookies();
  await page.context().addCookies(adminCookies);
  await page.goto(unitPage);
  await lessonRow.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(lessonRow.getByRole('button', { name: 'Unpublish' })).toBeVisible();

  // The learner now sees it at the end of the path (locked behind the N5 section), and their
  // progress is exactly as it was.
  await page.context().clearCookies();
  await page.context().addCookies(learnerCookies);
  await showSection(page, section);
  await expect(page.getByRole('button', { name: `${lesson}, Kana lesson, locked` })).toBeVisible();
  expect(await progressOf(username)).toEqual(progressBefore);
});
