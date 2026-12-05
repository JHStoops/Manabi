import { expect, test } from '@playwright/test';
import {
  createLearner,
  dismissAchievements,
  FIRST_LESSON_ACHIEVEMENTS,
  openLesson,
  playLesson,
  uniqueUsername,
} from './helpers';

// FR-242, FR-241 (#82): the stub Spanish course (packages/lang-es and fixtures/es-en) runs a
// lesson end to end with no app code of its own, and hides the Japanese-only features.

test('stub second language lesson', async ({ page }, testInfo) => {
  await createLearner(page, uniqueUsername('secondlang', testInfo));
  await page.getByRole('button', { name: 'Enroll in Spanish for English speakers' }).click();

  const session = await openLesson(page, /Vocabulary lesson, available/);
  await playLesson(page, session);
  await expect(page.getByText('Accuracy 100%')).toBeVisible();
  await dismissAchievements(page, FIRST_LESSON_ACHIEVEMENTS);
  await page.getByRole('link', { name: 'Done' }).click();

  // FR-241: no kanji library and no furigana settings for a plugin without them.
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Library' }).click();
  await expect(page.getByRole('link', { name: /^Words/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Kanji/ })).toHaveCount(0);

  await nav.getByRole('link', { name: 'Profile' }).click();
  await expect(page.getByText('Light or dark')).toBeVisible();
  await expect(page.getByText('Furigana')).toHaveCount(0);
  await expect(page.getByText('Drawing exercises')).toHaveCount(0);
});
