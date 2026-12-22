import type { LessonSession } from '@manabi/core';
import { answer, createLearner, openLesson, startedBy, uniqueUsername } from './helpers';
import { expect, test } from './sameOrigin';

// FR-262 (#477): a refresh in the middle of a lesson goes on with the next exercise.
test('a refreshed lesson keeps its answers and skips its passed cards', async ({
  page,
}, testInfo) => {
  await createLearner(page, uniqueUsername('resume', testInfo));
  await page.getByRole('button', { name: 'Enroll in Japanese for English speakers' }).click();
  const started: LessonSession = await openLesson(page, /Kana lesson, available/);
  await page.getByRole('button', { name: 'Start' }).click();
  for (let i = 0; i < started.teachingCards.length; i++) {
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }
  for (const [index, exercise] of started.exercises.slice(0, 2).entries()) {
    const saved = page.waitForResponse((r) => r.url().endsWith(`/answers/${index}`));
    await answer(page, exercise);
    expect((await saved).status()).toBe(204);
  }

  const resumed = await startedBy(page, async () => void (await page.reload()));
  expect(resumed.id).toBe(started.id);
  const total = started.exercises.length;
  await expect(
    page.getByText(`You have answered 2 of ${total}. Your answers are saved.`),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  const completed = page.waitForResponse((r) => /\/lesson-sessions\/\d+\/complete$/.test(r.url()));
  for (const exercise of started.exercises.slice(2)) await answer(page, exercise);
  expect(await (await completed).json()).toMatchObject({ accuracy: 100 });
});
