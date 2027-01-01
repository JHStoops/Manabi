# Changelog

What changed in each version of Manabi, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). Until 1.0, any version may contain breaking changes.

Add changes under "Unreleased" as they are made. [Releasing a version](README.md#releasing-a-version) turns that section into the new version's.

## [Unreleased]

## [0.10.0] - 2027-01-01

### Added

- **Word bank by default:** typed sentences open as a word bank at every screen width, with 2 to 4 wrong words from the lesson. "Type instead" switches to typing (#643).
- **A word page for every dictionary word:** words outside the course get a view-only page with meanings, readings, examples and speech (#648).
- **Russian handwriting:** print letter tracing in the early alphabet lessons and the Library, and an optional cursive module in the Library (#645). Strokes are traced from the Andika and Bad Script fonts (SIL Open Font License).
- **Study by topic and Stories** for Spanish and Russian (#644).
- **Add a course** at the end of the course selector (#638).
- Speech buttons on every dictionary result, in the word card and beside the word on its page (#647, #649, #650).
- Admin: supplementary words come 20 to a page, and the audio files count shows the storage used (#642).

### Changed

- The reviews due count, forecast and session cover only the selected course. Each course keeps its own open review session (#639).
- Example credits sit behind an info button on each example card (#649).
- Adding a word to a list shows a snackbar for 8 seconds (#649).
- The word card opens next to the tapped word and follows it (#650).
- Adjacent tappable words have separate underlines (#637).
- The mobile course selector shows the flag and language, as on desktop (#641).
- The dictionary no longer labels words "Not on the course's list", and the word page's back link returns to the search (#647).
- The available-courses list at the bottom of the Learn page is gone (#638).

### Fixed

- Each account can make at most 60 new speech clips a minute; stored clips are not limited (#658).
- Space below "Export my progress" (#641).
- The speech warm-up at start-up says a Russian word to Silero, which reads only Cyrillic, instead of logging a false warning.

### Upgrading

- Docker Compose: run `docker compose pull && docker compose build silero && docker compose up -d`. Three migrations run at start-up.
- Re-import the es-en and ru-en packs (`pack import`) for their topics and stories. The import now covers about 300 more words per course and resets item editor edits to them, so export the packs first if you edited any.

## [0.9.1] - 2026-12-30

### Added

- **Russian voices:** Silero 5.6 speaks the Russian course, following its stress marks, in five voices. It is built on the server the first time (`deploy/silero`).
- **More voices:** each new clip gets one of its language's voices at random and keeps it: Japanese `jf_alpha` and `jf_tebukuro`, Spanish `ef_dora`, `em_alex` and `em_santa`.
- `DISABLED_LANGUAGES` in `.env` switches languages off to save memory: their courses are hidden, their speech engine loads nothing for them, and their data is kept. See "Languages and memory" in `deploy/README.md`.

### Changed

- The Proxmox script now makes a 6 GB LXC by default, and installs and updates Silero.

### Upgrading

- Docker Compose: run `docker compose pull && docker compose build db silero && docker compose up -d`. Building Silero downloads about 2 GB once.

## [0.9.0] - 2026-12-24

### Added

- **Japanese course from N5 to N1:** the N4, N3, N2 and N1 levels, N5 reorganized into three sections with a review in every unit, and an example sentence for nearly every word.
- **Spanish course from A1 to C2,** with its own dictionary, conjugation, grammar and Latin American pronunciation.
- **Russian course from A1 to C2,** with its own dictionary, stress marks and practice modes.
- A Dictionary page that searches the full Japanese dictionary, and each kanji's words from it.
- Lessons played in rounds, testing out of a whole section, and lessons, practice and test-outs that resume after a refresh.
- Practice modes for common sayings, Russian word emphasis, and listening to and typing numbers, prices, times and dates.
- A language selector with flags, and achievement badges for N2 and N1.
- A Proxmox script that installs Manabi in an LXC without Docker, and an `update` command for it.
- This changelog.

### Changed

- Redesigned interface that meets WCAG 2.2 AA.
- The path shows one section at a time, and authoring shows one page per course level.
- Faster pages, sessions and first audio playback, and a smaller first load.
- The slow button plays at half speed. Match pairs speaks each word you tap, and a word's reading and meaning open in a popover.
- Merging a new version number to `main` now releases it; pushing a tag no longer does.

### Fixed

- Sentences that the Tatoeba import dropped are reported and recovered.
- The Docker update steps now pull the new image, which `MANABI_VERSION=latest` needs.

### Removed

- The `LEVEL_CEILING` setting. An old `.env` that still has it is ignored.

### Security

- Length limits on everything a learner can send, and a two-minute limit on requests.
- The Docker containers run with fewer privileges.
- Dependency updates for known vulnerabilities.

### Upgrading

- Take the new `docker-compose.yml` along with the new image.
- The new courses, levels and dictionary are not imported by the upgrade. Download the datasets again, then run the imports under [Datasets](deploy/README.md#datasets). An import keeps learners' progress but can replace course edits made on your server, so export the course first if you made any.

## [0.8.0] - 2026-12-13

### Added

- **The complete N5 course:** units 3 to 42 with lessons, grammar pages and exercises.
- Practice modes: vocabulary by topic, kanji by component, characters, counters, numbers, prices, times and dates, conjugation, loanwords, and listening only.
- Particle grammar lessons, and short stories for reading practice.
- Custom study lists, a vocabulary list, and private notes on items.
- Daily caps on new items and reviews, and resetting or retiring an item.
- Progress export and account deletion.
- Admin pages for activity and system status, with backup on request.
- An About page with the dataset licences.
- An authoring guide for course content.

### Changed

- Romaji becomes kana as you type; capitals make katakana.
- One shared set of buttons and form fields, and icons in the navigation.

### Fixed

- Many fixes to kana input and checking, review counts, XP, the weekly leaderboard, loading and error states, and saving in the editors.

### Removed

- The unused `SESSION_SECRET` setting.

### Security

- Invite and password reset links keep their token out of server logs.
- SMTP requires TLS when it signs in, and failed emails no longer log the recipient's address.
- Learners can no longer reach clips of draft courses and archived items.

## [0.7.0] - 2026-12-02

### Added

- Practice drills on any item.
- Tap any word or phrase to see its definition.
- Generated audio for kana and for answers.

### Changed

- Gentler sounds for correct, wrong and complete.
- Achievements are earned separately for each language.

### Removed

- Recorded audio in content packs. Recordings are uploaded on the server instead.

## [0.6.0] - 2026-11-29

### Added

- Achievements, and XP boosters with a countdown.
- Listening lessons, listen-and-choose and dictation exercises, and a "can't listen now" skip.
- Audio throughout the app with slow playback, and uploads of authors' own recordings.
- Word reading exercises and reviews.
- Refresher cards for earlier items, and optional unit challenges with harder sentences.
- A Library landing page and a page for each kana.
- "Also accepted" answers on items.

### Changed

- Editing a word updates its review entries.

### Fixed

- Accepted answers are kept when a content pack is imported again.

## [0.5.1] - 2026-11-27

### Fixed

- An outdated end-to-end test that had stopped the 0.5.0 release. This is the first published version with the changes listed under 0.5.0.

## [0.5.0] - 2026-11-27

Tagged, but no image was published. Use 0.5.1.

### Added

- Kanji lessons and the kanji library grid.
- Answer reports: learners send them from the feedback, and authors resolve them.

### Changed

- A more polished interface with theme palettes and a layout that adapts to the screen.

## [0.4.0] - 2026-11-26

### Added

- **Spaced-repetition reviews:** the review schedule, the Review tab, review sessions and stage rings.
- Kanji writing: tracing strokes and drawing from memory, with a setting to turn drawing off.
- Audio generated by Kokoro on first play, then cached.
- The Library: search, and pages for words, kanji and grammar points.
- Grammar lessons, and fill-the-blank, reorder, reading-in-context and conjugation exercises.
- Friends, profiles, nudges and a weekly leaderboard.
- Testing out of a unit.
- Authoring: editors for the course tree, lessons, items, grammar points and sentences, with draft and publish.
- Furigana, and settings for theme, color mode, sound and motion.
- Installing the web app on a phone or computer.

## [0.3.0] - 2026-11-24

### Added

- Speaker buttons that use the device's voice.
- The profile and settings screen.
- Lesson introductions and teaching cards.
- Joining a first course from the Learn tab.

### Changed

- Lessons mix their exercise types.
- The time zone follows the device.

### Fixed

- Signing in through the development proxy.

## [0.2.0] - 2026-11-24

### Added

- **The first playable lessons:** the Learn tab's path, the lesson player with feedback and retries, and the kana section of the Japanese course.
- Choice, match pairs, word-bank and typed-answer exercises.
- Japanese answer checking, and typing kana with romaji.
- XP, levels, daily goals, streaks and streak freezes.
- A content pack checker.

### Fixed

- The Tatoeba download works in the Docker image.

## [0.1.0] - 2026-11-22

### Added

- Accounts: sign-in, invites, password resets, and the admin and learner roles.
- An admin console for users, invites and imports.
- Imports from KANJIDIC2, JMdict, KanjiVG, Tatoeba and the JLPT level lists.
- Content packs with import and export, and language plugins.
- The web app shell and the course path API.
- Docker Compose deployment with a public image, nightly database backups and automatic migrations.

[Unreleased]: https://github.com/JHStoops/Manabi/compare/v0.10.0...HEAD
[0.10.0]: https://github.com/JHStoops/Manabi/compare/v0.9.1...v0.10.0
[0.9.1]: https://github.com/JHStoops/Manabi/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/JHStoops/Manabi/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/JHStoops/Manabi/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/JHStoops/Manabi/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/JHStoops/Manabi/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/JHStoops/Manabi/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/JHStoops/Manabi/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/JHStoops/Manabi/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/JHStoops/Manabi/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/JHStoops/Manabi/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/JHStoops/Manabi/releases/tag/v0.1.0
