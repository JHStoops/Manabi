# 3. Software Design Document — Manabi

Source: https://claude.ai/artifact/1YC78Sq4BHtxvQGXjHWbnS, exported 2026-11-11

## 1. Design summary

Manabi is a TypeScript monorepo: a React single-page app talking to a Node API over versioned REST, with PostgreSQL as the only stateful service, deployed with Docker Compose on the home server. Language-specific behavior lives in plugin packages shared by client and server.

| Area | Decision | Why |
| --- | --- | --- |
| Language | TypeScript on both sides | One language, shared types and shared answer-checking code |
| Repo | npm workspaces monorepo | Shared packages without publishing; one install, one CI |
| Frontend | React with Vite and React Router; state with React's own useReducer and useContext | Required stack; fast builds; no state library to add or maintain |
| Styling | Emotion (CSS-in-JS) with its ThemeProvider | Works naturally with React; style objects are shared between components; a theme is one object swapped at the provider |
| Backend | Node (current LTS) with Fastify | Required stack; schema-first routes, good performance on small hardware |
| Validation | Zod schemas in a shared package | Same schema validates requests, types the client and generates OpenAPI |
| Database | PostgreSQL with hand-written SQL through the pg driver (no ORM) and plain SQL migration files | Relational core plus JSONB for per-language item fields and exercise payloads |
| Background jobs | pg-boss (queue stored in PostgreSQL) | Imports and weekly rollover without adding Redis |
| Auth | Opaque session tokens stored in the database; cookie for web, bearer header for mobile | Revocable, simple, works for both client kinds |
| Audio | Clips generated on first play by Kokoro (self-hosted, voice `jf_alpha`, sent the kana reading) behind a provider interface and cached on disk, with the browser's built-in speech voice (Web Speech API) as fallback when no clip can be produced | No cloud cost; no bulk generation to run; engine can be swapped per language |
| Stroke data | KanjiVG converted at import to Hanzi Writer data, animated and checked in the browser by Hanzi Writer (MIT) | Open data; proven matcher with animation and hints built in; no server round-trip while drawing |
| Sentence tiles | Segmented in Node at import and when an author saves (a generic kuromoji adapter in `packages/importers`, the merge rules in the language plugin) and stored with each sentence and with authored exercise answer text, with base form and reading per tile | The analyzer is too large for the browser; language rules stay in the plugin; tiles never change after review |
| Mobile readiness | Everything through `/api/v1`, documented by OpenAPI; installable PWA now | A native or React Native client can reuse the API and shared packages |
| Deployment | Docker Compose in one Proxmox LXC, behind the existing Nginx Proxy Manager | One command up; fits the existing server |

Principles: the server is the source of truth for progress; courses are data; anything that differs by language sits behind the plugin interface; prefer one boring dependency over two clever ones.

## 2. Architecture

> Diagram: architecture · 2 clients, proxy, 5 services. See the live document.

The API server is the only component clients talk to. It and the worker share one codebase and one database; the worker handles imports and anything scheduled. The API calls the TTS engine when a clip is first requested.

## 3. Repository layout

Apps depend on packages; packages never depend on apps; language plugins depend only on `core`.

| Path | Contents |
| --- | --- |
| `apps/web` | React app: routes, screens, exercise components (including the Hanzi Writer stroke component), themes, PWA manifest |
| `apps/api` | Fastify server: routes, services, database access, job handlers; also serves the built web app |
| `packages/core` | Domain types, Zod schemas, exercise type definitions, SRS scheduler, XP and streak rules, the `LanguagePlugin` interface |
| `packages/lang-ja` | Japanese plugin: kana and kanji handling, romaji conversion, answer normalization, exercise generators, item field schemas, the segmentation merge rules and grammar detection matcher over analyzer tokens (pure functions) |
| `packages/lang-es` | Stub Spanish plugin (Latin script, no character study) used with the e2e `es-en` pack to prove a second language needs only its plugin, its registry entry and a pack (FR-242) |
| `packages/api-client` | Typed client generated from the OpenAPI document; used by web and, later, mobile |
| `packages/importers` | Dataset parsers and import jobs (KANJIDIC2, JMdict, KanjiVG, Tatoeba, level lists); the committed copy of the level lists; a generic, Node-only analyzer adapter registry (kuromoji with its IPADIC dictionary loading) with no language rules, and the segmentation path that runs a plugin's declared analyzer and then the plugin's own rules |
| `content/ja-en` | The Japanese course content pack: YAML and Markdown under version control |
| `deploy` | Dockerfile, Compose file, example environment file, database dump script, Nginx Proxy Manager setup notes |
| `docs` | These four documents, exported |

Inside `apps/api`, code is organized by feature module (auth, courses, lessons, reviews, social, admin, content), each with its routes, service and queries. `apps/web` mirrors the same feature names.

## 4. Language plugins and content packs

Adding a language means writing one plugin package and one content pack; core, API and web code do not change (PR-80, PR-81).

**The** `LanguagePlugin` **interface** (in `packages/core`, implemented by `packages/lang-ja`)

| Member | Purpose |
| --- | --- |
| `code`, `name` | Identifier (`ja`) and display name |
| `scripts` | Writing systems and whether each has readings shown above text |
| `features` | Flags: `characterStudy`, `strokeDrawing`, `readingAnnotations`, `inputConversion` |
| `itemSchemas` | Zod schema per item type for the language-specific `data` fields (for example on and kun readings) |
| `normalizeAnswer(text, context)` | Canonical form for comparison (kana folding, width, case, punctuation) |
| `checkAnswer(given, accept, testsKanji)` | Checks a typed answer against an exercise's accept list (only what checking needs, never the whole exercise); returns correct, near-miss with a hint, or wrong |
| `convertInput(text, mode)` | Live input help (romaji to kana) |
| `tokenize({ text, tiles })` | Returns a sentence's or answer's tappable words and word-bank tiles: the tiles stored with it, unchanged; only as a last resort, when none are stored, a simple fallback (one tile per run of the same script, or spaces for languages that use them) whose base form and reading are just the surface, so it is never used for audio or furigana |
| `analyzer` | Which Node-only morphological analyzer the plugin's segmentation needs, by adapter id (Japanese: `'kuromoji-ipadic'`), or null for languages split on spaces: the importers' generic whitespace adapter then supplies the tokens (part-of-speech tags empty, base form and reading null) |
| `segment(tokens)` | Pure function from analyzer tokens (surface, part-of-speech tags, base form, reading) to tiles with surface, base form and reading (Japanese: merge rules R0 to R10 and the idiom split list), each a `SegmentedTile` whose `counted` flag says whether it counts toward the vocabulary level in the coverage check (particles, auxiliaries, numbers, counters and names do not); only the tile itself is stored |
| `detectGrammar(tokens, points)` | Pure matcher: which of the given grammar points' detection patterns match the analyzer tokens |
| `annotate(tiles, learnedItems, mode)` | Produces reading annotations from a sentence's stored tiles in the learner's furigana mode (always, unlearned only, never); `learnedItems` are the learner's items at stage 4 or above |
| `teachingCard(item, sectionLevel, card?)` | What an item's teaching card shows: the item, its reading and its meaning, each null when there is none (Japanese: romaji only in the kana section). `card.facet` asks for a kanji's meaning card or its reading card (Product Spec section 5) |
| `generators` | Functions that build exercises of each type from an item and its course context |
| `reviewFacets(itemType, item?)` | Which facets an item is reviewed on (meaning, reading, listening), each with the exercise types that review it; given an item, only the facets that item has (a word written only in kana has no reading facet) |
| `flag` | The flag shown beside the language in the course selector, as SVG text (FR-261) |
| `ttsVoice` | Provider, voice id, any provider language option, the locale for the device-voice fallback, and which text to send (reading or written form) (Japanese: Kokoro, `jf_alpha`, `lang_code` `j`, `ja-JP`, always the kana reading) |
| `lookupKeys(tiles)` | FR-093: the item keys a run of tiles may be filed under, most likely first: one tile by its base form, several by their surfaces joined (Japanese: `ja:word:<written>:<reading>`); a key ending in `:` stands for every key it starts (Japanese: single tiles only); empty for text not in the language |
| `phrases(tiles, known)` | FR-093: the text's phrases, left to right, each the longest run of 2 or more tiles one of whose lookup keys is known (Japanese: up to 6 tiles), so a phrase beats its words |
| `readingOf(tiles)` | The reading sent to the TTS engine for a sentence or answer, built from its tiles (Japanese: the tile readings joined) |
| `voicedItemTypes` | The item types whose items have a server clip; pack lint requires `itemReading` to give a reading for each (Japanese: word, kana; Spanish: word) |
| `itemReading(item)` | The reading an item's clip is generated from, with overrides applied (Japanese: a word's kana reading, a kana's character); null when the item has no clip |
| `practiceModes` (optional) | FR-246, #290: the language's practice modes in menu order, each with an id, a title and description, `recommendedFrom` (the nth unit at a level code, counted across that level's sections; a hint, never a lock) and `generate(count)`, which returns exercises of registered types graded from their payload alone (Japanese: counters; numbers, prices, times and dates, FR-247; conjugation; loanwords from English, FR-255). FR-249, #289: a mode may list `options` the learner picks (id, label, the `teachingItemKey` of the item that teaches it, applicable `itemTypes`); it then gets `generate(count, context)` with the picked options (each `learned` when its teaching item has review entries) and candidate items of those types, learned first, and returns cards only for picked options not learned. core, api and web never name a mode |

