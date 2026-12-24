import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// Test-only admin password, generated per run. Workers inherit it from this (main) process.
process.env.E2E_ADMIN_PASSWORD ??= randomBytes(12).toString('hex');

const port = 4173;

/** The admin's signed-in state, written by e2e/auth.setup.ts; gitignored. */
export const ADMIN_STATE = join(__dirname, 'e2e/.auth/admin.json');

// Runs against the production build served by the real API (as in Compose), on a scratch
// database that is wiped and seeded with the kana fixture pack at every start.
// E2E_DATABASE_URL must name a throwaway database, e.g. postgres://manabi:manabi@localhost:5432/manabi_e2e.
export default defineConfig({
  testDir: './e2e',
  // NFR-32 allows 5 minutes; the scripted flow itself is asserted well under that.
  timeout: 90_000,
  // Deterministic by design: no retries to paper over flakiness (#64).
  retries: 0,
  // Every test makes its own learner, so they run in any order and side by side. They mostly wait
  // for pages, so there is one for each core, not Playwright's one for every two.
  fullyParallel: true,
  workers: '100%',
  use: { baseURL: `http://localhost:${port}`, screenshot: 'only-on-failure' },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], storageState: ADMIN_STATE },
      dependencies: ['setup'],
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], storageState: ADMIN_STATE },
      dependencies: ['setup'],
    },
  ],
  webServer: {
    command: [
      // The build and the database need nothing of each other: `wait` is for the build.
      '{ npm run build & }; build=$!; node apps/web/e2e/resetDb.mjs',
      'npm run migrate --workspace @manabi/api',
      `echo "$E2E_ADMIN_PASSWORD" | npm run manabi --workspace @manabi/api -- create-admin e2eadmin`,
      `npm run manabi --workspace @manabi/api -- pack import apps/web/e2e/fixtures/ja-en`,
      // FR-242 (#82): a small second language, a content pack for the registered es plugin.
      `npm run manabi --workspace @manabi/api -- pack import apps/web/e2e/fixtures/es-en`,
      // FR-077: stroke data for the fixture kanji (#64); also adds the course's kana items.
      `npm run manabi --workspace @manabi/api -- import kanjivg ja-en apps/web/e2e/fixtures/kanjivg.xml`,
      'wait $build',
      `npm start --workspace @manabi/api`,
    ].join(' && '),
    // The API and CLI take their settings from the environment; the root is where npm runs them.
    cwd: '../..',
    env: {
      DATABASE_URL: process.env.E2E_DATABASE_URL ?? '',
      PORT: String(port),
      PUBLIC_URL: `http://localhost:${port}`,
      WEB_DIST_DIR: join(__dirname, 'dist'),
      LOG_LEVEL: 'warn',
      // The leaderboard test would wait for the cache; an API test covers it.
      LEADERBOARD_CACHE_SECONDS: '0',
    },
    url: `http://localhost:${port}/api/v1/healthz`,
    // Never reuse: a running server was seeded with a different admin password.
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
