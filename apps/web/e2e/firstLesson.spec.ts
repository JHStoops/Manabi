import type { Page } from '@playwright/test';
import { expect, test } from './sameOrigin';
import type { LessonSession } from '@manabi/core';
import {
  answer,
  uniqueUsername,
  useOwnClientIp,
  dismissAchievements,
  FIRST_LESSON_ACHIEVEMENTS,
} from './helpers';

// NFR-32, FR-001, FR-051: an admin invites, the invitee accepts, enrolls and finishes the first
// kana lesson of the fixture pack, then sees XP on the results and the streak on the Learn tab.
// Runs in the desktop and mobile projects (playwright.config.ts).

// Test-only value; the learner is created from the invite (one per project, sharing the database).
const PASSWORD = 'e2e-learner-pw-7c1d4f';
const FLOW_BUDGET_MS = 60_000;

/** IF-12 (#451): Next is right under the card on a wide screen, at the bottom on a phone. */
async function expectActionPlace(page: Page, wide: boolean) {
  const content = (await page.getByRole('main').boundingBox())!;
  const next = (await page.getByRole('button', { name: 'Next' }).boundingBox())!;
  const { width, height } = page.viewportSize()!;
  if (wide) {
    expect(next.y - (content.y + content.height)).toBeLessThan(80);
    expect(content.width).toBeLessThanOrEqual(640);
    expect(content.height).toBeLessThan(height * 0.75);
    // Centered, to a pixel.
    expect(Math.abs(content.x + content.width / 2 - width / 2)).toBeLessThanOrEqual(1);
  } else {
    expect(height - (next.y + next.height)).toBeLessThan(40);
  }
}

test('invite to first lesson', async ({ page }, testInfo) => {
  // FR-001: the admin creates an invite and copies its link.
  await useOwnClientIp(page);
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Admin' }).click();
  await page.getByRole('button', { name: 'Create invite' }).click();
  const link = await page.getByLabel('Invite link').inputValue();

  // The invitee has no session of their own.
  await page.context().clearCookies();
  const started = Date.now();
  await page.goto(link.slice(new URL(link).origin.length));
  await page.getByLabel('Username').fill(uniqueUsername('firstlesson', testInfo));
  await page.getByLabel('Display name').fill('E2E Learner');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();

  await page.getByRole('button', { name: 'Enroll in Japanese for English speakers' }).click();
  const sessionResponse = page.waitForResponse(
    (r) => /\/lessons\/\d+\/sessions$/.test(r.url()) && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: /Kana lesson, available/ }).click();
  const session = (await (await sessionResponse).json()) as LessonSession;

  await page.getByRole('button', { name: 'Start' }).click();
  for (const [i] of session.teachingCards.entries()) {
    await expect(
      page.getByRole('heading', { name: new RegExp(`^New item ${i + 1} of`) }),
    ).toBeVisible();
    if (i === 0) await expectActionPlace(page, testInfo.project.name === 'desktop');
    await page.getByRole('button', { name: 'Next' }).click();
  }
  // Every answer is right, so the exercises come in session order.
  for (const exercise of session.exercises) await answer(page, exercise);

  // FR-051, FR-160: the results show the XP earned.
  await expect(page.getByText(/^\+\d+ XP$/)).toBeVisible();
  await expect(page.getByText('Accuracy 100%')).toBeVisible();
  expect(Date.now() - started).toBeLessThan(FLOW_BUDGET_MS);

  // FR-165: the fixture's only kana lesson, done perfectly, unlocks two achievements, each
  // celebrated once over the results.
  await dismissAchievements(page, FIRST_LESSON_ACHIEVEMENTS);

  // FR-051, FR-161: the first lesson of the day starts a one-day streak.
  await page.getByRole('link', { name: 'Done' }).click();
  await expect(page.getByLabel('1 day streak')).toBeVisible();
});
