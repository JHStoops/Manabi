import { expect, test } from '@playwright/test';
import {
  createLearner,
  dismissAchievements,
  FIRST_LESSON_ACHIEVEMENTS,
  answer,
  openLesson,
  uniqueUsername,
} from './helpers';

// FR-242, FR-241 (#82): the stub Spanish course (packages/lang-es and fixtures/es-en) runs a
// lesson end to end with no app code of its own, and hides the Japanese-only features.

test('stub second language lesson', async ({ page }, testInfo) => {
  await createLearner(page, uniqueUsername('secondlang', testInfo));
  await page.getByRole('button', { name: 'Enroll in Spanish for English speakers' }).click();

  const session = await openLesson(page, /Vocabulary lesson, available/);
  await page.getByRole('button', { name: 'Start' }).click();
  // The web registry's Spanish plugin draws each teaching card (FR-242), tagged with its code.
  for (const card of session.teachingCards) {
    await expect(
      page.locator('[lang="es"]').getByText(String(card.item.data.word), { exact: true }).first(),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }
  for (const exercise of session.exercises) await answer(page, exercise);
  await expect(page.getByText('Accuracy 100%')).toBeVisible();
  await dismissAchievements(page, FIRST_LESSON_ACHIEVEMENTS);
  await page.getByRole('link', { name: 'Done' }).click();

  // FR-241: no kanji library and no furigana settings for a plugin without them. The cards
  // above show the active plugin resolves to Spanish, so these are its flags, not a missing one.
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Library' }).click();
  await expect(page.getByRole('link', { name: /^Words/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Kanji/ })).toHaveCount(0);

  await nav.getByRole('link', { name: 'Profile' }).click();
  await expect(page.getByText('Light or dark')).toBeVisible();
  await expect(page.getByText('Furigana')).toHaveCount(0);
  await expect(page.getByText('Drawing exercises')).toHaveCount(0);
});
