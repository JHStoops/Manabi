import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import ts from 'typescript';

/**
 * #544: what a change affects, so that CI on a pull request and the pre-push hook run only that.
 * `main` always runs everything, so a wrong choice here is caught there.
 *
 *   node scripts/affected.ts plan [<base>]        prints the plan, and sets CI step outputs
 *   node scripts/affected.ts <check> [<base>]     runs one check: format, typecheck, test or e2e
 *   node scripts/affected.ts all <base>           format, typecheck and test, for the hook
 *
 * Without a base everything is affected. A test is affected when it changed, when it imports a
 * changed file (through any number of files and workspaces), or when it reads changed data.
 */

export interface Plan {
  /** Everything runs, with the coverage gates (NFR-51). */
  everything: boolean;
  /** Workspaces to type-check, e.g. "packages/core". */
  typecheck: string[];
  /** Tests by workspace: all of them, or the test files. */
  tests: Record<string, 'all' | string[]>;
  /** End-to-end specs: all, or the spec files. */
  e2e: 'all' | string[];
  /** FR-228: the content packs must be linted. */
  contentLint: boolean;
  /** IF-05: the generated API client may be out of date. */
  apiClient: boolean;
  /** NFR-04: the web bundle may have changed. */
  bundle: boolean;
}

/** Changes to these can affect any check. */
const SHARED =
  /^(package(-lock)?\.json|tsconfig[^/]*\.json|jest\.config\.base\.js|eslint\.config\.mjs|\.nvmrc|\.editorconfig|\.prettier[^/]*|\.github\/workflows\/.*|scripts\/.*|(apps|packages)\/[^/]+\/(package|tsconfig)\.json|(apps|packages)\/[^/]+\/jest\..*)$/;
/** Nothing in these is run or read by a check but the format check. */
const DOCS = /^(docs|deploy|\.githooks|\.claude)\/|^content\/[^/]+\/(plan\/.*|AUTHORING\.md)$/;
const CODE = /\.(ts|tsx|mts)$/;
const TEST = /\.test\.tsx?$/;
const WORKSPACE = /^((?:apps|packages)\/[^/]+)\//;
/**
 * The apps list every language here, so through these files each language would affect every test.
 * A language reached only through them affects the tests that name it (see `namesLanguage`).
 */
