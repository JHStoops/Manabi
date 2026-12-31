# Deployment

There are two ways to run Manabi, both behind a reverse proxy that serves it over HTTPS, such as Nginx Proxy Manager (NPM). Neither brings a proxy of its own.

- [The Proxmox script](#proxmox-script) creates a Debian 13 LXC and installs everything directly in it, without Docker. Proxmox VE only.
- [Docker Compose](#docker-compose) runs the public release image on any Linux host with Docker, including an LXC you set up yourself.

There is no automatic move from one to the other. The [languages](#languages-and-memory), [datasets](#datasets), [proxy](#nginx-proxy-manager), [backups](#backups) and [restore](#restore) sections are written for Docker Compose; the Proxmox section says what differs.

## Proxmox script

`community-scripts/` holds an install and update script in the format of [community-scripts.org](https://community-scripts.org), run from this repository. It installs PostgreSQL 17, the app, the worker, Kokoro and Silero (text-to-speech) and the Japanese course, in an LXC with 4 vCPU, 6 GB RAM and 20 GB disk unless you choose otherwise. In the Proxmox host's shell:

```sh
bash -c "$(curl -fsSL https://raw.githubusercontent.com/JHStoops/Manabi/main/deploy/community-scripts/ct/manabi.sh)"
```

It warns that the source is not an official community-scripts repository, and asks for the public HTTPS URL. Then set up [Nginx Proxy Manager](#nginx-proxy-manager) with the container's IP and port 3000. The admin login is in `~/manabi.creds` in the container.

- **Update:** type `update` in the container. It installs the latest GitHub release (CI publishes one for every [new version](../README.md#releasing-a-version)): it dumps the database, replaces and rebuilds the app, and starts it, which applies migrations. Kokoro changes only when the version pinned in `docker-compose.yml` does, Silero only when `silero/Dockerfile` pins a new one. An update does not import course content again, because that would overwrite lessons edited on the server.
- **Settings:** `/opt/manabi_data/.env`, then `systemctl restart manabi manabi-worker` (and `kokoro` after changing `DISABLED_LANGUAGES`).
- **Data:** `/opt/manabi_data` (`media`, `dumps`, `datasets`). Back up `media` and `dumps`; the nightly dump runs at 03:00 and keeps 14 days.
- **Services:** `manabi`, `manabi-worker`, `kokoro`, `silero`, `postgresql` and `manabi-backup.timer`. Logs: `journalctl -u manabi`.
- **Commands:** where this page says `docker compose exec app node dist/cli.js ...`, run this in the container, with paths in `/opt/manabi/content` and `/opt/manabi_data/datasets`:

  ```sh
  cd /opt/manabi/apps/api
  node --env-file=/opt/manabi_data/.env dist/cli.js pack import /opt/manabi/content/ja-en
  ```

- **Restore:** `restore.sh` is for Docker only. In the container, with the dump's file name in the third command:

  ```sh
  systemctl stop manabi manabi-worker
  su postgres -c "psql -c 'DROP DATABASE manabi WITH (FORCE)' -c 'CREATE DATABASE manabi OWNER manabi'"
  (set -a; . /opt/manabi_data/.env; zcat /opt/manabi_data/dumps/manabi-YYYYMMDD-HHMMSS.sql.gz | psql -q -v ON_ERROR_STOP=1)
  systemctl start manabi manabi-worker
  ```

To submit the script, copy `ct/`, `install/` and `json/` into a fork of [DevScripts](https://github.com/community-scripts/DevScripts) and change `_CS_DEFAULT_URL` in `ct/manabi.sh` to `https://raw.githubusercontent.com/community-scripts/DevScripts/main`.

## Docker Compose

### Services

- `app`: API, serves the built web app, runs database migrations on start.
- `worker`: same image, runs background and scheduled jobs with pg-boss, whose queue lives in the `pgboss` schema of the same database (pg-boss creates and upgrades it; our migrations never touch it). Its first job purges expired sessions, invites, reset links and lesson sessions nightly at 03:30 in `TZ`. The app keeps working while the worker is stopped; jobs sent meanwhile wait in the queue.
- `db`: `postgres:17` plus `tzdata-legacy` (`db/Dockerfile`, built by `docker compose up` the first time) with a named volume.
- `tts`: Kokoro-FastAPI CPU, pinned by version and digest, on the internal network only (no published port): the Japanese and Spanish voices. Holds about 1.35 GB of RAM; set `OMP_NUM_THREADS` to the LXC's vCPU count. Study keeps working while it is stopped (`docker compose stop tts`).
- `silero`: Silero 5.6, the Russian voices (`silero/Dockerfile`, built by `docker compose up` the first time: about 2 GB of downloads and a few minutes, then kept in Docker's cache), on the internal network only. About 10 MB until the first Russian clip, then about 0.6 GB.
- `backup`: nightly `pg_dump` into `DUMPS_DIR`, keeping 14 days.

### Setup

1. In a Proxmox LXC only: enable nesting (and keyctl) in the container's Options > Features so Docker can run.
2. Install Docker and the Compose plugin.
3. Clone this repo (only the `deploy` folder and, for the first course import, `content` are needed), `cd deploy`, `cp .env.example .env`, and fill in the values. `MEDIA_DIR`, `DUMPS_DIR` and `DATASETS_DIR` may point to a separate HDD mount.
4. `docker compose pull && docker compose up -d`. This pulls the public release image `ghcr.io/jhstoops/manabi:$MANABI_VERSION` (no login needed). CI publishes one for every [new version](../README.md#releasing-a-version): for example, `0.1.0` gives the tags `0.1.0` and `latest`. To build the image from your checkout instead, run `docker compose build`. The app applies database migrations on start.
5. Create the first admin: `docker compose exec app node dist/cli.js create-admin <username>`. It asks for the password twice (or reads one line from stdin) and applies the sign-up rules: at least 10 characters, not a common password.
6. Only `APP_PORT` is published. Check from another machine with `nmap -p- <server IP>`: only `APP_PORT` (and SSH, if enabled) should be open.

### Update

Set `MANABI_VERSION` to the new tag (or leave it at `latest`) and run `docker compose pull && docker compose build db silero && docker compose up -d` (the `db` image is `postgres:17` plus `tzdata-legacy`, built from `db/Dockerfile`; the existing `pgdata` volume is reused; `silero` comes from Docker's cache unless its Dockerfile changed); set the old tag to roll back (migrations are forward-only, so restore a dump from before the upgrade if a rollback needs the old schema).

## Languages and memory

Each language's voices come from one speech engine. Clips are made the first time a word or sentence is played, in one of the language's voices picked at random, and stored; later plays send the stored clip.

| Language | Code | Engine            | Voices                                        | Engine memory                      |
| -------- | ---- | ----------------- | --------------------------------------------- | ---------------------------------- |
| Japanese | `ja` | Kokoro (`tts`)    | `jf_alpha`, `jf_tebukuro`                     | about 1.35 GB, shared with Spanish |
| Spanish  | `es` | Kokoro (`tts`)    | `ef_dora`, `em_alex`, `em_santa`              | shared with Japanese               |
| Russian  | `ru` | Silero (`silero`) | `aidar`, `baya`, `eugene`, `kseniya`, `xenia` | about 0.6 GB once used             |

All languages are on by default. With all three on, plan on about 6 GB of RAM for the LXC: the engines, PostgreSQL, the app and worker take about 3 GB, and a sentence import needs up to 1.5 GB more for a few minutes.

To save memory, switch languages off in `.env` (Proxmox: `/opt/manabi_data/.env`) with their codes:

```sh
DISABLED_LANGUAGES=ru
```

Then run `docker compose up -d` (Proxmox: `systemctl restart manabi manabi-worker kokoro`). What happens:

- Their courses no longer show, and nobody can enroll in them. A learner who had one active picks another course.
- Nothing is deleted: enrollments, progress, reviews, XP and stored clips stay in the database and on disk. Remove the code from `DISABLED_LANGUAGES` to bring the course back as it was.
- The engine loads no voices for them. Silero takes no model memory until a Russian clip is asked for, so `ru` alone frees about 0.6 GB. Kokoro stays idle only when both `ja` and `es` are off, which frees about 1.35 GB.
- The engine and its model stay installed, so switching a language back on needs no download.

Other ways to use less memory:

- Lower `OMP_NUM_THREADS` to fewer than the LXC's vCPUs. Clips take longer the first time; memory barely changes.
- Stop an engine for a while: `docker compose stop tts` or `docker compose stop silero` (Proxmox: `systemctl stop kokoro` or `systemctl stop silero`). Lessons go on with the device's own voice where it has one.
- Run imports when nobody is studying; the `tatoeba` imports use the most memory.

The Silero model may be used for non-commercial purposes only (CC BY-NC 4.0); Kokoro's is Apache-2.0.

## Datasets

The importers read open datasets (JMdict, KANJIDIC2, KanjiVG, Tatoeba) from `DATASETS_DIR`, mounted at `/datasets` in `app` and `worker`. Fetch them once (a few hundred MB):

```sh
docker compose exec app node dist/download.js /datasets
```

On a fresh database, import the course pack and the datasets in this order (the pack's lessons link dataset items, and the datasets need the pack's course and supplementary words). The pack folder must be inside the container, for example copied with `docker compose cp ../content app:/tmp/content`:

```sh
docker compose exec app node dist/cli.js pack import /tmp/content/ja-en --structure-only
docker compose exec app node dist/cli.js import kanjidic2 ja-en /datasets/kanjidic2/kanjidic2.xml
docker compose exec app node dist/cli.js import level-lists ja-en
docker compose exec app node dist/cli.js import jmdict ja-en /datasets/jmdict/JMdict_e
docker compose exec app node dist/cli.js import kanjivg ja-en /datasets/kanjivg/kanjivg-20260714.xml
docker compose exec app node dist/cli.js pack import /tmp/content/ja-en
docker compose exec app node dist/cli.js import tatoeba ja-en /datasets/tatoeba
```

For the Spanish course the image carries the word lists and the dictionary; its sentences come from the same Tatoeba download (run the download again if yours is from before Spanish was added):

```sh
docker compose exec app node dist/cli.js pack import /tmp/content/es-en --structure-only
docker compose exec app node dist/cli.js import level-lists es-en
docker compose exec app node dist/cli.js import wiktionary es-en   # the dictionary: about 150 MB in the database
docker compose exec app node dist/cli.js pack import /tmp/content/es-en
docker compose exec app node dist/cli.js import tatoeba es-en /datasets/tatoeba
```

The Russian course goes the same way, with `ru-en` in place of `es-en` (about 370 MB in the database with its sentences; the `tatoeba` import needs about 1.5 GB of memory for a few minutes). Its sentences are in the download only since Russian was added.

Admins can also run or re-run an import from Admin > Imports; its file path is relative to `/datasets` and defaults to where the download script puts the dataset. Run `node dist/cli.js` without arguments for the other import commands. The `jmdict` import also fills the dictionary (every JMdict entry, about 230 MB in the database); after an update that adds it, run that import once. The datasets can be downloaded again at any time, so they need no backup. Outside Docker the same script is `npm run download --workspace @manabi/importers -- <dir>`.

## Nginx Proxy Manager

Add a Proxy Host: domain = your `PUBLIC_URL` host, forward to the IP of the LXC or Docker host on `APP_PORT` (default 3000), scheme http, enable WebSocket support and request an SSL certificate. Turn on Force SSL: the app sends HSTS and requires an `https://` `PUBLIC_URL` in production.

The app trusts the proxy's `X-Forwarded-*` headers (`TRUST_PROXY`). The default, `1`, trusts one hop (Nginx Proxy Manager), so the client address is the one the proxy saw and clients cannot spoof it. Better: set `TRUST_PROXY` to Nginx Proxy Manager's IP address, so other machines on the LAN that can reach `APP_PORT` cannot fake `X-Forwarded-Proto` or their address either. Point an uptime monitor at `GET /api/v1/healthz`: 200 when the API and database are up, 503 when the database is unreachable. The `app` service's Compose healthcheck uses the same endpoint.

The app refuses to start with an invalid `.env` and names each problem (for example a malformed `DATABASE_URL`). `SESSION_SECRET` is no longer used; an old `.env` that still sets it is ignored.

## Backups

- Proxmox Backup Server backs up the whole LXC.
- Backrest (restic) backs up `DUMPS_DIR` (database dumps) and `MEDIA_DIR`.
- The `backup` service writes `manabi-YYYYMMDD-HHMMSS.sql.gz` to `DUMPS_DIR` every night at 03:00 in `TZ` and deletes dumps older than 14 days. Take one now from Admin > System > Back up now (the worker writes it to the same folder), or with `docker compose exec backup /dump.sh`.
- In Backrest, add `DUMPS_DIR` and `MEDIA_DIR` (the host paths from `.env`) to the plan's paths.

## Restore

For Docker Compose (the [Proxmox section](#proxmox-script) has its own steps):

1. On a fresh machine, do Setup steps 1 to 3 with the old `.env` (same `POSTGRES_PASSWORD`).
2. Restore `DUMPS_DIR` and `MEDIA_DIR` from Backrest to the paths in `.env`.
3. From the `deploy` folder: `./restore.sh <path to manabi-YYYYMMDD-HHMMSS.sql.gz>`. It starts the database, replaces the `manabi` database with the dump and starts the stack; the app applies any newer migrations.
4. Check `GET /api/v1/healthz` returns 200 and sign in.

The same script restores over a running stack (it stops `app`, `worker` and `backup` first). It asks before replacing the database.
