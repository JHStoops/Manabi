# v1.0 acceptance

The checklist of SRS section 7, with the evidence for each item and what is left (issue #95). "Automated" means that the tests named here run on every pull request, so a green run on the release commit is the evidence. An item is done when its last column is empty.

| # | Item | Automated evidence | Left to do by hand |
| --- | --- | --- | --- |
| 1 | Fresh deployment on the home server from the published images, with only the environment file edited | None | The drill in #88, following `deploy/README.md` |
| 2 | An invited learner on a phone completes the first kana lesson within 5 minutes of opening the link | `firstLesson.spec.ts` does it at phone size in under a minute, by script | The new learner trial in [device-check.md](device-check.md) (#87) |
| 3 | The kana section and all N5, N4, N3, N2 and N1 units are published, with stroke data for every character and audio for every item | The content checks (`content` lint in CI) pass for Kana (10 units), N5 (42), N4 (40), N3 (80), N2 (80) and N1 (114) | On the server, after the last import: open a few kanji and words of each level and check strokes and audio |
| 3b | All A1 to C2 units of the Spanish course are published, with audio for every item | The content checks (`content` lint in CI) pass for A1 (64 units), A2 (70), B1 (51), B2 (38), C1 (30), C2 (60) | The tasks in #542; on the server, after the last import: open a few words of each level and check audio |
| 3c | All A1 to C2 units of the Russian course are published, with audio for every item | None yet: the course is being built (#562 to #573) | Everything |
| 4 | A learner can complete a vocabulary, kanji, grammar and listening lesson and a unit review | `completion.test.ts`, `kanji.test.ts`, `grammar.test.ts`, `listening.test.ts` through the API; `firstLesson.spec.ts` and `drawing.spec.ts` in a browser, for kana and kanji lessons | Play one of each on the server |
| 5 | Items from completed lessons come due and move through stages as specified | `twoWeeks.test.ts` compares every word's stage and due time with the Product Spec each day; `review.spec.ts` in a browser | |
| 6 | Drawing a kanji from memory works with finger and mouse | `drawing.spec.ts`, with a mouse and with simulated touch | A real finger, in [device-check.md](device-check.md) (#87) |
| 7 | Streak, freeze, level, achievements and the weekly leaderboard behave as specified across a simulated two-week period | `twoWeeks.test.ts` | |
| 8 | A stub second-language pack and plugin load and run a lesson with no change to core, API or web code | `secondLanguage.spec.ts` | |
| 9 | A restore from last night's backup reproduces all learner progress | None | The drill in #88 |
| 10 | No requirement marked M0 to M3 is failing its automated tests | The CI run on the release commit | Link that run here |

## The simulated two weeks

`apps/api/src/acceptance/twoWeeks.test.ts` runs the real API and the hourly jobs against a database whose clock the test sets, from a Monday to the Sunday two weeks later. Its expected values come from the Product Spec (sections 7 and 9).

| Learner | What they do | What it shows |
| --- | --- | --- |
| Aiko | A lesson and all reviews every day | Streak of 14, a freeze on days 7 and 14, boosters, the achievements for a perfect lesson, 7 days, a section and a level, each celebrated once |
| Ben | Misses day 8 holding a freeze | Is asked on day 9, spends it and keeps the streak |
| Chika, in Tokyo | Misses days 4 and 5 without a freeze; gets a word wrong on day 7 | The streak resets without asking; the word drops a stage and comes back sooner |
| Dai | Studies once, off the leaderboard | Never listed, no badge |

Each day it also compares the board's ranks and XP with what the learners earned, and at the end the badges of both weeks, total XP and levels.

It does not cover streaks of 30 days or more, or level 3 and up; unit tests do (`streak.test.ts`, `xp.test.ts`, `achievements.test.ts`).
