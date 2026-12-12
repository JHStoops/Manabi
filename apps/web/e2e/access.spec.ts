import { expect, test } from './sameOrigin';
import { LEARNER_PASSWORD as PASSWORD, uniqueUsername, useOwnClientIp } from './helpers';

// FR-001, FR-006, FR-004 (#431): an invite works once, a learner never gets the admin area, and
// signing out ends the session. No sign-in happens here (NFR-12): the learner stays signed in
// from the invite until they sign out.

test('invite works once; learner has no admin area; sign out ends the session', async ({
  page,
}, testInfo) => {
  // FR-001: the admin makes an invite and the learner uses it (createLearner clears the admin).
  await useOwnClientIp(page);
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Admin' }).click();
  await page.getByRole('button', { name: 'Create invite' }).click();
  const link = await page.getByLabel('Invite link').inputValue();
  const path = link.slice(new URL(link).origin.length);
  await page.context().clearCookies();
  await page.goto(path);
  await page.getByLabel('Username').fill(uniqueUsername('access', testInfo));
  await page.getByLabel('Display name').fill('E2E Learner');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link', { name: 'Learn' })).toBeVisible();

  // FR-006: no Admin tab, and the admin URL sends the learner back to Learn.
  await expect(nav.getByRole('link', { name: 'Admin' })).toHaveCount(0);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/learn$/);

  // FR-004: signing out this device ends the session.
  await nav.getByRole('link', { name: 'Profile' }).click();
  await page
    .getByRole('listitem')
    .filter({ hasText: 'this device' })
    .getByRole('button', { name: /^Sign out/ })
    .click();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto('/learn');
  await expect(page).toHaveURL(/\/sign-in/);

  // FR-001: the same invite is now used up.
  await page.goto(path);
  await page.getByLabel('Username').fill(uniqueUsername('access-again', testInfo));
  await page.getByLabel('Display name').fill('E2E Again');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('alert')).toContainText('This invite link is not valid');
});
