import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { onlyVersionChanged, plan, Repo } from './affected';

// #544: the plan is made for this repository, so a moved file that the rules name fails here.
const root = join(__dirname, '..');
const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
  .split('\0')
  .filter((f) => f && existsSync(join(root, f)));
const repo = new Repo(files, (f) => readFileSync(join(root, f), 'utf8'));
const planFor = (...changed: string[]) => plan(repo, changed);
const count = (workspace: string) => repo.tests.filter((t) => t.startsWith(`${workspace}/`)).length;

test('the files the rules name exist', () => {
  for (const f of [
    'apps/api/src/plugins.ts',
    'apps/web/src/state/plugins.tsx',
    'apps/api/src/server.ts',
    'apps/api/src/cli.ts',
    'apps/api/src/generateClient.ts',
    'apps/web/src/main.tsx',
  ]) {
    expect(repo.code.has(f)).toBe(true);
  }
});

test('documentation runs no tests', () => {
  expect(planFor('docs/README.md', 'README.md', 'content/ja-en/plan/n1.md')).toEqual({
    everything: false,
    typecheck: [],
    tests: {},
    e2e: [],
    contentLint: false,
    apiClient: false,
    bundle: false,
  });
});

test('content runs the content lint and the tests that read the pack', () => {
  for (const file of ['ja-en/units/01-hiragana-1.yaml', 'es-en/units/01-hello.yaml']) {
    const found = planFor(`content/${file}`);
    expect(found).toMatchObject({ typecheck: [], e2e: [], contentLint: true, bundle: false });
    expect(Object.keys(found.tests)).toEqual(['apps/api']);
    expect(found.tests['apps/api']).toContain('apps/api/src/modules/content/repetition.test.ts');
    expect(found.tests['apps/api']).toContain('apps/api/src/modules/content/lint.test.ts');
    expect(found.tests['apps/api']!.length).toBeLessThan(10);
  }
});

test('a course runs every test that reads it through the test helper', () => {
  const found = planFor('content/ja-en/units/01-hiragana-1.yaml').tests['apps/api'];
  for (const test of ['authoring/sentences', 'imports/grammar'])
    expect(found).toContain(`apps/api/src/modules/${test}.test.ts`);
});

test('the Spanish plugin runs its own tests and the other tests that name Spanish', () => {
  const found = planFor('packages/lang-es/src/index.ts');
  expect(found.typecheck).toEqual([
    'apps/api',
    'apps/web',
    'packages/importers',
    'packages/lang-es',
  ]);
  expect(found.tests['packages/lang-es']).toBe('all');
  expect(found.tests['packages/lang-ja']).toBeUndefined();
  expect(found.tests['packages/importers']).toBe('all');
  expect(found.tests['apps/web']).toContain('apps/web/src/CourseSelector.test.tsx');
  expect(found.tests['apps/web']!.length).toBeLessThan(count('apps/web') / 4);
  expect(found.tests['apps/api']!.length).toBeLessThan(count('apps/api') / 4);
  expect(found.e2e).toEqual(['apps/web/e2e/secondLanguage.spec.ts']);
  expect(found.bundle).toBe(true);
});

test('the Japanese plugin, the language of the fixtures, leaves out only the Spanish tests', () => {
  const found = planFor('packages/lang-ja/src/answer.ts');
  expect(found.tests['packages/lang-ja']).toBe('all');
  expect(found.tests['packages/lang-es']).toBeUndefined();
  expect(found.tests['packages/importers']).toBe('all');
  expect(found.tests['apps/api']).toContain('apps/api/src/modules/lessons/kanji.test.ts');
  expect(found.e2e).toBe('all');
});

test('core runs everything that depends on it', () => {
  const found = planFor('packages/core/src/languagePlugin.ts');
  expect(found.typecheck).toEqual(repo.workspaces);
  expect(Object.keys(found.tests)).toEqual(repo.workspaces);
  expect(found).toMatchObject({ e2e: 'all', contentLint: true, apiClient: true, bundle: true });
});

test('a web page runs its own tests, not the API', () => {
  const found = planFor('apps/web/src/features/about/AboutPage.tsx');
  expect(found.typecheck).toEqual(['apps/web']);
  expect(Object.keys(found.tests)).toEqual(['apps/web']);
  expect(found.tests['apps/web']).toContain('apps/web/src/features/about/AboutPage.test.tsx');
  expect(found).toMatchObject({ e2e: 'all', contentLint: false, apiClient: false, bundle: true });
});

test('a changed test runs alone', () => {
  const test = 'apps/api/src/modules/imports/datasets.test.ts';
  expect(planFor(test)).toMatchObject({
    typecheck: ['apps/api'],
    tests: { 'apps/api': [test] },
    e2e: [],
    bundle: false,
  });
});

test('a migration or a deleted module runs its whole workspace', () => {
  for (const file of ['apps/api/migrations/0030_dictionary.sql', 'apps/api/src/gone.ts']) {
    expect(planFor(file)).toMatchObject({ tests: { 'apps/api': 'all' }, e2e: 'all' });
  }
});

test('the committed level lists run the tests that import them', () => {
  const found = planFor('packages/importers/data/elelex/A1-words.tsv');
  expect(found.tests).toMatchObject({ 'packages/importers': 'all' });
  expect(found.tests['apps/api']).toContain('apps/api/src/modules/imports/levelLists.test.ts');
  expect(found.tests['apps/api']).toContain('apps/api/src/modules/content/levelLists.test.ts');
});

test('shared configuration, or this script, runs everything', () => {
  for (const file of ['package-lock.json', '.github/workflows/ci.yml', 'scripts/affected.ts']) {
    expect(planFor(file)).toMatchObject({ everything: true, e2e: 'all' });
  }
});

test('a new app version affects nothing, a dependency version everything', () => {
  const lock = (own: string, dependency: string) =>
    JSON.stringify({
      name: 'manabi',
      version: own,
      packages: { '': { version: own }, 'node_modules/zod': { version: dependency } },
    });
  expect(onlyVersionChanged(lock('0.8.0', '4.0.0'), lock('0.9.0', '4.0.0'))).toBe(true);
  expect(onlyVersionChanged(lock('0.8.0', '4.0.0'), lock('0.9.0', '4.0.1'))).toBe(false);
});

test('files that tests read or run without importing them run those tests', () => {
  const lint = 'apps/api/src/modules/content/lint.test.ts';
  for (const [file, test] of [
    ['apps/web/e2e/fixtures/es-en/course.yaml', lint],
    ['apps/api/src/cli.ts', lint],
    ['apps/api/src/worker.ts', 'apps/api/src/worker.test.ts'],
  ] as const) {
    expect(planFor(file).tests['apps/api']).toContain(test);
  }
  expect(planFor('apps/api/src/test/globalSetup.ts').tests['apps/api']).toHaveLength(
    count('apps/api'),
  );
  expect(planFor('spikes/stroke-matching/data.json').tests['packages/importers']).toBe('all');
  expect(planFor('apps/api/src/test/fixtures/ja-en/grammar/te-kudasai.md').tests).toMatchObject({
    'apps/api': 'all',
  });
});

test('a build or test configuration runs its whole workspace', () => {
  for (const file of ['apps/web/vite.config.mts', 'apps/web/playwright.config.ts']) {
    expect(planFor(file)).toMatchObject({ tests: { 'apps/web': 'all' }, e2e: 'all', bundle: true });
  }
});
