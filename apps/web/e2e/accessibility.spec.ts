import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { themeSchema } from '@manabi/core';
import { answer, createLearner, openLesson, uniqueUsername } from './helpers';
import { expect, test } from './sameOrigin';

// NFR-30, NFR-31, IF-03 (#87): axe finds no serious or critical problem on the main screens, nor
// a contrast problem in any theme. What axe cannot see is in docs/qa/device-check.md.

/** Adds the serious and critical findings of the screen shown to `problems`. */
async function scan(page: Page, label: string, problems: string[]) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  for (const { id, impact, nodes } of violations) {
    if (impact !== 'serious' && impact !== 'critical') continue;
    problems.push(...nodes.map((node) => `${label}: ${id}: ${node.html.slice(0, 160)}`));
  }
}

async function visit(page: Page, path: string, problems: string[]) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await scan(page, path, problems);
}

// Transitions would be scanned halfway, with colors that are never shown for long.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

test('the learner’s screens have no serious accessibility problem', async ({ page }, testInfo) => {
  const problems: string[] = [];
  await createLearner(page, uniqueUsername('axe', testInfo));
  await page.getByRole('button', { name: 'Enroll in Japanese for English speakers' }).click();
  await expect(page.getByRole('button', { name: /Kana lesson, available/ })).toBeVisible();
  for (const path of [
    '/learn',
    '/learn/path',
    '/review',
    '/library',
    '/library/kanji',
    '/library/grammar',
    '/library/words',
    '/library/dictionary',
    '/library/topics',
    '/library/stories',
    '/library/lists',
    '/library/components',
    '/social',
    '/profile',
    '/about',
    '/change-password',
  ]) {
    await visit(page, path, problems);
  }
  await page.goto('/library/kanji');
  await page
    .getByRole('main')
    .locator('a[href^="/library/kanji/"], a[href^="/library/kana/"]')
    .first()
    .click();
  await page.waitForLoadState('networkidle');
  await scan(page, 'character page', problems);

  // The lesson player: intro, a teaching card, an exercise and its feedback.
  await page.goto('/learn');
  const lesson = await openLesson(page, /Kana lesson, available/);
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await scan(page, 'lesson intro', problems);
  await page.getByRole('button', { name: 'Start' }).click();
  await scan(page, 'teaching card', problems);
  for (let i = 0; i < lesson.teachingCards.length; i++) {
    await page.getByRole('button', { name: 'Next', exact: true }).click();
  }
  const types = new Set<string>();
  for (const exercise of lesson.exercises) {
    if (!types.has(exercise.type)) {
      types.add(exercise.type);
      await expect(page.getByRole('button', { name: 'Check' })).toBeVisible();
      await page.waitForLoadState('networkidle');
      await scan(page, exercise.type, problems);
    }
    await answer(page, exercise);
  }
  expect(problems).toEqual([]);
});

test('every theme has enough contrast (NFR-30)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'The colors are the same at every size.');
  const problems: string[] = [];
  await createLearner(page, uniqueUsername('contrast', testInfo));
  await page.getByRole('button', { name: 'Enroll in Japanese for English speakers' }).click();
  await expect(page.getByRole('button', { name: /Kana lesson, available/ })).toBeVisible();
  const origin = new URL(page.url()).origin;
  for (const theme of themeSchema.options) {
    for (const colorMode of ['light', 'dark']) {
      const saved = await page.request.patch('/api/v1/me', {
        data: { settings: { theme, colorMode } },
        headers: { origin },
      });
      expect(saved.ok()).toBe(true);
      const found: string[] = [];
      for (const path of ['/learn', '/learn/path', '/library/kanji', '/profile'])
        await visit(page, path, found);
      problems.push(...found.map((problem) => `${theme} ${colorMode} ${problem}`));
    }
  }
  expect(problems).toEqual([]);
});

test('the admin’s screens have no serious accessibility problem', async ({ page }) => {
  const problems: string[] = [];
  for (const path of ['/admin', '/authoring']) await visit(page, path, problems);
  expect(problems).toEqual([]);
});
