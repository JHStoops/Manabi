import { expect, test } from './sameOrigin';
import {
  createLearner,
  dismissAchievements,
  FIRST_LESSON_ACHIEVEMENTS,
  answer,
  openLesson,
  startedBy,
  uniqueUsername,
} from './helpers';

// FR-242, FR-241 (#82): the small Spanish course (packages/lang-es and fixtures/es-en) runs a
// lesson end to end with no app code of its own, and hides the Japanese-only features.

test('second language lesson', async ({ page }, testInfo) => {
  await createLearner(page, uniqueUsername('secondlang', testInfo));
  await page.getByRole('button', { name: 'Enroll in Spanish for English speakers' }).click();

  let session = await openLesson(page, /Vocabulary lesson, available/);
  await page.getByRole('button', { name: 'Start' }).click();
  // The web registry's Spanish plugin draws each teaching card (FR-242), tagged with its code.
  for (const card of session.teachingCards) {
    await expect(
      page
        .locator('[lang="es"]')
        .getByText((card.item.data as { written: string }).written)
        .first(),
    ).toBeVisible();
    // The plugin names the line that is a reading in Japanese.
    await expect(page.getByText('Reading', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }
  for (const exercise of session.exercises) await answer(page, exercise);
  // FR-257: the lesson's other rounds, without cards; only the last one completes it.
  for (const round of [2, 3]) {
    await expect(page.getByRole('heading', { name: `Round ${round - 1} of 3 done` })).toBeVisible();
    session = await startedBy(page, () => page.getByRole('button', { name: 'Next round' }).click());
    expect(session).toMatchObject({ round, rounds: 3, teachingCards: [] });
    await page.getByRole('button', { name: 'Start' }).click();
    for (const exercise of session.exercises) await answer(page, exercise);
  }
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

  // FR-261 (#447): from 768 px the side rail switches the course; below, the Learn tab does.
  await nav.getByRole('link', { name: 'Learn' }).click();
  await page.getByRole('button', { name: 'Enroll in Japanese for English speakers' }).click();
  // The active course, as the switch shows it.
  const expectActive = (language: string) =>
    testInfo.project.name === 'desktop'
      ? expect(nav.getByRole('button', { name: language })).toBeVisible()
      : expect(page.getByLabel('Course').locator('option:checked')).toHaveText(
          `${language} for English speakers`,
        );
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expectActive('Japanese');
  if (testInfo.project.name === 'desktop') {
    await nav.getByRole('button', { name: 'Japanese' }).click();
    await nav.getByRole('button', { name: 'Spanish' }).click();
  } else {
    await page.getByLabel('Course').selectOption({ label: 'Spanish for English speakers' });
  }
  await expectActive('Spanish');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
});
