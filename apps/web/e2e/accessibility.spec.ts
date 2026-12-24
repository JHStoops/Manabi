import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { themeSchema } from '@manabi/core';
import { answer, createLearner, openLesson, uniqueUsername } from './helpers';
import { expect, test } from './sameOrigin';

// NFR-30, NFR-31, IF-03 (#87): axe finds no problem on the screens, nor a contrast problem in any
// theme; each screen names itself, takes the focus when it is come to and fits 320 px. What a
// script cannot see is in docs/qa/device-check.md.

/** Adds the findings of the screen shown to `problems`. */
async function scan(page: Page, label: string, problems: string[]) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  for (const { id, nodes } of violations) {
    problems.push(...nodes.map((node) => `${label}: ${id}: ${node.html.slice(0, 160)}`));
  }
}

async function visit(page: Page, path: string, problems: string[]) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await scan(page, path, problems);
  // WCAG 2.4.2: the tab says which screen it is.
  if (!(await page.title()).endsWith(' · Manabi')) problems.push(`${path}: no title of its own`);
}

const LEARNER_SCREENS = [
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
];

// Transitions would be scanned halfway, with colors that are never shown for long.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

test('the learner’s screens have no accessibility problem', async ({ page }, testInfo) => {
  const problems: string[] = [];
  await createLearner(page, uniqueUsername('axe', testInfo));
  await page.getByRole('button', { name: 'Enroll in Japanese for English speakers' }).click();
  await expect(page.getByRole('button', { name: /Kana lesson, available/ })).toBeVisible();
  for (const path of LEARNER_SCREENS) {
    await visit(page, path, problems);
  }
  await page.goto('/library/kanji');
  await page
    .getByRole('main')
    .locator('a[href^="/library/kanji/"], a[href^="/library/kana/"]')
    .first()
    .click();
  await expect(page.getByRole('article').getByRole('heading', { level: 1 })).toBeVisible();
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

test('following a link moves the focus to the new screen and says its name', async ({
  page,
}, testInfo) => {
  await createLearner(page, uniqueUsername('focus', testInfo));
  await page.getByRole('button', { name: 'Enroll in Japanese for English speakers' }).click();
  await page.getByRole('link', { name: 'Library', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveTitle('Library · Manabi');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(page.getByTestId('route-announcer')).toHaveText('Library');
});

// WCAG 1.4.10: 320 px is a 1280 px screen at 400% zoom.
test('every learner screen fits 320 px without scrolling sideways', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'The size is set here.');
  await createLearner(page, uniqueUsername('reflow', testInfo));
  await page.getByRole('button', { name: 'Enroll in Japanese for English speakers' }).click();
  await expect(page.getByRole('button', { name: /Kana lesson, available/ })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  const tooWide: string[] = [];
  for (const path of LEARNER_SCREENS) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const { scrollWidth, clientWidth } = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement;
      return { scrollWidth, clientWidth };
    });
    if (scrollWidth > clientWidth) tooWide.push(`${path}: ${scrollWidth} px`);
  }
  expect(tooWide).toEqual([]);
});

for (const colorMode of ['light', 'dark']) {
  test(`every theme has enough contrast in ${colorMode} mode (NFR-30)`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'The colors are the same at every size.');
    const problems: string[] = [];
    await createLearner(page, uniqueUsername(`contrast-${colorMode}`, testInfo));
    await page.getByRole('button', { name: 'Enroll in Japanese for English speakers' }).click();
    await expect(page.getByRole('button', { name: /Kana lesson, available/ })).toBeVisible();
    const origin = new URL(page.url()).origin;
    for (const theme of themeSchema.options) {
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
    expect(problems).toEqual([]);
  });
}

test('the admin’s screens have no accessibility problem', async ({ page }) => {
  const problems: string[] = [];
  for (const path of ['/admin', '/authoring']) await visit(page, path, problems);
  for (const tool of ['items', 'sentences', 'reports', 'pins']) {
    await visit(page, `/authoring/${tool}`, problems);
  }
  // #520: a course, its first section, that section's first unit and the unit's first lesson.
  const read = async (path: string) => (await page.request.get(`/api/v1${path}`)).json();
  const { courses } = await read('/courses');
  const course = `/authoring/courses/${courses[0].id}`;
  const section = `/authoring/sections/${(await read(course)).sections[0].id}`;
  const unit = `/authoring/units/${(await read(section)).units[0].id}`;
  const lesson = `/authoring/lessons/${(await read(unit)).lessons[0].id}`;
  for (const path of [course, section, unit, lesson]) await visit(page, path, problems);
  expect(problems).toEqual([]);
});
