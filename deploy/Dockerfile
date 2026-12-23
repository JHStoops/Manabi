# syntax=docker/dockerfile:1
# Build context is the repository root: docker build -f deploy/Dockerfile .

FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY packages/core/package.json packages/core/
COPY packages/lang-es/package.json packages/lang-es/
COPY packages/lang-ru/package.json packages/lang-ru/
COPY packages/lang-ja/package.json packages/lang-ja/
COPY packages/api-client/package.json packages/api-client/
COPY packages/importers/package.json packages/importers/
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-slim AS runtime
# NFR-07: the API trims and transcodes generated clips to Opus with ffmpeg (Debian's has libopus).
# bzip2: dist/download.js unpacks the Tatoeba exports with bunzip2 and tar -xj.
# FR-202: "back up now" runs pg_dump in the worker; it must match the server (17), which
# bookworm lacks, so it comes from the PostgreSQL apt repository.
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg bzip2 \
    postgresql-common ca-certificates \
  && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y \
  && apt-get install -y --no-install-recommends postgresql-client-17 \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
# FR-202: the release shown in Admin > System; CI passes the version tag.
ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY packages/core/package.json packages/core/
COPY packages/lang-es/package.json packages/lang-es/
COPY packages/lang-ru/package.json packages/lang-ru/
COPY packages/lang-ja/package.json packages/lang-ja/
COPY packages/api-client/package.json packages/api-client/
COPY packages/importers/package.json packages/importers/
RUN npm ci --omit=dev --workspace @manabi/api --include-workspace-root
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/web/dist apps/web/dist
COPY apps/api/migrations apps/api/migrations
# The committed JLPT level lists the level-list import reads (FR-233).
COPY packages/importers/data packages/importers/data
ENV WEB_DIST_DIR=/app/apps/web/dist
ENV PATH=/app/node_modules/.bin:$PATH
WORKDIR /app/apps/api
EXPOSE 3000
# The API applies pending migrations on start (NFR-52), then listens. The worker service
# overrides this command. `node dist/migrate.js` applies migrations without starting the API;
# `node dist/cli.js` is the `manabi` CLI and `node dist/download.js <dir>` fetches the datasets.
CMD ["node", "dist/server.js"]