Plugins are pure TypeScript with no Node or browser APIs, so the same code runs in the browser for instant feedback and on the server for the authoritative check. They are registered in one map keyed by language code (`createLanguagePluginRegistry`, built by each app from the plugins it ships; an unknown code throws `UnknownLanguagePluginError`, a duplicate `DuplicateLanguagePluginError`); a course row names its plugin.

**Segmentation and grammar detection.** All Japanese-specific rules live in `packages/lang-ja`; only the analyzer itself, which needs a large dictionary and Node APIs, lives outside it. The plugin declares the analyzer it needs (`analyzer`) and supplies pure functions over that analyzer's tokens: `segment` (the merge rules from the word-boundary spike) and `detectGrammar` (each grammar point's detection patterns). `packages/importers` holds a generic analyzer adapter registry keyed by adapter id (`kuromoji-ipadic`: kuromoji 0.1.2 and its dictionary loading) with no language rules, and one segmentation path: look up the course's plugin, run its declared analyzer on the text, then call the plugin's `segment` and, for sentences, `detectGrammar`. The path runs only in Node: in the import job, and in the API when an author saves text in an editor. Its output is stored, so the browser only reads it. No analyzer ships to the browser.

**Tiles for authored exercise text.** Answer text in authored exercises (EX-04, EX-05, EX-08 and EX-10 answers and accept lists, hand-authored word-bank exercises, and the tile form used by the word-bank alternative on phones) gets tiles from the same segmentation path when a pack is imported or an author saves the exercise in the editor. The tiles are stored in the exercise payload in the same shape as sentence tiles (DR-12). Authors can edit them and re-segment on request; tiles an author has edited are never overwritten on re-import. `tokenize`'s script-run fallback is a last resort for text that somehow has no stored tiles, not the normal path.

Stroke data is supplied per language at import (Japanese: KanjiVG) and stored in Hanzi Writer's character format; the stroke component in `apps/web` is language-neutral and draws whatever data the course provides.

The web app renders script features from the `features` flags: the Kanji area of the Library, stroke exercises and furigana settings appear only when the active course's plugin enables them. A Chinese plugin could switch `characterStudy` on and reuse the same components with different stroke data.

**Content pack format** (`content/<target>-<base>/`)

| File | Holds |
| --- | --- |
| `course.yaml` | Course id, languages, plugin, sections and their order, and the topics (key, title, icon; FR-245) in grid order |
| `units/<nn>-<slug>.yaml` | Unit title, lessons, each lesson's type and item keys, hand-written exercises |
| `items/words.yaml`, `items/kanji.yaml` | Overrides and additions on top of imported data, keyed by stable item key; an entry's `topics` lists its topic keys (FR-245), which the lint checks against `course.yaml` |
| `grammar/<key>.md` | One grammar point: front matter (pattern, level, related, detection patterns over segmenter tokens) and Markdown body with marked-up examples. A point may be a stub (pattern, level and detection patterns only) until its page is written, so higher-level points can be detected before they are taught |
| `sentences.yaml` | Curated and reviewed sentences with tiles (surface, base form, reading, item key), translation, review status, any challenge override and, for imported sentences, attribution |
| `lists/supplementary-words.yaml` | Common words per level that the level lists lack; treated as level-list words |
| `lists/blocked-words.yaml` | The word blocklist for the course's target language; empty at start |
| `stories/<slug>.yaml` | FR-253: one graded story: key (`<course>:story:<slug>`), title, optional icon, `recommendedFrom` (a unit key), `credit` (source, licence, optional URL), `paragraphs` (lists of sentences, each with text, translation, tiles and optional grammar keys, as in `sentences.yaml` but authored only) and optional `questions` (0 to 5, each a prompt, the answer and 3 wrong options) |
| AUTHORING.md | The content authoring guide for Claude or a person adding a level: where each dataset comes from and its licence, the pack file formats with a worked example of each lesson type, naming and key conventions, style rules for grammar explanations and exercises, the step-by-step procedure for a new level (set the level ceiling, run imports, draft units, validate, preview, publish), and the lint command that must pass |

Tiles in pack files (in sentences.yaml and in authored exercise answer text) name their item by stable key; import resolves each key to the item's id for storage, a key with no item in the course is an import error, and export writes the key back (DR-02, DR-03).

