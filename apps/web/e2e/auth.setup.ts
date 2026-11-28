import { expect, test } from '@playwright/test';
import { ADMIN_STATE } from '../playwright.config';

// NFR-12: the API allows 10 sign-in attempts per 15 minutes, so the admin signs in once through
// the UI here (which also covers the sign-in flow) and every other spec starts from this state.
test('admin signs in', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByLabel('Username or email').fill('e2eadmin');
  await page.getByLabel('Password').fill(process.env.E2E_ADMIN_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(
    page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Admin' }),
  ).toBeVisible();
  await page.context().storageState({ path: ADMIN_STATE });
});
