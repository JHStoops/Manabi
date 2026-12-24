# Load test

A before and after comparison of every endpoint, the queries, the bundle and the imports is in the [December 2026 performance report](2026-12-report.md).

Checks NFR-01 (95% of API requests under 300 ms at the server), NFR-02 (starting a lesson or review session under 1 second) and NFR-06 (50 accounts, 5,000 items per course, 5 million review-log rows) with 10 learners active at once, on the minimum server (SRS sections 2 and 7, issue #84).

## The dataset

`manabi perf seed` fills an **empty** database (it refuses one with any account) in one transaction:

- one published course, `ja-en`, with 5,000 kana-only N5 words, five to a lesson: 1,000 vocabulary lessons in 100 units;
- 50 learners, `learner01` to `learner50`, enrolled, all with the password typed at the prompt;
- each learner has completed the first 200 lessons, so 1,000 words (2,000 facets: meaning and listening) are in their reviews at spread stages, about 5% due now;
- 5,000,000 review-log rows spread over those facets and the past year (none today in UTC, the learners' zone, so the daily review cap is untouched).

The words are synthetic, so no dataset download is needed. It takes about a minute on the 2 vCPU stack.

## The script

`apps/api/src/modules/perf/load.ts` runs LEARNERS (10) learners for DURATION_S (300) seconds. Each signs in, then loops: the path, the next lesson (start, complete with every answer right), the review summary, a review session when something is due (start, answer every exercise right), a library search and one library item. It waits THINK_MS (1000) before every request. It prints a Markdown table per request and exits 1 when a target is missed, a request fails, or no lesson or no review session was started. A learner whose request fails stops there, so the rest of that run has fewer learners: treat any failure as a failed run. Times are taken at the client on the same host, so they slightly overstate the server's.

## Running it

From `deploy/`, with a `.env` for a throwaway stack (any values; `APP_PORT` is where the script connects). `compose.perf.yml` pins app, worker and db to the same 2 CPUs with 2 GB of memory in all; the TTS engine and backups are not started.

```bash
docker compose -p manabi-perf -f docker-compose.yml -f compose.perf.yml up -d --build db app worker
```

```bash
docker compose -p manabi-perf -f docker-compose.yml -f compose.perf.yml exec app node dist/cli.js perf seed
```

Then from the repo root (the password is the one typed at the seed prompt):

```bash
PASSWORD=... BASE_URL=http://localhost:3000 npm run perf:load --workspace @manabi/api
```

Sign-in allows 10 attempts per IP in 15 minutes (NFR-12), so restart `app` before running the script again within that time. Remove the stack with `docker compose -p manabi-perf down -v`.

## Results

2026-12-05, main at cb3f533 plus #84, on a 20-core host pinned to 2 CPUs and 2 GB as above; 10 learners, 300 s, 1 s think time.

| Request | Count | Errors | p50 ms | p95 ms | max ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| GET /courses | 10 | 0 | 2 | 6 | 6 |
| GET /courses/:id/path | 20 | 0 | 28 | 50 | 59 |
| GET /items | 20 | 0 | 5 | 23 | 45 |
| GET /items/:key | 20 | 0 | 8 | 27 | 184 |
| GET /reviews/summary | 20 | 0 | 39 | 1384 | 1617 |
| POST /auth/login | 10 | 0 | 139 | 176 | 176 |
| POST /lesson-sessions/:id/complete | 20 | 0 | 10370 | 12724 | 13046 |
| POST /lessons/:id/sessions | 20 | 0 | 188 | 437 | 443 |
| POST /review-sessions/:id/answers | 800 | 0 | 227 | 9920 | 11757 |
| POST /reviews/sessions | 20 | 0 | 594 | 1076 | 1082 |
| **All requests** | 960 | 0 | 59 | 9985 | 13046 |

- NFR-01: **miss**, p95 9,985 ms. One query causes it: the familiar-items achievement count, run after every completion and settled review answer, reads the learner's whole review-log index once per item (about 1.3 s alone, 9 s on average under load). Filed as #341.
- NFR-02: **miss**, narrowly: the slowest of 40 session starts took 1,082 ms (a review start). Alone, starts stay under 400 ms, and no other statement takes over 100 ms, so this is CPU contention behind the same query. Tracked in #341.
- #341 fix (migration 0025, partial index `review_log_manual_idx` on `(user_id, item_id, id)` for manual resets and retires, with the query naming those two types as literals): the familiar-items query for one learner with 1,000 items and 100,000 review-log rows (plus 400,000 rows of another learner) went from 1,300 ms to 2 ms on PostgreSQL, same count. The full load script has not been re-run on the 2 CPU / 2 GB stack yet, so the table above is still the pre-fix run and the NFR-01 and NFR-02 verdicts stand until it is.
- NFR-06: the dataset loads and every flow works on it; no request failed.