The database is what the running app reads. A CLI and an admin action import a pack into the database and export the database back to a pack, so content edited in the admin editor can be committed to git and a course can be moved between servers. Items have stable keys (`ja:kanji:水`, `ja:word:水:みず`, `ja:grammar:te-kudasai`) so re-imports update in place and learner progress stays attached. Answers an author accepts from answer reports (FR-229) live in the stored accept list of an authored exercise, which a pack import would otherwise overwrite. Accepting a report marks the answer it adds with `"source": "report"` (migration 0013 marked the answers accepted before the marker existed, found through their accepted reports). So on import, when the exercise keeps its type, each stored report-accepted entry whose text the pack's list lacks is appended after the pack's entries (matched by answer text, so nothing is duplicated), and the import summary lists each one kept (lesson, exercise and answer text). Every other stored entry came from the pack and follows it: an entry the pack no longer lists (a deleted or corrected answer) is dropped. An entry the pack lists itself is stored as the pack writes it; export writes the marker, so report-accepted answers survive a move between servers, and an author who removes the marker in the pack file adopts the answer into the pack, after which deleting it from the pack removes it. (The alternative, recording accepted answers apart from the payload like item overrides, was not chosen: it needs a new table and an overlay at every read of an exercise.) Answers accepted for an item instead (section 6, #303) live in its `overrides.alsoAccepted`, which a re-import keeps the same way (section 10). Accepted answers for generated questions are different (#287): an item may carry "also accepted" answers per facet (`alsoAccepted`, for example `{ "meaning": ["raw"] }`), either in the pack's item entry or in `items.overrides`, which merge over the pack and survive re-import like any override. Export writes the merged value, and lint checks it (#303). Importing an updated or larger pack (for example adding N4) only adds and updates content rows: an import never writes to progress tables (one exception, section 6: review entries follow an edited item's facets), lessons and items dropped from a pack are archived instead of deleted, and lessons added inside an already completed unit do not re-lock anything. Packs are text only (#274): they carry no audio, import and export never touch `audio_assets` or the media volume, and a pack folder with an `audio/` entry fails to read. Recordings are admin uploads on the server only (FR-132).

## 5. Data model

One PostgreSQL database holds content, accounts and progress. There is no ORM: each feature module has a queries file of hand-written, parameterized SQL run through the pg driver, with a small TypeScript type for each result row. Schema changes are numbered SQL files applied in order by a small migration runner (node-pg-migrate). Content tables are language-neutral; language-specific fields live in a JSONB `data` column validated by the plugin's schema.

**Content**

| Table | Key columns | Notes |
| --- | --- | --- |
| `courses` | id, target_lang, base_lang, plugin, title, status | One row per course |
| `sections` | id, course_id, position, title, level_code, archived_at | Kana, N5, N4, N3; archived instead of deleted when dropped from a pack |
| `units` | id, section_id, position, title, status | Draft or published |
| `lessons` | id, unit_id, position, type, title, status | Type is one of kana, vocabulary, kanji, grammar, listening, unit_review (the Product Spec's lesson types) |
| `items` | id, course_id, key (unique), type, level_code, data (JSONB), overrides (JSONB), source, dataset_version | Kana, kanji, word, grammar point; `overrides` survive re-import |
| `item_links` | from_item_id, to_item_id, kind | Word contains kanji; grammar related to grammar; kanji has component |
| `topics` | id, course_id, key, position, title, icon, archived_at | FR-245: a course's topics from `course.yaml` `topics`, in grid order; archived instead of deleted when dropped from a pack |
| `item_topics` | item_id, topic_id | FR-245: an item's topic tags, from the pack's `topics` on item entries or the item editor (FR-221); content, not progress |
| `stories` | id, course_id, key, title, icon, recommended_unit_id, source, licence, url, questions (JSONB), archived_at | FR-253: a course's stories from `stories/*.yaml`; archived (with their sentences) instead of deleted when dropped from a pack. The story's level is its recommended unit's section level |
| `lesson_items` | lesson_id, item_id, position | The new items a lesson teaches |
| `lesson_refresher_items` | lesson_id, item_id, position | Items taught in earlier lessons that an author adds to a lesson as refreshers (#270); never counted as taught by the lesson |
| `sentences` | id, course_id, text, tokens (JSONB), translation, source, source_id, attribution (JSONB), review_status, grammar (JSONB), vocab_level_code, grammar_level_code, challenge_override, edited, translation_edited, tokens_edited | Tokens carry tiles with surface, base form, reading and item id; the sentence reading is the tiles' readings joined. Attribution holds owner, URL, licence and dataset version for the sentence and its translation separately. Review status is unreviewed, flagged or reviewed; grammar lists the points detected at import; `vocab_level_code` is the highest level among the content words, set by the import's coverage check and recomputed when tiles change; `grammar_level_code` (same domain as `level_code`) is the highest level among them, null when none; `challenge_override` is null when the challenge status is derived (`grammar_level_code` above `vocab_level_code`) and true or false when an author has set it; edited, translation_edited and tokens_edited mark author changes to the imported text, translation and tiles, which re-import never overwrites. FR-253: story_id, story_paragraph and story_position (all set or none; authored only) make the row a sentence of a story, in reading order; story sentences are matched on re-import by story and text, are left out of `sentences.yaml` on export, and never feed lesson, challenge or library example pools |
| `supplementary_words` | id, course_id, level_code, written, reading, note | Admin-editable; seeded from the words that block the most imported sentences |
| `level_list_words` | course_id, level_code, written, reading | Words of the JLPT level lists up to the level ceiling, written by the level-list import; the vocabulary import filters on them with the supplementary words |
| `blocked_words` | id, lang, word | Admin-editable blocklist per language; empty at start |
| `sentence_items` | sentence_id, item_id | For "example sentences using this item" |
| `exercises` | id, lesson_id (nullable), item_id (nullable), type, payload (JSONB), origin, key, position, archived_at, original_payload (JSONB, pins only), pin_review | Origin: authored, generated or pinned; a pin records its generated original (section 6) and why it is listed for review, if it is (#305); item-level exercises feed reviews and drills; authored exercises from a pack have a key unique within their lesson and a position, and are archived instead of deleted when dropped from the pack |
| `audio_assets` | id, owner_type, owner_id, voice, path, origin, text_hash | Generated on first request or uploaded; hash of the reading sent detects stale audio; voice is null only for uploaded clips |
| `stroke_data` | item_id, strokes (JSONB) | Hanzi Writer character data converted from KanjiVG: an outline and a median per stroke |

**Accounts**

| Table | Key columns | Notes |
| --- | --- | --- |
| `users` | id, username, email, password_hash, display_name, role (admin or learner), must_change_password, password_expires_at, time_zone, settings (JSONB), disabled_at | Settings hold avatar color and initial, daily goal, caps, theme and color mode, furigana mode, text size, sound, motion and social toggles, and the active course (set by enrolling, FR-023); missing keys read as their defaults (learnerSettingsSchema in core); password_expires_at is set with an admin's temporary password |
| `invites` | id, token_hash, email, role, created_by, expires_at, used_by, used_at, revoked_at | Single use; email is null when the link was only copied |
| `sessions` | id, user_id, token_hash, client_kind, expires_at, last_seen_at | Web or mobile |
| `password_resets` | id, user_id, token_hash, origin, expires_at, used_at | Origin: email or admin issued |

**Progress**

| Table | Key columns | Notes |
| --- | --- | --- |
| `enrollments` | user_id, course_id, started_at, total_xp, level | A learner may enroll in several courses; XP total and level are kept per course here |
| `lesson_progress` | user_id, lesson_id, completed_at, best_accuracy, times_completed | Drives path unlocking |
| `lesson_rounds` | user_id, lesson_id, rounds_done, updated_at | FR-257: the rounds done of a lesson not completed yet; deleted when the last round completes it, so a `lesson_progress` row always means completed |
| `unit_completions` | user_id, unit_id, completed_at, tested_out | Insert-only; written when a unit's last visible lesson is completed or its test-out is passed (tested_out true, which also opens every lesson of the unit). Unlocks the next unit for good, so lessons added to the unit later never re-lock it (FR-232) |
| `lesson_sessions` | id, user_id, lesson_id, unit_id, item_id, topic_id, course_id, practice_mode, study_list_id, story_id, section_id, state (JSONB), expires_at | Resume within 24 hours of the last answer, a test-out within 1 hour (FR-260, FR-262: `state.answers` keeps each checked answer by exercise index, written by `PUT /lesson-sessions/:id/answers/:index`, for a test-out `PUT /test-out-sessions/:id/answers/:index`; the first one counts and completion grades it); exactly one owner: a unit test-out or challenge session has unit_id set, a drill (FR-094) has item_id set, a topic session (FR-245) has topic_id set, a practice mode session (FR-246) has course_id and practice_mode set (both or neither), a study list session (FR-250) has study_list_id set (deleted with its list), a story question session (FR-253) has story_id set, a section test-out (FR-259) has section_id set |
| `review_sessions` | id, user_id (unique), state (JSONB), expires_at | One open review session per learner: its exercises and answers so far; resumable within 24 hours |
| `item_progress` | user_id, item_id, facet, stage, due_at, last_reviewed_at, correct_count, wrong_count | One row per review facet; index on (user_id, due_at) |
| `review_log` | id, user_id, item_id, facet, exercise_type, correct, stage_before, stage_after, answered_at | Append-only; feeds stats and future scheduler tuning |
| `xp_events` | id, user_id, course_id, base_amount, multiplier, amount, reason, ref_id, earned_at, local_date | Append-only ledger; source of truth for XP |
| `user_stats` | user_id, current_streak, longest_streak, freezes, last_active_date | Derived cache, rebuildable from the ledger |
| `user_notes` | user_id, item_id, body | Personal mnemonics |
| `study_lists` | id, user_id, course_id, name, created_at, updated_at | FR-250: a learner's private lists, unique name per learner and course; at most 50 per learner and course |
| `study_list_items` | list_id, item_id, added_at | FR-250: any items of the list's course; at most 2,000 per list |
| `story_progress` | user_id, story_id, position, updated_at | FR-253: the furthest sentence count the learner has read in a story (at most its sentence count); learner data, deleted with the account, never written by pack import |
| boosters | id, user_id, multiplier, reason, started_at, ends_at | XP boosters; at most one active per learner |

**Social and admin**

| Table | Key columns | Notes |
| --- | --- | --- |
| `follows` | follower_id, followee_id, created_at | One-way |
| `nudges` | id, from_user_id, to_user_id, kind, sent_at, local_date, seen_at | One per pair per day (the sender's local date) |
| `weekly_results` | week_start, user_id, xp, rank | Written at rollover; the live board is a query over `xp_events` |
| `achievements` | key, group_key, metric, threshold, title | Seeded definitions (`group` is a reserved word in SQL) |
| `user_achievements` | user_id, achievement_key, language, earned_at, seen_at | seen_at marks the celebration as shown; language is set for per-language achievements, null for account-wide ones |
| `answer_reports` | id, user_id, exercise_id (nullable), item_id (nullable), lesson_id (nullable), exercise_type, exercise_payload (JSONB), given_answer, status, resolved_by, resolved_at | Author inbox; keeps a copy of the exercise, since session-generated ones are not stored; points at the stored exercise, the item and/or the lesson it was played in (where accepting pins a generated one); user_id is nulled when the reporter's account is deleted |
| `import_runs` | id, importer, started_at, finished_at, status, summary (JSONB) |  |

All timestamps are stored in UTC. `local_date` on `xp_events` is the learner's calendar date at the time, computed from `users.time_zone`, so streaks do not shift if the learner later changes zone. `users.time_zone` is the learner's last-seen device zone (FR-163): the API client sends the device's IANA zone in an `X-Time-Zone` header on every call, and the auth guard stores it when it differs and appears in `pg_timezone_names`; unknown names and offsets such as `+05:00` are ignored. Accept-invite takes the new account's zone from the same header (UTC when unknown). The database image adds `tzdata-legacy`, so legacy names browsers still report (Asia/Calcutta, Europe/Kiev) are known.

## 6. Exercise engine

Each exercise type is one registry entry with four parts, so adding a type touches one definition and one React component and nothing else.

| Part | Lives in | Role |
| --- | --- | --- |
| Payload schema | `packages/core` | Zod schema for the stored JSONB payload (prompt, options, accept list, stored tiles for answer text, audio ref, item refs) |
| Grader | `packages/core`, calling the language plugin | Takes payload and response, returns correct, near-miss or wrong, plus the feedback text |
| Generator (optional) | Language plugin | Builds a payload from an item and course context; used for vocabulary, kanji, kana and listening |
| Renderer | `apps/web` | React component registered under the type id; receives payload, reports a response |

**Building a lesson session**

1. The API loads the lesson's items and its stored exercises (authored and pinned). Sentences for generated exercises come only from those whose `vocab_level_code` and `grammar_level_code` are at or below the section's level and that are not marked challenging (FR-056).
2. If the lesson type allows generation, generators fill the session up to its target length, choosing types by a per-lesson-type recipe and drawing distractors from items the learner has already met. A grammar lesson's recipe is choice and fill the blank after its authored exercises (FR-091): the Japanese plugin makes them only for a grammar point whose data names particles (`particles.blank`, with `distractors` and `ambiguous` sentence texts), over the sentences tagged with the point. Kanji lessons follow a flow instead (Product Spec section 5, `KANJI_LESSON_FLOW` in core). The stored exercises come first; then, up to 15 exercises, every kanji gets its draw from memory and one meaning and one reading exercise, then the stroke traces, then exercises on the taught words that contain the kanji (`item_links` of kind `contains`); more rounds follow only while the session is under 10. The session is then ordered step by step (trace, meaning, reading, words, draw). The flow also places the teaching cards: each kanji's meaning card (kanji, meaning, stroke animation) comes before every exercise, and its reading card (main reading, words that use it) after the meaning exercises and before the reading ones; each card records the index of the exercise it comes before (`before`). A step's facet is passed to the generator (`GeneratorContext.facet`), as review sessions pass the facet under review. Test-outs leave the guided stroke trace out. Drawing exercises are left out for characters without stroke data.
3. Refresher cards (FR-041, #256). Once the exercises are chosen, items taught in earlier lessons that any exercise names (by `itemId`, distractors included) can get a refresher card. The learner must have met the item and have a lowest SRS stage on it, across facets, at or below `REFRESHER_MAX_STAGE` (default 4; 0 turns these stage-based refreshers off, not the authored ones below). Lowest stage comes first, then item id. Ahead of these come the lesson's authored refresher items (`lesson_refresher_items`, set in the lesson editor or a pack's `refresherItems`, #270), in their order, for any learner: only those an earlier published lesson on the path teaches (the editor accepts drafts, so one shows once its lesson is published) (FR-048, as for exercises), and one that no exercise names goes before the first exercise. Each card comes before the first exercise that names its item (`before`), after the lesson's own cards at the same place, and is flagged `refresher: true`. It is the plain one-card form: no facet, no stroke animation, and at most one example from the lesson's sentence pool, so often none. The density cap is `LESSON_CARDS_PER_EXERCISES` (default `3/5`): a session shows at most floor(exercises × 3 / 5) cards. The lesson's own new-item cards are never dropped, and refreshers only fill what the cap leaves (`chooseRefreshers` in core). Refreshers never change which exercises are chosen. An author preview has no learner, so it shows only the authored refreshers. Refreshers are chosen when the session is built, so a resumed session keeps them. The intro lists only new items as taught and counts refreshers separately. Sessions saved before #256 have no flag and read as new-item cards.
4. The session (teaching cards with their places, ordered exercises with payloads and accept lists) is saved in `lesson_sessions` and returned to the client in one response.
5. The client grades each answer locally with the shared grader for instant feedback and records the response. In lessons and reviews a first wrong answer allows one immediate second attempt; the response records both attempts, and the exercise counts as incorrect only if the second also fails.
6. On completion the client posts all responses; the server re-grades them with the same code, then in one transaction writes `lesson_progress`, creates `item_progress` rows for new items, appends `xp_events`, updates `user_stats` and evaluates achievements.

**Rounds** (FR-257, #457). `lessons.rounds` holds how many rounds a lesson has: 1 for kana, listening and unit review lessons, else 3 to 6 (a pack's `rounds`, 3 without it). Each round is its own `lesson_sessions` row, whose state names its `round` and the lesson's `rounds`. Until the last round, completion counts the round in `lesson_rounds`, creates the review entries (so from the first round on) and appends a `lesson_round` award of 10 XP; it writes no `lesson_progress`, so the lesson stays open and the next one locked. The last round writes `lesson_progress`, deletes the count and earns the new-lesson XP and accuracy bonus. The count is compared with the lesson's rounds at that moment, so a pack may change them: a completed lesson stays completed, and an open one always has at least one round left to play. A unit test-out needs no rounds.

A round is built as follows (`buildRound`). The stored exercises are dealt over the rounds, recognition first (`RECOGNITION_EXERCISE_TYPES` in core), in proportion to how many of the lesson's own exercises each round plays (10, 7 and 6 for three rounds), so a lesson with 23 repeats none. The round's own recipe (`roundRecipes`) or kanji flow (`roundFlows`) fills it up. The rounds after the first keep room for 3 exercises on items from earlier lessons, and the last for 4 (`EARLIER_EXERCISES`): random picks, in turn from the 40 items taught most recently and from all before them, of the lesson's own item types first. A round still under 10 exercises takes more of the lesson's others, recognition first in the first round and production first in the last. Only the first round and a replay show the lesson's own cards and its authored refreshers. A replay is the last round again, with the cards, and counts no rounds. The author's preview shows the whole lesson in one session, not its rounds.

**Section test-out** (FR-259, #450). Works like a unit test-out, with 40 exercises over the section's unfinished units. The units take turns giving an exercise, and each unit gives random ones of different types, so every unit is tested and a second try differs. The session's state names the units it tests; a pass writes `unit_completions` for exactly those, creates their review entries and appends one `section_test_out` award of 60 XP.

**Unit challenge** (FR-057, FR-058). A completed unit offers an optional challenge, modelled like the test-out: per unit, not a lesson row, so it never affects unlocking. Its pool is the unit's challenging sentences: every word taught by the end of the unit and at least one taught in it, with `vocab_level_code` at or below the section's level and `grammar_level_code` exactly one level above it, or `challenge_override` true; a sentence with `challenge_override` false is never in the pool. With fewer than 5 sentences (`CHALLENGE_MIN_SENTENCES`, default 5) the path does not show it. `POST /units/:id/challenge` builds (or resumes) a session of 10 to 15 exercises from the pool with the plugin's sentence generators (choice, word bank, fill the blank, reorder), stored in `lesson_sessions` with `unit_id` set, and completes through the same endpoint and transaction as a lesson. XP uses the lesson rules scaled by 1.5 (a challenge factor in the core rules table) with reason `unit_challenge` and the unit as `ref_id`: each award's `base_amount` is round(lesson amount × 1.5), so the first completion earns 15 plus an 8 accuracy bonus and later ones 8 replay XP, decided from the ledger; an active booster then applies through `multiplier` as for any award. Answers on learned items that are due are applied as review answers (stage change and `review_log` row); items not due are left alone, and the next-level grammar points get no review entries until their own grammar lessons.

**Drill** (FR-094). `POST /items/:key/drill` builds (or resumes) a session of 10 exercises on one item, stored in `lesson_sessions` with `item_id` set. It is built like the item's teaching lesson (the first published lesson in path order that teaches it): the item-level exercises reviews use, then the generators of that lesson type's recipe and of the item's review facets, asked once without a facet and once per facet, for the item alone, with the items taught by the end of that lesson as distractors; too few distinct exercises repeat in turn. Nothing is locked (owner decision on #76): for an item the learner has no review entries for, the session starts with its teaching card and names the section level and unit that teach it. It completes through the lesson completion endpoint and transaction with drill XP (reason `drill`, the item as `ref_id`) and writes no review answers, review entries or path progress. A session with every exercise skipped earns no XP (FR-169). An item no lesson teaches has no drill (409).

**Topic session** (FR-245). `POST /topics/:key/session` builds (or resumes) a session of 10 exercises on a topic of a course the learner is enrolled in, stored in `lesson_sessions` with `topic_id` set. It takes up to 5 of the topic's words that a published lesson teaches, due ones first and the rest at random; each word's exercises are built as a drill's, and the session takes one per word in turn, repeating in turn, up to 10. The state keeps the item each exercise was made for (`itemIds`), as a challenge's does. Nothing is locked (owner decision on #288): each word the learner has no review entries for gets its teaching card first, and `beyond` names the section level and unit of the first of them in path order, for the intro's dismissible note. It completes through the lesson completion endpoint and transaction with drill XP (reason `drill`, no `ref_id`, since a drill's `ref_id` is an item); answers on due items are applied as review answers, as a challenge's are, so a word without review entries is never staged; no review entries or path progress are written. A session with every exercise skipped earns no XP (FR-169). A topic with no taught word has no session (409). One section level is kept for the whole session (the first word's), for its teaching cards.

**Practice mode session** (FR-246, #290). `GET /courses/:id/practice-modes` lists the modes the course's plugin offers (none when it has no `practiceModes`), each with a "beyond your level" note when the learner has not reached its `recommendedFrom` unit; nothing is locked. `POST /courses/:id/practice-modes/:mode/session` builds (or resumes) a session of 10 exercises from the mode's `generate`, stored in `lesson_sessions` with `course_id` and `practice_mode` set and no lesson, unit, item or topic, so completion re-grades the stored exercises. It completes through the lesson completion endpoint and transaction with drill XP (reason `drill`, no `ref_id`: no item is practised) and writes no review answers, review entries or path progress. Answer reports (FR-229) on its exercises resolve the course through `course_id` and carry no item unless the payload names one. FR-249 (#289): the list gives each mode's `options` with a `learned` flag; for a mode with options the start body names the picked option ids (400 when missing, empty or unknown, and when given for a mode without options), the server loads up to 1,000 candidate items of the options' item types (learned first, then by the path order of their level) for `generate`, stores the pick in the session state and resumes only a session with the same pick. Cards for unlearned picked options are always shown; `beyond` falls back to where the path first teaches an unlearned picked option's teaching item.

**Component session** (FR-248, #294). A component is the radical the course plugin's `libraryFields` stores on a character item (`items.radical`, from KANJIDIC2); its family is the course's active items with that radical. Only a plugin with `features.characterStudy` has components: `GET /courses/:id/components` lists none otherwise, and the other endpoints answer 404. Names and meanings come from the plugin's optional `componentInfo`. `GET /courses/:id/components` lists the components with at least 2 family members, largest first; `GET /courses/:id/components/:component` lists the family with stages and whether a lesson teaches each. `POST /courses/:id/components/:component/session` builds (or resumes) a session as a topic session's, over the family's taught kanji, with the whole taught family given to the generators as distractors at the target's level (so choice exercises contrast look-alikes). It is stored as a practice mode session (`course_id` set, `practice_mode` = `component:<component>`; a plugin's mode id never has a colon), so it needs no migration, and it completes as a topic session does: drill XP, answers on due items applied as review answers, no review entries or path progress.

**Listening session** (FR-254, #295). `POST /courses/:id/listening-session` with `{ levels }` (section level codes; 400 for unknown ones, 404 when not enrolled) builds (or resumes, FR-050) a session of 10 EX-07 and EX-08 exercises. It is stored in `lesson_sessions` as a practice mode session whose mode is `listening:<sorted levels>` (no migration; a plugin's mode id never has a colon). Up to 5 words first taught in those levels are picked (learned first, 15 candidates, due ones first) and built as a topic session's (`itemPractice` limited to the listening types); unlearned words get their teaching card first and `beyond` names the first of them. Completion is a topic session's (`completeItemSet`): drill XP, review answers only on due items, no review entries or path progress.

**Study list session** (FR-250, #293). `POST /study-lists/:id/practice` builds (or resumes) a session of 10 exercises on one of the learner's own lists, stored in `lesson_sessions` with `study_list_id` set. It takes up to 5 of the list's items that the learner has review entries for and a published lesson teaches, due ones first and the rest at random, built and interleaved as a topic session's, with `itemIds` in the state. Owner decision on #293 (2026-12-07): unlearned items are never practised, so there are no teaching cards and no beyond notice. It completes through the lesson completion endpoint and transaction with drill XP (reason `drill`, no `ref_id`); answers on due items are applied as review answers; no review entries or path progress are written. A list with no such item has no session (409). Deleting the list deletes its open session.

**Story question session** (FR-253, #296). `POST /stories/:key/session` builds (or resumes) a session on a story of a course the learner is enrolled in, stored in `lesson_sessions` with `story_id` set: one choice exercise (EX-01) per comprehension question, in story order, its 4 options (the answer and the 3 wrong ones) shuffled, no item ids and no teaching cards. It completes through the lesson completion endpoint and transaction (which takes 1 to 15 responses, one per session exercise) with drill XP (reason `drill`, no `ref_id`), and writes no review answers, review entries or path progress. A story without questions has no session (409). Nothing is locked: reading or answering never needs the recommended unit.

Sending accept lists to the client trades cheat resistance for responsiveness and offline tolerance, which is the right trade for an invite-only family app; the server re-grade keeps recorded progress honest.

Review sessions use the same engine: for each due item and facet the API picks an item-level exercise (stored or generated) of a type suited to the facet; the stored exercises of a lesson that teaches only that item count as the item's own. An authored stored exercise wins; a pinned one (a generated exercise kept with a longer accept list, FR-229), whether pinned at item level or into a single-item lesson, is one candidate among the generated ones and takes the place of its own generated original, so the facet keeps its variety of exercise types (one slot per exercise type).

**Accepted answers (FR-229, #287).** An answer report on an authored exercise adds to its stored accept list (section 4). For a generated exercise, where the answer goes depends on whether the question is tied to a sentence. Each language plugin declares which of its exercise types are sentence-based (`sentenceTypes`; Japanese: EX-03 word bank, EX-05 fill the blank, EX-06 reorder, EX-09 reading in context). The others are isolated questions about the item alone. The plugin also says, per generated exercise, which facet's `alsoAccepted` its accept list takes (`alsoAcceptedFacet`): only answers that are the item's meaning or reading. A question answered with the item's written form (Japanese: "Which word means …?", conjugation, fill the blank) or with a kanji's reading inside one word takes none, so a report on it keeps the pin (owner decision on #303).
- **Isolated question:** accepting adds the answer to the item's `alsoAccepted` for the facet the question tested (#303), in `items.overrides`, starting from the item's merged list. `alsoAccepted` is an optional field of the item's data (a pack may carry it) keyed by facet; the plugin's item schema rejects an entry listed twice or already taught (FR-228). Generators of isolated types append those entries to the accept list, tagged `source: "also"`, in every lesson and review, wherever the question asks that facet's meaning or reading. A generated question whose accept tiles name no item (an answer typed in English) names it in its payload's `itemId`, so filing a report knows the item (#286). They never use them as prompts, options, distractors or teaching-card text, so a lesser meaning such as "raw" for 生 stops being marked wrong without being taught. When a learner's answer matches an `also` entry, the feedback shows the taught answer (#304). `checkAnswer` is unchanged.
- **Sentence-based question:** a lesser meaning may be wrong in that sentence, so the accept dialog defaults to "this sentence only" and offers "accept for this item" instead, where the plugin names a facet (in Japanese no sentence question does yet). "This sentence only" creates a pin keyed by item, sentence id and exercise type (#286): a generated sentence question carries `sentenceId` and `itemId` in its payload (Japanese: EX-05 fill the blank, the only sentence question with an accept list). Generated fill the blanks come from unit challenges, where a report pins at item level, so challenges and reviews serve an item's pins in place of any generated exercise with the same key, and never both; an edit to the sentence's text does not change the key. An isolated question is pinned only where its answer is the written form (owner decision on #286); its pin keeps matching the exercise without its accept list and `itemId`, which has no random part for those types.
- Existing report pins moved to this model in #305. Migration 0017 adds `exercises.pin_review`, null for the pins it found, and at start the API sorts each such pin once (`sortReportPins`, since it needs the plugin), logging what it did; a pin it cannot read stays unsorted and does not stop the start. An isolated meaning or reading pin compares its accept list with the generated exercise's, kept in the report it was pinned from: the answers added since join the item's `alsoAccepted` for its facet (answers the item schema rejects are already taught). If nothing else changed, the pin is removed (archived when a report refers to it). If an author also changed it (removed a generated answer, edited the prompt), or there is no report to compare with, it stays, listed for review as `edited`. A fill the blank pin is re-keyed by the active sentence of its item whose text is its `before`, first answer and `after`, or listed as `no_sentence`. Other pins (written-form answers) stay as they are, and a pin whose item cannot be found (no tile, report or single lesson item names it) is listed as `no_item`. Pins of archived lessons or items wait until those are restored. The authoring inbox lists pins for review with why and their accept list; an admin keeps one (`POST /authoring/pins/:id/keep`, not a `no_sentence` one, which could never stand for a generated question again) or removes it. A rerun finds nothing to sort.

Review entries follow an item's facets (#282, FR-112). An item is reviewed on the facets its plugin's `reviewFacets(type, item)` returns for its merged data, so an edit can change them: a word whose written form becomes all kana loses its reading facet, and one that gains kanji gains it. After an item editor save, inside a pack import's transaction and inside a dataset import's, the API syncs the edited items' `item_progress` rows for every learner (`syncReviewFacets`). A facet the item lost has its row deleted with its answer counts (DR-03 exception), and its other facets keep their stage; `review_log` rows are never touched. The start-up backfill only adds missing facets, never deletes, so rolling back to a release without a facet keeps that facet's rows. A facet it gained joins at the item's current stage and due time (its lowest-stage facet's). This is the only progress write an import makes: rows are added or deleted, never restaged, and no XP is awarded. An item's identity is its stable key (DR-02), never its spelling: an override or a pack re-import that changes a word's written form or reading under the same key updates the same item, and its progress stays. A pack that changes the key itself makes a new item and archives the old one. A review session already open keeps an exercise for a facet removed since; answering it is accepted but counts for nothing (no stage, log or XP), so the session can finish.

A pin records the generated original it was made from (`exercises.original_payload`: the original's payload without its accept list; the type is the pin's, which never changes). Lesson and review building, and finding the stored exercise a new answer report is about, match a pin to its original on that record, not on the pin's live payload, so an author can edit a pin (fix its prompt, say) and the original still is not served next to it. When the generator's output changes (new prompt wording in the plugin, an item data override), the pin's recorded original is no longer generated: the pin then stays a candidate in its exercise type's slot in reviews and is served as a stored exercise in lessons, next to the changed generated exercise, until an author edits or removes it.

The item editor and the lesson editor mark a sentence pin as detached (#286) when its sentence is archived, or no longer uses the pin's item (it was retiled without it), so no generated exercise can stand for it; the author removes it. Reviews skip a detached pin, so an archived sentence is not asked; lessons still serve a lesson's stored pins. The check reads the recorded original's `sentenceId` and `itemId`, one query per editor load. No other exercise is marked. Stroke exercises are graded entirely in the browser by Hanzi Writer's stroke matcher, and the server records the reported result.

## 7. Progress logic

Scheduling, XP and streak rules are pure functions in `packages/core`, configured by data, and applied by the API inside database transactions.

**Daily caps and manual moves** (FR-115, FR-116, #78). The learner's `reviewCap` limits review sessions: a session serves no more items than the cap minus the items with a review_log row since local midnight (`users.time_zone`), and starting one at 0 left is a 409. The `newItemCap` is a notice only (owner decision on #78): `GET /reviews/summary` reports `newItemCapReached` when the items that first entered reviews today reach it, and `reviewFirst` when more than 150 items are due; the path shows both, and neither blocks a lesson (FR-168). `PATCH /items/:key/progress` with `reset` moves every facet of the item to stage 1, due after its interval, and `retire` to stage 8, in one transaction; each facet gets a review_log row with exercise type `manual_reset` or `manual_retire` and the stage before and after. Those rows are not answers: the review cap and the reviews-in-a-day achievement leave them out, and any new reader that counts answers must too (`MANUAL_LOG_TYPES`). An item whose last manual move was a retire from below stage 4 does not count toward the familiar-items achievements (owner decision on #78).

**SRS scheduler.** A `Scheduler` interface takes an item's current state and a review outcome and returns the next stage and due time. v1 ships `FixedLadderScheduler`, driven by the interval table in the Product Spec, stored as server configuration. The append-only `review_log` keeps enough history to switch to an adaptive scheduler such as FSRS later without losing data. Due items are found with one indexed query on `item_progress (user_id, due_at)`.

**XP and levels.** Every award is a row in `xp_events` with a reason code; amounts come from a rules table in `core`. `enrollments.total_xp` and `level` are kept per course, updated in the same transaction, and can be rebuilt from the ledger by an admin command. The streak, daily goal and weekly leaderboard sum XP across all of a learner's courses. An active booster multiplies each award: the service reads the learner's active booster inside the same transaction and stores base amount, multiplier and final amount, so totals stay auditable. Boosters are granted after a progress transaction by the same data-driven rules step that awards achievements, with triggers and durations in configuration.

**Streaks.** On each XP award the service sums the learner's XP for `local_date`. When it first reaches 10, the streak advances: if `last_active_date` was yesterday, add 1; if the gap is covered by held freezes, the learner is asked (`pendingFreezeSpend` in `GET /me/stats`) and a yes spends them through `POST /me/streak/freezes`; a no, or earning XP before answering, restarts at 1 and keeps the freezes. A job never spends freezes: it resets the streak of learners whose missed days exceed the freezes held, so the number shown is correct even for someone who has not opened the app.

**Leaderboard.** The live board is an aggregate over `xp_events` for the current week, filtered to learners who opted in, cached in memory for 30 seconds. A scheduled job at week end writes `weekly_results` and awards top-three badges.

**Achievements.** Definitions are data: a metric name and a threshold. After any progress transaction, the service recomputes only the metrics that transaction could have changed and inserts newly earned rows; the response includes them so the client can celebrate. Definitions are one language-neutral set: content metrics (items at Familiar or learned, sections completed, characters drawn) count within the language of the course the progress was made in and are earned once per language, with item roles (characters, words, grammar) mapped to item types by the language plugin; the others are earned once per account. Titles are translated on the client by achievement key.

**Notifications.** In-app only in v1: nudges, achievements and weekly results are read from their tables on app load. The design leaves a `notifications` channel abstraction so email or push can be added later.

## 8. API design

The web app uses only the public REST API under `/api/v1`, so a mobile client gets the same capabilities (PR-84).

**Conventions**

- JSON over HTTPS; request and response bodies validated by the shared Zod schemas.
- An OpenAPI document is generated from the routes and served at `/api/v1/openapi.json`; `packages/api-client` is generated from it.
- Auth by session token: `HttpOnly` cookie for browsers, `Authorization: Bearer` for other clients.
- Errors use one shape: `{ error: { code, message, details } }` with conventional HTTP status codes.
- Lists use cursor pagination. Timestamps are ISO 8601 in UTC.
- Writes that award progress accept an `Idempotency-Key` header, so a retried submit never double-counts.
- Breaking changes go to `/api/v2`; additive changes stay in v1.

**Resources**

| Area | Endpoints (prefix `/api/v1`) |
| --- | --- |
| Auth | `POST /auth/login`, `POST /auth/logout`, `POST /auth/accept-invite`, `POST /auth/change-password`, `POST /auth/password-reset`, `GET /me`, `PATCH /me`, `GET /me/sessions`, `DELETE /me/sessions/:id` |
| Courses | `GET /courses`, `POST /courses/:id/enroll`, `GET /courses/:id/path` (sections, units, lessons with the learner's state) |
| Lessons | `POST /lessons/:id/sessions` (start or resume), `PUT /lesson-sessions/:id/answers/:index` (keep one answer, FR-262), `POST /lesson-sessions/:id/complete`, `POST /units/:id/test-out` (start or resume a unit test-out), `POST /sections/:id/test-out` (the same for a section, FR-259), `PUT /test-out-sessions/:id/answers/:index` (keep one answer, FR-260), `POST /test-out-sessions/:id/complete`, `POST /units/:id/challenge` (start or resume a unit challenge) |
| Reviews | `GET /reviews/summary` (due now, forecast, daily caps, review-first flag), `POST /reviews/sessions`, `POST /review-sessions/:id/answers` |
| Library | `GET /items` (filter by type, level, stage, search), `GET /items/:key`, `PUT /items/:key/note`, `POST /items/:key/drill`, `PATCH /items/:key/progress`, `GET /topics` (the enrolled courses' topics with learned and total words), `GET /topics/:key` (its words with stages and whether a lesson teaches each), `POST /topics/:key/session` (start or resume a topic session), `GET /courses/:id/components`, `GET /courses/:id/components/:component` and `POST /courses/:id/components/:component/session` (study by component, FR-248), `GET /study-lists?courseId=`, `POST /study-lists`, `GET`, `PATCH` and `DELETE /study-lists/:id`, `PUT` and `DELETE /study-lists/:id/items/:itemKey`, `POST /study-lists/:id/practice` (the learner's own lists; another learner's is 404), `POST /define` (tap-to-define: a text's tiles in, each tile's item and the text's phrases out), `GET /stories` (the enrolled courses' stories in path order, each with level, beyond note, reading position, question count and credit), `GET /stories/:key` (the story's paragraphs of sentences with ids and tiles, plus the learner's stage 4+ items among its tiles for furigana), `PUT /stories/:key/progress` (keeps the furthest position read), `POST /stories/:key/session` (start or resume the story's question session) |
| Media | `GET /media/audio/:ownerType/:ownerId` (the uploaded or cached clip; generated on the first request), `GET /media/strokes/:itemKey` |
| Social | `GET /leaderboard`, `GET /users/:id/profile`, `PUT /follows/:userId`, `DELETE /follows/:userId`, `GET /friends`, `POST /nudges` |
| Profile | `GET /me/stats`, `GET /me/achievements`, `POST /me/achievements/seen`, `GET /me/export`, `DELETE /me` |
| Reports | `POST /answer-reports` |
| Admin | `/admin/users`, `/admin/invites`, `/admin/imports`, `GET /admin/activity`, `GET /admin/system` (version, storage, last backup), `POST /admin/backups` (a pg_dump into the dumps folder, in the worker) |
| Authoring | `/authoring/courses`, `/authoring/units`, `/authoring/lessons`, `/authoring/items`, `/authoring/exercises`, `/authoring/sentences`, `/authoring/word-lists`, `/authoring/audio`, `/authoring/reports`, `/authoring/pack/import`, `/authoring/pack/export` |
| Health | `GET /healthz` (no auth) |

Role checks are enforced per route group: `/admin` needs admin, `/authoring` needs admin as well; there is no separate author role.

## 9. Frontend design

The web app is a client-rendered React SPA organized by feature, with all state held in React's built-in useReducer and useContext.

| Concern | Approach |
| --- | --- |
| Routing | React Router with lazy-loaded route chunks: learn, review, library, social, profile, admin, authoring. Admin and authoring code never loads for learners |
| Server state | A handful of context providers (session, course path, review summary, stats, social), each a reducer filled by the generated API client. After a progress write, the response carries the updated summary data and the affected providers dispatch it, so nothing is refetched needlessly |
| Local state | Component state and reducers. The lesson player is one reducer-driven state machine (teaching, answering, feedback, retry, results) shared by lessons, reviews and drills |
| Exercise renderers | A registry maps exercise type id to a lazily loaded component with one contract: `payload` and the course's language `plugin` in, `onAnswer(response)` out |
| Styling and theming | Emotion (CSS-in-JS). Each theme is one typed object (colors, lesson-type colors, spacing, radii, type scale) with a light and a dark variant, supplied through Emotion's ThemeProvider; components read it in their style functions and share style objects from a common styles module |
| Motion and sound | A small animation library for transitions and confetti; short audio sprites for effects; both gated by settings and `prefers-reduced-motion` |
| Japanese text | One `<AnnotatedText>` component renders the stored tiles with `<ruby>` furigana from their stored readings according to the setting; every tile is a button (Enter or Space too) that opens a word card: the first tap on a text sends its tiles to `POST /define` once (kept for the page's life, never per tap), and a tile inside a phrase opens the phrase's card, which lists its words. Given the stored text, its punctuation is shown around the tiles. Text that is exactly one item (a headword, a teaching card's term or words, a library page's word list, a choice's options) is one tile linked to the item. One card is open at a time, and inside the lesson player it has no library link (leaving would abandon the session). An exercise's answer is tappable only after the exercise is answered, on the feedback line; free text without tiles (formation tables, fill-blank halves, UI prompts) is not tappable (owner decision on #76) |
| Input | A kana input component wraps a text field and applies the plugin's `convertInput` (wanakana for Japanese) without fighting a device IME |
| Layout | Mobile-first; bottom tab bar under 768 px, side rail above; lesson player is full screen at all sizes, with its action button at the bottom on phones and directly under the content from 768 px (IF-12) |
| PWA | Web app manifest and a service worker that caches the app shell and recently played audio; installable to the home screen. No offline study in v1 |
| Interface text | All strings through an i18n library with English as the only catalog for now |
| Accessibility | Semantic HTML, focus management in the player, keyboard shortcuts (1 to 4 to choose, Enter to check), ARIA live region for feedback |

**Stroke canvas.** One component wraps Hanzi Writer (MIT, bundled with the app) and serves animation, trace and memory modes. Its character data comes from `stroke_data` through a custom data loader calling `GET /media/strokes/:itemKey`, never from Hanzi Writer's default CDN or its bundled Make Me a Hanzi data. Animation, outline, hints and checking are Hanzi Writer's own: its matcher compares each drawn stroke with the expected median on position, direction, shape (Fréchet distance) and length ratio, which also rejects squiggly strokes. Leniency is configuration, starting at Hanzi Writer's default of 1 and confirmed against the owner's recordings on issue #2. Trace mode shows the outline and the next stroke as a guide; memory mode hides the outline and shows the hint after 2 misses (`showHintAfterMisses: 2`). Hanzi Writer renders into the DOM, so it lives only in the web app's drawing exercise renderers; colours are passed from the Emotion theme. It listens to mouse and touch events, and stylus input arrives as touch.

**Path to mobile.** A future React Native or Capacitor app reuses `packages/core`, the language plugins and `packages/api-client` unchanged; only screens and the stroke canvas need native versions.

## 10. Content pipeline

Imports are repeatable background jobs that fill the `items`, `sentences` and `stroke_data` tables from open datasets; hand-authored content and overrides are never overwritten.

| Step | Source | Result |
| --- | --- | --- |
| 1. Kanji | KANJIDIC2 | One `items` row per kanji in scope, with meanings, readings, stroke count, radical |
| 2. Levels | JLPT Resources lists (tanos.co.uk, CC BY), from a parsed copy committed in `packages/importers` (the site no longer resolves), plus the per-level supplementary words | `level_code` set on kanji and words; levels above the configured ceiling (N3 for now) are skipped; raising it to N2 or N1 is a setting, not a code change |
| 3. Vocabulary | JMdict, filtered to the level lists and supplementary words | Word items with reading, meanings, part of speech; `item_links` to their kanji |
| 4. Strokes | KanjiVG | `stroke_data` for every kanji and kana, converted to Hanzi Writer data: a fixed-width ribbon outline around each KanjiVG centreline plus its median, in Hanzi Writer's 1024-unit y-up space |
| 5. Sentences | Tatoeba Japanese-English pairs, with Tatoeba's user languages export | Filtered, segmented into tiles, grammar level recorded and stored with attribution, flagged "unreviewed" (see the sentence rules below) |
| 6. Course pack | `content/ja-en` | Sections, units, lessons, grammar points, curated sentences, word lists, overrides |

On an empty database a structure-only pack import (course, sections, blocked and supplementary words) runs before step 1, because the dataset imports need the course and supplementary words while the pack's lessons, tiles and overrides need the dataset items. The full pack import then runs before Tatoeba, which detects the pack's grammar points (packages/importers/README.md has the commands).

**Import rules**

- Each importer is idempotent, keyed by the item's stable key, and records an `import_runs` row with counts of added, updated and skipped rows.
- Imported values go in `items.data`; author edits go in `items.overrides` and win when the item is read.
- A pack import replaces an item's overrides with the pack's, except its stored `alsoAccepted` entries (FR-229, #303): each one the pack's merged item lacks is kept, unless the new data rejects it (it is now taught). Export writes them, so they survive a move between servers. An entry deleted from the pack file survives while the server has it; the item editor removes it.
- Dataset files are downloaded by a script into a local folder, not committed; the dataset version and licence are recorded with each run and shown on the About page. The exception is the level lists: their source site is offline, so a parsed copy is committed with its credit and the importer makes no request for them.

**Sentence rules** (Tatoeba, from the sentence-quality spike)

- Keep a Japanese sentence only if it has a direct English translation (the lowest-id one is used; the others' ids are kept for the author), contains no Latin letters, is at most 15 characters excluding spaces and punctuation, and its owner declares native Japanese in Tatoeba's user languages export (this also drops ownerless sentences).
- The import run's summary counts what each filter dropped under the first one a sentence fails (`dropped`), counts what each filter alone dropped, with examples (`droppedAlone`: what relaxing only that one would add), and ranks the 100 words on no list that keep the most sentences out (`blockingWords`: `alone` is what adding just that word would import). Seed the supplementary list (FR-234) from that ranking.
- Coverage: every content word, by base form, is at or below the sentence's level in the level lists or the supplementary words; particles, auxiliaries, numbers, counters and person and place names are exempt.
- Blocklist: a sentence containing a word on the language's blocklist is skipped. The same check reports blocked words in authored sentences and exercises in the pack lint and the editors.
- Segmentation: each kept sentence is split into tiles by the segmentation path in section 4 (the plugin's declared analyzer, then the plugin's `segment`), storing surface, base form and reading per tile. For Japanese the `kuromoji-ipadic` adapter (kuromoji 0.1.2) runs in `packages/importers` and the merge rules R0 to R10 and a small idiom split list run in `packages/lang-ja`; the spike's `rules.ts` (ported into the plugin) and `gold.tsv` are the starting code and test fixtures. Expect authors to adjust about 1 in 8 N5 sentences.
- Grammar level: grammar points are detected by the plugin's `detectGrammar` from each point's detection patterns over the analyzer's tokens, and the sentence's `grammar_level_code` is the highest level among them. No sentence is dropped or flagged for its grammar. A sentence whose `grammar_level_code` is above its `vocab_level_code` (set by the coverage check) is challenging: normal lessons skip it, the unit challenge of its vocabulary level uses it when its grammar is exactly one level up, and once the course reaches its grammar level it is an ordinary sentence there. Authors see the grammar level and challenge status in the sentence editor and can override the status (`challenge_override`). Only points present in the course are detected, so higher-level points can be added as stubs to make detection complete.
- Imported sentences start "unreviewed". Tiles an author has edited or reviewed, and authored sentences, are never overwritten on re-import.
- Each sentence and its translation store source id, owner (or none, shown as "Tatoeba contributors"), source URL, licence, dataset version and an edited flag; wherever an imported sentence is shown, a small credit links to its Tatoeba page.

**Audio generation.** A `TtsProvider` interface (`synthesize({ text, reading, voice, language, speed })` returning WAV bytes, where `language` is the plugin's `ttsVoice.providerLanguage`) hides the engine; the Kokoro adapter calls Kokoro-FastAPI's `POST /v1/audio/speech` over the internal network with `voice: jf_alpha`, `lang_code: j` and the kana reading as input, because Kokoro misreads kanji when sent the written form. An item's reading is the plugin's `itemReading` (for Japanese, a word's kana reading or a kana's character); a sentence's reading is the plugin's `readingOf` its tiles (for Japanese, the tile readings joined). Clips are generated on request: when the client asks for the audio of a word or sentence, the API returns the uploaded or cached clip if its `text_hash` matches the current reading; otherwise it calls the provider (one generation per clip at a time; concurrent requests wait for it), trims leading and trailing silence, converts to mono Opus at about 24 kbps (roughly 3 kB per second of speech; an MP3 copy is made only if device testing shows a browser needs it), stores the file on the media volume, writes `audio_assets` and returns it. Kokoro took 0.2 to 0.4 s per clip at 4 vCPU, so the first play waits under a second and later plays are instant (#454: 0.5 to 0.7 s measured per new clip at 4 vCPU; the very first request after a start only about 0.15 s more). To hide that wait (FR-139), the API runs one throwaway synthesis per voice when it starts, retrying while the engine is still loading, and the lesson player fetches the clips of the next few cards and exercises one at a time. There is no bulk pre-generation job. Uploaded recordings take priority over generated clips; an upload is recorded with the hash of the reading it was made for, so after the reading changes the generated clip plays until a new recording is uploaded. Clip responses carry an ETag (from the file path and text_hash) with `Cache-Control: private, no-cache`: the browser keeps the clip and revalidates it on each play, getting a 304 when nothing changed, so a new upload or reading is heard at once although the URL stays the same. The slow button plays the same clip at `playbackRate` 0.5 (FR-133). In the web app, one speak() helper plays the server's clip; when the server cannot provide one (engine stopped or failing, or before audio generation exists in M1 and M2), it uses the browser's speechSynthesis with a voice matching the course language, passing the kana reading; if the device has no such voice, speaker buttons without a server clip are hidden. The speaker shown with an answer after feedback plays the clip the exercise names (`answerClip`, beside the payload: the item or sentence whose clip says exactly that answer, set by generators only, so authored exercises, pins and packs never carry a database id; #276), else the device voice. Skipping (FR-134, FR-135, #68): on a device without a voice the player requests each listening exercise's clip, and skips a listening exercise (EX-07, EX-08) when it comes up if its clip did not load, or within 15 minutes of the learner pressing "can't listen now" (kept in the browser's local storage). A voice that loads after the lesson starts still plays the listening exercises after it. A skipped exercise counts as presented and sends a skip marker (`{ "skipped": true }`) in place of its response: a lesson, test-out or challenge completion leaves it out of the accuracy (no answers at all is 0%), and a review answer saves it as skipped, with no review_log row, so the item moves on its other facets (listening facets come first among an item's review exercises). A listening lesson has no new items and no teaching cards; its exercises are generated from the items taught so far, the most recent first.

## 11. Authentication and security

The app is internet-facing but invite-only, so the design aims at keeping strangers out and limiting damage if one account is compromised (PR-86).

| Concern | Design |
| --- | --- |
| Passwords | Hashed with Argon2id; minimum 10 characters; checked against a small list of common passwords |
| Sessions | Random 256-bit token, stored hashed; 30-day sliding expiry; listed and revocable from the profile; all sessions revoked on password change |
| Cookies | `HttpOnly`, `Secure`, `SameSite=Lax`; state-changing requests also require a matching `Origin` header |
| Invites and resets | Single-use random tokens, stored hashed, with expiry. An admin-set temporary password sets must_change_password, so the next sign-in can do nothing but choose a new password; it expires after 7 days |
| Brute force | Rate limits per IP and per username on login, invite and reset routes; progressive delay after failures is deferred to the backlog (PRD section 7) |
| Authorization | Role checked per route group; every progress query is scoped by the session's user id in the service layer |
| Input | All bodies and queries validated by Zod; Markdown from authors is rendered through a sanitizer |
| Headers | Strict Content Security Policy, HSTS, no-sniff and frame-deny set by the API |
| Uploads | Audio only, size-capped, type-checked, stored outside the web root under generated names. `PUT /authoring/audio/:ownerType/:ownerId` takes the raw file as the body with an audio type (Ogg, Opus, MP3, WAV, WebM, M4A, FLAC), at most 5 MB. The leading bytes must name one of those containers, and ffmpeg is told which demuxer to use and may only read the file, so a playlist posing as audio is never followed. ffprobe must find an audio stream of at most 30 s. The file is then transcoded to the same mono Opus as generated clips; only that output is stored, as `audio/<owner type>/<id>-uploaded-<random>.opus` on the media volume, which Backrest backs up with the dumps |
| Secrets | Supplied by environment file on the server, never committed |
| Network | Only the app's HTTP port is published, for Nginx Proxy Manager to reach; the database and TTS engine are on an internal Docker network |
| Privacy | Email used only for invites and password resets; no analytics or third-party requests from the client; export and delete endpoints for each learner |
| Updates | Dependency audit in CI; base images rebuilt monthly |

Public registration does not exist as a route; without a valid invite token there is no way to create an account.

**Dependency audit.** CI runs `npm audit` on every push, report only: it never fails the build. Findings are triaged by hand; each one that stays is listed below with its reason, exposure and a date to look again. State on 2026-11-21 (#119): `npm audit` reports 3 moderate, 0 high, 0 critical, all three in runtime dependencies (`npm audit --omit=dev` gives the same 3); dev-only tooling reports none.

| Finding | Reason it stays | Exposure | Review by |
| --- | --- | --- | --- |
| `glob` 13.0.x (GHSA-3g3m-2fjr-6pw4, AbortSignal bypass) and `minimatch` (GHSA-g3hv-75wg-m249, globparts DoS), both moderate, pulled in by `node-pg-migrate` 9.0.0, which pins `glob ~13.0.0`; `npm audit` also flags `node-pg-migrate` itself for them | No fixed `node-pg-migrate` release exists (9.0.0 is the latest; npm's suggested "fix" is a downgrade to 7.6.1). Forcing `glob` 14 with an override would run it under a major version `node-pg-migrate` is not tested with | Our migration runner (`apps/api/src/db/migrate.ts`) does not set `useGlob`, so `node-pg-migrate` lists the fixed migrations directory with `readdir` and never calls `glob`. Only the developer CLI (`npm run migrate:create`) would, and only for a directory pattern containing `*`. No user input reaches either | 2027-02-21, or as soon as a `node-pg-migrate` release moves to a fixed `glob` |

## 12. Deployment and operations

The whole app runs from one Compose file in a Proxmox LXC (nesting enabled so Docker can run), started with `docker compose up -d` (PR-85).

| Service | Image | Role |
| --- | --- | --- |
| `app` | Built from this repo | API server; serves the built web app; runs migrations on start |
| `worker` | Same image, different command | Background jobs and scheduled tasks |
| `db` | Official PostgreSQL | Data, on a named volume |
| `tts` | Kokoro-FastAPI CPU image, pinned by version | Generates clips on request; internal network only, no published port; `OMP_NUM_THREADS` set to the LXC's vCPU count; about 1.35 GB RAM; if it is stopped, study continues with device voices |
| `backup` | Small cron image | Nightly `pg_dump` into a dumps folder that Backrest backs up, keeping 14 days locally |

**Exposure.** Nginx Proxy Manager is the only way in from the internet: add a proxy host that points at the `app` port on the LXC, with its certificate and forced HTTPS. The app bundles no proxy of its own. The app only needs to know its public URL and to trust the proxy's forwarded headers.

**Sizing.** 2 vCPU, 4 GB RAM and 10 GB disk are ample for 50 accounts with the TTS engine running (it holds about 1.35 GB); 4 vCPU keep first-play generation under a second. At that bitrate, audio for the full N3 course is about 22 MB, well under 1 GB. The media folder is one path in the environment file, so it can sit on the large HDD mount while the database stays on the faster disk.

**Operations**

- Configuration through one `.env` file: public URL, database password, session secret, SMTP settings, time zone for the weekly rollover.
- `GET /healthz` for the proxy or an uptime monitor; structured JSON logs to stdout.
- Backups have two layers: Proxmox Backup Server backs up the whole LXC, and Backrest (restic) backs up the database dumps folder and the media volume on its schedule. A restore script and a tested restore from the Backrest copy are part of the v1 checklist.
- Upgrades: pull the new image and restart; migrations are forward-only and run automatically. The first admin account is created by a one-time CLI command.
- Release images are built by CI and tagged by version, so the server can pin and roll back.

## 13. Testing

Tests concentrate where mistakes hurt learners most: answer checking, scheduling and progress writes.

| Layer | Tool | Covers |
| --- | --- | --- |
| Unit | Jest (with ts-jest) | `core` rules (scheduler, XP, streak edge cases across time zones and freezes), language plugins (table-driven answer-checking cases, romaji conversion, reading stored tiles, merge rules and grammar detection over recorded analyzer tokens) and the segmentation path in `packages/importers` (kuromoji plus the plugin's rules against the word-boundary spike's `gold.tsv`, grammar detection against the sentence spike's sample) |
| API integration | Jest against a real PostgreSQL in a container | Each route group; the lesson-complete and review-answer transactions; idempotency; role checks |
| Component | Testing Library | Each exercise renderer and the lesson player state machine |
| End to end | Playwright | Accept invite, finish a lesson, do reviews, draw a kanji, see the leaderboard, author and publish a lesson |
| Content lint | Custom CLI in CI | Pack validity: schemas, every exercise uses only items taught so far, every character has strokes, every word and sentence has a kana reading (so audio can be generated) or an uploaded clip (counted only when lint runs with a database), no blocked words, no broken links |
| Stroke matching | Recorded stroke fixtures | Hanzi Writer's matcher, at the configured leniency and with our converted KanjiVG data, over the spike's synthetic fixtures and the owner's recorded attempts, so leniency changes cause no regressions |

CI runs lint, type check, unit and integration tests and the content lint on every push and pull request. The end-to-end suite runs once per change in its own job, skipped when a change touches only documentation (`docs/` and Markdown files); a release image is built only after both jobs pass on the version tag.

## 14. Spikes and open questions

Four short experiments ran during M0. The owner decided their outcomes on 2026-11-11, and this document reflects them.

| Spike | Question | Outcome |
| --- | --- | --- |
| [TTS engine](spikes/tts.md) (#1) | Which self-hosted engine gives acceptable Japanese on this server? Candidates: Kokoro and VOICEVOX; also the built-in device voices | Kokoro (Kokoro-FastAPI), voice `jf_alpha`, always sent the kana reading; VOICEVOX dropped. Clips are generated on first play (0.2 to 0.4 s at 4 vCPU) and cached; no bulk job. About 1.35 GB RAM, `OMP_NUM_THREADS` = vCPU count. Device voices only as fallback; phone testing deferred |
| [Stroke matching](spikes/stroke-matching.md) (#2) | Is the simple resample-and-compare matcher forgiving enough on a phone? Compare with Hanzi Writer fed Japanese stroke data | Adopt Hanzi Writer (MIT) for animation, checking and hints, fed KanjiVG converted at import to its format; its bundled data is not used. Leniency configurable, starting at 1, confirmed with the owner's recordings. Trace and memory modes both in v1 |
| [Sentence quality](spikes/sentence-quality.md) (#3) | How many Tatoeba sentences survive the "only taught words, short enough" filter per level, and how good are they? | High yield (about 14,600 N5 sentences covering 95% of N5 words). Commit a parsed copy of the tanos lists; add per-level supplementary words; keep the native-owner filter, coverage filter and 15-character limit; automatic grammar-level check; per-language word blocklist; per-sentence attribution |
| [Word boundaries](spikes/word-boundaries.md) (#4) | Is a morphological analyzer (for example kuromoji) good enough to pre-tokenize imported sentences for author review? | Yes: kuromoji plus merge rules, 95 of 100 sample sentences exact. kuromoji runs only in Node (a generic adapter in `packages/importers`, at import and on editor save) and the merge rules live in `packages/lang-ja`; tiles with base form and reading are stored with sentences and authored exercise answers; `tokenize` reads them; authored boundaries win; imported sentences start unreviewed |

**Open questions**

- [ ] Reverse proxy: decided, the existing Nginx Proxy Manager; no bundled proxy.
- [ ] Email: decided, assume SMTP is available at release. No provider is chosen yet, so SMTP settings may stay empty: until then invite links are copied and sent by hand, and password resets use the admin temporary password.
- [ ] Backups: decided, Proxmox Backup Server for the LXC and Backrest (restic) for dumps and media.
- [ ] Host: decided, an LXC.