const REGISTRIES = ['apps/api/src/plugins.ts', 'apps/web/src/state/plugins.tsx'];
/** Files that tests run or read without importing them, and the tests that do. */
const READ_BY: readonly (readonly [RegExp, RegExp])[] = [
  [/^apps\/api\/src\/worker\.ts$/, /^apps\/api\/src\/worker\.test\.ts$/],
  [/^apps\/api\/src\/cli\.ts$/, /^apps\/api\/src\/modules\/content\/lint\.test\.ts$/],
  [/^apps\/api\/src\/test\/global(Setup|Teardown)\.ts$/, /^apps\/api\//],
  [/^apps\/web\/e2e\/fixtures\//, /^apps\/api\/src\/modules\/content\/lint\.test\.ts$/],
  [/^spikes\/stroke-matching\//, /^packages\/importers\/src\/strokeMatching\.test\.ts$/],
];
/** The language of the shared test fixtures: a test that names no language uses this one. */
const FIXTURE_LANGUAGE = 'ja';

const languageOf = (file: string) => /^packages\/lang-([^/]+)\//.exec(file)?.[1];
const namesLanguage = (text: string, code: string) =>
  code === FIXTURE_LANGUAGE ||
  new RegExp(`\\b${code}-en\\b|['"]${code}['"]|lang-${code}`).test(text);

/** The repository as the plan sees it: its code files, their text, and who imports whom. */
export class Repo {
  readonly code: ReadonlySet<string>;
  private readonly imports = new Map<string, string[]>();
  readonly read: (file: string) => string;
  constructor(files: readonly string[], read: (file: string) => string) {
    this.read = read;
    this.code = new Set(files.filter((f) => CODE.test(f) || /\/src\/.*\.json$/.test(f)));
  }

  get tests(): string[] {
    return [...this.code].filter((f) => TEST.test(f));
  }

  get workspaces(): string[] {
    return [...new Set([...this.code].flatMap((f) => WORKSPACE.exec(f)?.[1] ?? []))].sort();
  }

  /** The repository's files that `file` imports. */
  importsOf(file: string): string[] {
    let found = this.imports.get(file);
    if (!found) {
      found = file.endsWith('.json')
        ? []
        : specifiers(this.read(file)).flatMap((name) => this.resolve(file, name) ?? []);
      this.imports.set(file, found);
    }
    return found;
  }

  private resolve(from: string, name: string): string | undefined {
    const own = /^@manabi\/([^/]+)(?:\/(.+))?$/.exec(name);
    let path: string;
    if (own) {
      const dir = ['packages', 'apps'].map((d) => `${d}/${own[1]}`);
      const root = dir.find((d) => this.workspaces.includes(d));
      if (!root) return undefined;
      path = `${root}/${own[2] ?? 'src/index'}`;
    } else if (name.startsWith('.')) path = join(dirname(from), name);
    else return undefined;
    return ['', '.ts', '.tsx', '/index.ts', '/index.tsx']
      .map((ending) => path + ending)
      .find((f) => this.code.has(f));
  }

  /** `file` and everything it imports, not going into a language from the list of languages. */
  closure(file: string): Set<string> {
    const seen = new Set([file]);
    for (const at of seen) {
      for (const next of this.importsOf(at)) {
        if (!(REGISTRIES.includes(at) && languageOf(next))) seen.add(next);
      }
    }
    return seen;
  }
}

/** Every module a file names: imports, re-exports, import(), require() and jest.mock(). */
function specifiers(text: string): string[] {
  const names = ts.preProcessFile(text, true, true).importedFiles.map((f) => f.fileName);
  for (const [, name] of text.matchAll(
    /\b(?:requireActual|mock|import)(?:<[^(]*>)?\(\s*['"]([^'"]+)/g,
  )) {
    names.push(name!);
  }
  return [...new Set(names)];
}

const whole = (repo: Repo): Plan => ({
  everything: true,
  typecheck: repo.workspaces,
  tests: Object.fromEntries(repo.workspaces.map((w) => [w, 'all' as const])),
  e2e: 'all',
  contentLint: true,
  apiClient: true,
  bundle: true,
});

/** What to run for the changed files (deleted ones included). */
export function plan(repo: Repo, changed: readonly string[]): Plan {
  if (changed.some((f) => SHARED.test(f))) return whole(repo);
  const relevant = changed.filter((f) => !DOCS.test(f));
  const code = new Set(relevant.filter((f) => repo.code.has(f)));
  const languages = new Set(
    [...code].filter((f) => !TEST.test(f)).flatMap((f) => languageOf(f) ?? []),
  );
  const packs = new Set(relevant.flatMap((f) => /^content\/[^/]+/.exec(f) ?? []));
  const levelLists = relevant.some((f) => f.startsWith('packages/importers/data/'));
  const fixtures = relevant.some((f) => f.startsWith('packages/importers/fixtures/'));
  // Any other file of a workspace (a migration, a public file, a deleted module): its whole
  // workspace, and those that use it.
  const entire = new Set(
    relevant.flatMap((f) => {
      const workspace = WORKSPACE.exec(f)?.[1];
      const known =
        (code.has(f) && !/\.config\.\w+$/.test(f)) ||
        /(^|\/)README\.md$/.test(f) ||
        f.startsWith('packages/importers/data/') ||
        f.startsWith('packages/importers/fixtures/') ||
        f.startsWith('apps/web/e2e/');
      return workspace && !known ? [workspace] : [];
    }),
  );

  const uses = (file: string): boolean => {
    const reached = repo.closure(file);
    const text = repo.read(file);
    return (
      [...reached].some((f) => code.has(f) || entire.has(WORKSPACE.exec(f)?.[1] ?? '')) ||
      // The languages it reaches through a registry.
      (REGISTRIES.some((r) => reached.has(r)) &&
        [...languages].some((code) => namesLanguage(text, code)))
    );
  };
  const reads = (file: string): boolean => {
    const text = repo.read(file);
    return (
      READ_BY.some(([read, by]) => by.test(file) && relevant.some((f) => read.test(f))) ||
      [...packs].some((pack) => text.includes(pack)) ||
      (levelLists && /importers\/data|importLevelLists|importWiktionary/.test(text)) ||
      (fixtures && /importers\/fixtures/.test(text))
    );
  };

  const tests: Plan['tests'] = {};
  for (const workspace of repo.workspaces) {
    const own = repo.tests.filter((t) => t.startsWith(`${workspace}/`));
    const all =
      entire.has(workspace) || (workspace === 'packages/importers' && (levelLists || fixtures));
    const affected = all ? own : own.filter((t) => uses(t) || reads(t));
    if (affected.length === 0) continue;
    // A package's tests are quick, and its coverage gate (NFR-51) needs all of them.
    tests[workspace] = all || workspace.startsWith('packages/') ? 'all' : affected;
  }

  const typecheck = repo.workspaces.filter((workspace) =>
    [...repo.code]
      .filter((f) => f.startsWith(`${workspace}/`))
      .some(
        (f) =>
          code.has(f) ||
          entire.has(workspace) ||
          repo
            .importsOf(f)
            .some((i) => !i.startsWith(`${workspace}/`) && affectsTypes(repo, i, code, entire)),
      ),
  );

  /** Whether a program changed, its languages included. */
  const runs = (entry: string) =>
    uses(entry) || (languages.size > 0 && REGISTRIES.some((r) => repo.closure(entry).has(r)));
  const apps = ['apps/api/src/server.ts', 'apps/api/src/cli.ts', 'apps/web/src/main.tsx'];
  const specs = [...repo.code].filter((f) => /^apps\/web\/e2e\/.*\.spec\.ts$/.test(f));
  const otherE2e = relevant.some(
    (f) => f.startsWith('apps/web/e2e/') && !specs.includes(f) && !f.endsWith('.md'),
  );
  let e2e: Plan['e2e'];
  if (otherE2e || apps.some(uses) || languages.has(FIXTURE_LANGUAGE)) e2e = 'all';
  else {
    e2e = specs.filter(
      (s) => code.has(s) || [...languages].some((l) => namesLanguage(repo.read(s), l)),
    );
  }

  return {
    everything: false,
    typecheck,
    tests,
    e2e,
    contentLint: packs.size > 0 || runs('apps/api/src/cli.ts'),
    apiClient:
      relevant.some((f) => f.startsWith('packages/api-client/')) ||
      runs('apps/api/src/generateClient.ts'),
    bundle: runs('apps/web/src/main.tsx'),
  };
}

/**
 * Whether two versions of the root package.json or package-lock.json differ only in the app's own
 * version, which no check depends on. In the lock file that is the root's, not a dependency's.
 */
export function onlyVersionChanged(before: string, after: string): boolean {
  const unversioned = (text: string) => {
    const json = JSON.parse(text) as {
      version?: string;
      packages?: Record<string, { version?: string }>;
    };
    delete json.version;
    delete json.packages?.['']?.version;
    return JSON.stringify(json);
  };
  return unversioned(before) === unversioned(after);
}

/** Whether a changed file is imported by `file`, languages listed in a registry included. */
function affectsTypes(
  repo: Repo,
  file: string,
  code: ReadonlySet<string>,
  entire: ReadonlySet<string>,
): boolean {
  return [...repo.closure(file)].some(
    (f) => code.has(f) || entire.has(WORKSPACE.exec(f)?.[1] ?? ''),
  );
}

// ---- The command line ----

const git = (...args: string[]) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 })
    .split('\0')
    .filter(Boolean);

/** Runs a command, showing its output; throws when it fails. */
function run(command: string, args: string[], cwd = '.'): void {
  console.log(`> ${cwd === '.' ? '' : `(${cwd}) `}${command} ${args.join(' ')}`.slice(0, 300));
  const { status } = spawnSync(command, args, { cwd, stdio: 'inherit' });
  if (status !== 0) throw new Error(`${command} ${args[0] ?? ''} failed in ${cwd}`);
}

function main([check = 'plan', base]: string[]): void {
  // The changed files between the commit the branch left the base at and the checked-out files.
  const from =
    base && execFileSync('git', ['merge-base', base, 'HEAD'], { encoding: 'utf8' }).trim();
  const changed = from ? git('diff', '--name-only', '--no-renames', '-z', from) : null;
  const repo = new Repo(
    git('ls-files', '-z').filter((f) => existsSync(f)),
    (f) => readFileSync(f, 'utf8'),
  );
  // A release changes only the version in these two: the merge to `main` still runs everything.
  const bumped = (file: string) =>
    (file === 'package.json' || file === 'package-lock.json') &&
    onlyVersionChanged(
      execFileSync('git', ['show', `${from}:${file}`], { encoding: 'utf8', maxBuffer: 1 << 28 }),
      readFileSync(file, 'utf8'),
    );
  const todo = changed
    ? plan(
        repo,
        changed.filter((f) => !bumped(f)),
      )
    : whole(repo);

  const checks: Record<string, () => void> = {
    plan() {
      console.log(JSON.stringify(todo, null, 2));
      const outputs = {
        content: todo.contentLint,
        client: todo.apiClient,
        bundle: todo.bundle,
        api_tests: 'apps/api' in todo.tests,
        e2e: todo.e2e.length > 0,
      };
      const file = process.env.GITHUB_OUTPUT;
      if (file) {
        appendFileSync(
          file,
          Object.entries(outputs)
            .map(([k, v]) => `${k}=${v}\n`)
            .join(''),
        );
      }
    },
    format() {
      const files = changed?.filter((f) => existsSync(f));
      if (!files || todo.everything) return run('npm', ['run', 'format:check']);
      if (files.length > 0) {
        run('npx', ['prettier', '--check', '--ignore-unknown', ...files]);
      }
    },
    typecheck() {
      if (todo.everything) run('npx', ['tsc', '-p', 'scripts']);
      for (const workspace of todo.typecheck) run('npm', ['run', 'typecheck'], workspace);
    },
    test() {
      // Always: it checks that the files named above are where this script expects them.
      run('npx', ['jest', '--config', 'scripts/jest.config.js']);
      for (const [workspace, tests] of Object.entries(todo.tests)) {
        // Only packages have a coverage gate (NFR-51); measuring it slows the apps' tests.
        const script = workspace.startsWith('packages/') ? 'test:coverage' : 'test';
        if (tests === 'all') run('npm', ['run', script, '--if-present'], workspace);
        else {
          const paths = tests.map((t) => t.slice(workspace.length + 1));
          run('npx', ['jest', '--runTestsByPath', ...paths], workspace);
        }
      }
    },
    e2e() {
      if (todo.e2e.length === 0) return;
      const specs = todo.e2e === 'all' ? [] : todo.e2e.map((s) => s.slice('apps/web/'.length));
      run('npm', ['run', 'e2e', '--', '--trace', 'off', ...specs], 'apps/web');
    },
    all() {
      checks.format!();
      checks.typecheck!();
      checks.test!();
    },
  };
  const chosen = checks[check];
  if (!chosen) throw new Error(`Unknown check "${check}": use ${Object.keys(checks).join(', ')}`);
  chosen();
}

if (process.argv[1]?.endsWith('affected.ts')) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
