# Manabi

Manabi is a self-hosted, Duolingo-style language learning web app. Japanese comes first; other languages are added through content packs plus language plugins. It is built to run on a home server for family and friends: one admin invites learners, and everyone's progress stays on your own machine.

> Status: early development, not yet ready for learners. Accounts, invites, the admin console and dictionary imports work. Lessons, exercises and the course content are still being built. Expect breaking changes before 1.0.

## Run your own

There are two ways to install Manabi. Both run the same app; pick the one that fits your server.

|               | [Proxmox script](#proxmox-script)                                   | [Docker Compose](#docker-compose)                             |
| ------------- | ------------------------------------------------------------------- | ------------------------------------------------------------- |
| For           | Proxmox VE hosts                                                    | Any Linux machine with Docker and the Compose plugin          |
| What you get  | A new Debian 13 LXC with everything installed in it, without Docker | A stack of containers from the public image, nothing to build |
| Japanese data | Imported for you                                                    | Imported with a few commands                                  |
| Update        | `update` in the container                                           | Pull the new image and restart the stack                      |

Either way you also need a reverse proxy that serves the app over HTTPS, such as Nginx Proxy Manager: sign-in does not work over plain HTTP.

### Proxmox script

The script follows the format of [community-scripts.org](https://community-scripts.org), but is not published there: it runs from this repository. It works only on a Proxmox VE host; on any other machine, use Docker Compose.

1. In the Proxmox host's shell, run:

   ```sh
   bash -c "$(curl -fsSL https://raw.githubusercontent.com/JHStoops/Manabi/main/deploy/community-scripts/ct/manabi.sh)"
   ```

2. Confirm the warning that this is not an official community-scripts repository, choose the default or advanced settings (default: 4 vCPU, 4 GB RAM, 20 GB disk), and enter the public HTTPS address you will use, such as `https://manabi.example.com`.
3. In your reverse proxy, forward that address to the container's IP on port 3000.
4. Open the address and sign in. The admin username and password are in `~/manabi.creds` in the container.

**To update**, open the container's console and type:

```sh
update
```

If there is a newer [release](https://github.com/JHStoops/Manabi/releases), this backs up the database, installs and builds the new version, and restarts Manabi, which applies any database changes. Your settings, recordings and backups are kept. If you are already on the latest release, it changes nothing.

### Docker Compose

1. Get the files and create your settings:

   ```sh
   git clone https://github.com/JHStoops/Manabi.git
   cd Manabi/deploy
   cp .env.example .env
   ```

2. Edit `.env`: at least `PUBLIC_URL`, the database password (in both `POSTGRES_PASSWORD` and `DATABASE_URL`) and the three folders (`MEDIA_DIR`, `DUMPS_DIR`, `DATASETS_DIR`).
3. Start it and create the admin account:

   ```sh
   docker compose pull
   docker compose up -d --wait
   docker compose exec app node dist/cli.js create-admin <username>
   ```

4. In your reverse proxy, forward the `PUBLIC_URL` address to this machine on port 3000 (`APP_PORT`).
5. [Import the course and dictionary data](deploy/README.md#datasets).

**To update**, run this in `Manabi/deploy`. If `.env` pins `MANABI_VERSION` to a version, set the new one first.

```sh
git pull
docker compose pull
docker compose build db
docker compose up -d
```

[deploy/README.md](deploy/README.md) covers both in full: settings, more courses, backups and restore.

## Contributing

Contributions are welcome. To keep things easy for everyone:

- **Start with an issue.** Look through the [open issues](https://github.com/JHStoops/Manabi/issues) or open a new one to describe a bug or proposal before writing a lot of code, so we can agree on the approach first.
- **Work on a branch** named `issue-<number>-<short-slug>`, and open a pull request against `main` that says `Closes #<number>` and fills in the pull request template.
- **Follow the fixed design decisions** in [CLAUDE.md](CLAUDE.md). They apply to people as well as coding agents. For example: no ORM, only hand-written parameterized SQL; no state library beyond `useReducer`/`useContext`; and language-specific logic goes only through the `LanguagePlugin` interface.
- **Add tests with your change**, and make sure `npm run lint`, `npm run format:check`, `npm run typecheck` and `npm test` pass (see [Running checks locally](#running-checks-locally)). CI runs the same checks on every pull request.
- **New languages** are a content pack in `content/` plus a plugin in `packages/lang-*`. Open an issue first, since this is the largest kind of change.
- **Security problems:** please don't open a public issue. Report them privately through the repository's Security tab ("Report a vulnerability").

The sections below cover the stack and the local development setup.

### Stack

- TypeScript (strict) everywhere, Node current LTS (see `.nvmrc`), npm workspaces
- Web: React, Vite, React Router, Emotion (ThemeProvider), `useReducer`/`useContext` for state
- API: Fastify, Zod schemas shared from `packages/core`, REST under `/api/v1`, OpenAPI at `/api/v1/openapi.json`
- Database: PostgreSQL, hand-written parameterized SQL via `pg` (no ORM), plain SQL migrations with node-pg-migrate
- Background jobs: pg-boss
- Tests: Jest + ts-jest, @testing-library/react, Playwright (end-to-end: `E2E_DATABASE_URL=<scratch database URL> npm run e2e --workspace @manabi/web`; it wipes that database; runs in CI)
- Deployment: Docker Compose, or a script that installs Manabi directly in a Proxmox LXC; both behind a reverse proxy such as Nginx Proxy Manager

### Layout

```
apps/web/           React + Vite frontend
apps/api/           Fastify API, worker, SQL migrations
packages/core/      Shared types, Zod schemas, LanguagePlugin interface
packages/lang-ja/   Japanese language plugin
packages/lang-es/   Spanish language plugin
packages/lang-ru/   Russian language plugin
packages/api-client/ Typed fetch client generated from the OpenAPI document
packages/importers/ Content importers (KANJIDIC2, JMdict, Wiktionary, ...)
content/ja-en/      Japanese-from-English content pack
content/es-en/      Spanish-from-English content pack
deploy/             Dockerfile, Compose, Proxmox script, backup script
docs/               Planning documents index
```

Workspace packages are consumed as TypeScript source (their `main` points at `src/index.ts`); only `apps/*` produce build output.

### Getting started

```sh
nvm use            # Node version from .nvmrc
npm install
npm run typecheck
npm run lint
npm test
npm run dev:api    # Fastify on :3000 (needs no database yet)
npm run dev:web    # Vite on :5173, proxies /api to :3000
```

### Running checks locally

CI (`.github/workflows/ci.yml`) runs these on every pull request and on every push to `main`. Run them from the repo root before opening a pull request:

| Script                    | What it does                                                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run lint`            | ESLint over the whole repo (`eslint.config.mjs`)                                                                                           |
| `npm run format:check`    | Prettier check; fails on unformatted files. Fix them with `npm run format`                                                                 |
| `npm run typecheck`       | `tsc --noEmit` in strict mode in every workspace                                                                                           |
| `npm test`                | Jest (ts-jest) in every workspace                                                                                                          |
| `npm run test:coverage`   | Jest with coverage; fails if `packages/core` or a `packages/lang-*` plugin drop below 85% line coverage (NFR-51)                           |
| `npm run generate:client` | Rewrites `packages/api-client/openapi.json` and its generated types from the API routes. CI fails when the committed output is out of date |

On a pull request CI runs only the checks and tests that the changed files affect; every push to `main` runs all of them. A pull request that only changes the app's version and documentation runs no tests, since the merge runs them all before the release. `scripts/affected.ts` decides, from which file imports which. See what your branch affects with `npm run affected -- plan origin/main`, and run it with `npm run affected -- all origin/main`.

Run one workspace with `npm test --workspace @manabi/core` (or `npm run test:coverage --workspace @manabi/lang-ja`).

After changing an API route or a shared schema it uses, run `npm run generate:client` and commit the result: the web app (and later a mobile app) calls the API through `createApiClient` from `@manabi/api-client`, typed from that output.

In CI the job also starts a PostgreSQL 17 service container and exports `DATABASE_URL` for API integration tests, and prints an `npm audit` report that does not fail the build. To run database-backed tests locally, point `DATABASE_URL` at a scratch PostgreSQL server: the test harness creates and drops its own databases there (see `apps/api/migrations/README.md`); without it those tests are skipped. The audio tests also need `ffmpeg` and `ffprobe` on the PATH (CI installs them); they never call the TTS engine.

Apply database migrations with `npm run migrate` (needs `DATABASE_URL`). Migrations are forward-only; the API also applies them on start.

`npm run manabi -- pack lint content/ja-en` lints a content pack (FR-228) and prints each problem as `file:line: message`. CI runs only its file checks. With `DATABASE_URL` pointing at a database where the pack and datasets are imported, it also checks stroke data, links to imported items and imported word readings. `npm install` sets `core.hooksPath` to `.githooks`, whose pre-push hook runs this lint when the pushed commits change `content/`, and the format check, type check and tests that the pushed commits affect. Set `DATABASE_URL` for the database tests; without it they are skipped. `git push --no-verify` skips the hook.

`docs/` and `spikes/` are not linted, format-checked, type-checked or tested.

### Releasing a version

Merging a new version number to `main` is the release; there is no tag to push. In a pull request, set the version:

```sh
npm version 0.9.0 --no-git-tag-version
```

In [CHANGELOG.md](CHANGELOG.md), rename "Unreleased" to the version and its date, add an empty "Unreleased" above it, and update the links at the bottom. Commit it with the changed `package.json` and `package-lock.json`.

After the merge, once all checks pass on `main`, CI publishes the Docker image (`0.9.0` and `latest`), then the `v0.9.0` tag and GitHub release that the Proxmox script installs. A version such as `0.9.0-rc.1` is a pre-release: `latest` and the Proxmox script skip it. Merges that leave the version alone release nothing.

## Docs

[CHANGELOG.md](CHANGELOG.md) lists what changed in each version. Planning documents (PRD, Product Spec, SDD, SRS) are indexed in [docs/README.md](docs/README.md). Deployment is described in [deploy/README.md](deploy/README.md). Coding agents: read [CLAUDE.md](CLAUDE.md).

## License

Manabi's code is released under the [MIT License](LICENSE). The third-party datasets it imports or bundles (JMdict, KANJIDIC2, KanjiVG, Tatoeba, English Wiktionary and the level lists) keep their own licenses. The Spanish and Russian dictionaries in `packages/importers/data/wiktionary-es/` and `wiktionary-ru/` are adapted from English Wiktionary and are [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Two of them forbid commercial use: the Spanish word lists in `packages/importers/data/elelex/` and the Russian ones in `packages/importers/data/kelly-ru/` are [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). To use Manabi commercially, replace them.
