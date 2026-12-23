import type { TestOutSession } from '@manabi/core';
import { answer, createLearner, uniqueUsername } from './helpers';
import { expect, test } from './sameOrigin';

// FR-260 (#456): a refresh in the middle of a test-out goes on with the next exercise.
test('a refreshed test-out keeps its answers', async ({ page }, testInfo) => {
  await createLearner(page, uniqueUsername('testout', testInfo));
  await page.getByRole('button', { name: 'Enroll in Japanese for English speakers' }).click();
  await page.getByRole('link', { name: 'See the whole path' }).click();

  const session = async (act: () => Promise<unknown>) => {
    const response = page.waitForResponse((r) => /\/units\/\d+\/test-out$/.test(r.url()) && r.ok());
    await act();
    return (await (await response).json()) as TestOutSession;
  };
  const started = await session(() =>
    page
      .getByRole('link', { name: /^Test out of/ })
      .first()
      .click(),
  );
  await page.getByRole('button', { name: 'Start' }).click();
  for (const [index, exercise] of started.exercises.slice(0, 3).entries()) {
    const saved = page.waitForResponse((r) => r.url().endsWith(`/answers/${index}`));
    await answer(page, exercise);
    expect((await saved).status()).toBe(204);
  }

  const resumed = await session(() => page.reload());
  expect(resumed.id).toBe(started.id);
  await expect(page.getByText('You have answered 3 of 20. Your answers are saved.')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  const completed = page.waitForResponse((r) =>
    /\/test-out-sessions\/\d+\/complete$/.test(r.url()),
  );
  for (const exercise of started.exercises.slice(3)) await answer(page, exercise);
  // The server's word, as achievement dialogs may cover the results.
  expect(await (await completed).json()).toMatchObject({ passed: true, accuracy: 100 });
});
