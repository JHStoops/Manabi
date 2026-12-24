import { expect, test } from './sameOrigin';
import {
  createLearner,
  dismissAchievements,
  FIRST_LESSON_ACHIEVEMENTS,
  openLesson,
  playLesson,
  uniqueUsername,
} from './helpers';

// FR-180, FR-184 (#86): a learner's XP this week puts them on the Social tab's leaderboard;
// opting out in the profile takes them off it. Other specs' learners share the board (and the
// display name), so the learner's own row is the one marked "(you)". The API's 30-second cache of the
// board is off here (playwright.config.ts).

test('leaderboard shows this week’s XP of opted-in learners', async ({ page }, testInfo) => {
  await createLearner(page, uniqueUsername('leaderboard', testInfo));
  await page.getByRole('button', { name: 'Enroll in Japanese for English speakers' }).click();
  await playLesson(page, await openLesson(page, /Kana lesson, available/));
  const xp = (await page.getByText(/^\+\d+ XP$/).textContent())!.slice(1, -3);
  await dismissAchievements(page, FIRST_LESSON_ACHIEVEMENTS);
  await page.getByRole('link', { name: 'Done' }).click();

  const nav = page.getByRole('navigation', { name: 'Main' });
  const board = page.getByRole('region', { name: 'This week' });
  const ownRow = board.getByRole('listitem').filter({ hasText: '(you)' });

  await nav.getByRole('link', { name: 'Social' }).click();
  await expect(ownRow).toHaveText(new RegExp(`^\\d+EE2E Learner\\(you\\)${xp} XP$`));

  // FR-184: an opted-out learner sees the board but is not on it.
  await nav.getByRole('link', { name: 'Profile' }).click();
  await page.getByRole('checkbox', { name: 'Appear on the leaderboard' }).uncheck();
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Settings saved.' })).toBeVisible();
  await nav.getByRole('link', { name: 'Social' }).click();
  await expect(board.getByText(/You are not on the board/)).toBeVisible();
  // The board has loaded once it lists someone or says it is empty.
  const loaded = board.getByRole('listitem').or(board.getByText('Nobody has earned XP'));
  await expect(loaded.first()).toBeVisible();
  await expect(ownRow).toHaveCount(0);
});
