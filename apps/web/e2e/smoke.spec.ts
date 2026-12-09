import { expect, test } from './sameOrigin';

// This spec mocks the session itself, so it does not start from the admin's.
test.use({ storageState: { cookies: [], origins: [] } });

// NFR-60 (checked for every spec by ./sameOrigin): the app shell stays on its own origin.
// IF-03: tabs are at least 44 px.
for (const viewport of [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
]) {
  test(`app shell at ${viewport.width} px stays on its own origin`, async ({ page }) => {
    // No API runs here: answer the session request with a signed-in learner. Every other request
    // fails as unreachable rather than 401, which would sign the mocked learner out (#363).
    await page.route('**/api/v1/**', (route) =>
      route.fulfill({
        status: 503,
        json: {
          error: { code: 'service_unavailable', message: 'Not served in this test', details: [] },
        },
      }),
    );
    await page.route('**/api/v1/me', (route) =>
      route.fulfill({ json: { role: 'learner', displayName: 'Test' } }),
    );
    await page.setViewportSize(viewport);
    await page.goto('/');

    const tabs = page.getByRole('navigation', { name: 'Main' }).getByRole('link');
    await expect(tabs).toHaveCount(5);
    for (const tab of await tabs.all()) {
      const box = await tab.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    // Keyboard reaches the skip link first, then every tab in the order they are drawn.
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
    for (const tab of await tabs.all()) {
      await page.keyboard.press('Tab');
      await expect(tab).toBeFocused();
    }
    await expect(page.getByRole('heading', { name: 'Learn' })).toBeVisible();
  });
}
