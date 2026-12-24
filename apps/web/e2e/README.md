# Core flows covered by Playwright (#431)

The suite runs before every push, so the list stays short. Each flow has one spec; every spec runs
on desktop and mobile, side by side, so a spec makes its own learner and never relies on another
spec's. These replace manual click-through checks of new screens.

| Spec                       | Flow                                                                    | Why                                                           |
| -------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------- |
| `auth.setup.ts`            | Admin signs in                                                          | The only UI sign-in (NFR-12); all specs reuse its state       |
| `smoke.spec.ts`            | App shell, tabs, keyboard, own origin                                   | NFR-60, IF-03                                                 |
| `firstLesson.spec.ts`      | Invite to first lesson in under a minute                                | NFR-32, v1.0 checklist                                        |
| `testOutResume.spec.ts`    | A refresh in a test-out keeps the answers                               | FR-260 (#456): the server and player must agree               |
| `review.spec.ts`           | Items come due and move up a stage                                      | v1.0 checklist                                                |
| `drawing.spec.ts`          | Draw a kanji with mouse and finger                                      | v1.0 checklist                                                |
| `leaderboard.spec.ts`      | Weekly XP, opt-out                                                      | v1.0 checklist                                                |
| `authorAndPublish.spec.ts` | Author and publish content                                              | v1.0 checklist                                                |
| `secondLanguage.spec.ts`   | Stub second language runs a lesson                                      | v1.0 checklist                                                |
| `access.spec.ts`           | Invite works once, learner has no admin area, sign out ends the session | FR-001, FR-004, FR-006: the access rules every flow relies on |

Not covered here, on purpose: vocabulary, grammar and listening lessons (the fixture pack has
none; API tests cover them), streak freezes over two weeks (needs date travel; unit tests cover
the rules), backup restore (operational drill).

Run time of the full suite (`npm run e2e --workspace @manabi/web`), build included: 1m50s on 4 cores, one
test per core.
