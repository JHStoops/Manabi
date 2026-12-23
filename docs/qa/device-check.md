# Device and accessibility check

What to check by hand before v1.0 (issue #87; SRS section 7, "Manual check on real devices"). The automated part runs on every pull request, so this list holds only what a script cannot judge.

## Already automated

- `apps/web/e2e/accessibility.spec.ts` runs [axe](https://github.com/dequelabs/axe-core) on the main screens, the lesson player and the admin screens, at desktop and phone size, and fails on any finding. It checks four screens in all five themes, light and dark, that each screen has its own title, that following a link moves the focus and says the new screen's name, and that the learner's screens fit 320 px (NFR-30).
- `contrast.test.ts` and `themes.test.ts` check every theme's color pairs (NFR-30).
- `smoke.spec.ts` checks the size of the tabs and their keyboard order (IF-03).
- `drawing.spec.ts` draws kanji with a mouse and with touch in Chromium (FR-072).

These run in Chromium only, without a screen reader, real fingers or real speakers.

## Browsers and devices

NFR-40: the current and the previous major version of each. Write the version tested; leave a cell empty when it was not tested, and add a line under "Problems found" for anything that fails.

| Check | Chrome, desktop | Edge, desktop | Firefox, desktop | Safari, Mac | Chrome, Android | Safari, iPhone or iPad |
| --- | --- | --- | --- | --- | --- | --- |
| Current version tested | | | | | | |
| Previous version tested | | | | | | |
| 1. Sign in, open a lesson, finish it | | | | | | |
| 2. Draw a kanji by tracing and from memory | | | | | | |
| 3. Drawing keeps up with the finger, mouse or stylus (NFR-05) | | | | | | |
| 4. The page does not scroll or zoom while drawing | | | | | | |
| 5. Word and sentence audio plays, normal and slow | | | | | | |
| 6. A listening exercise plays; "can't listen now" skips it | | | | | | |
| 7. Type an answer with a Japanese keyboard; Enter confirms the text first | | | | | | |
| 8. Refresh in the middle of a lesson; it goes on after the last answer | | | | | | |
| 9. Every theme, light and dark, looks right on Learn and in a lesson | | | | | | |
| 10. Add to home screen, then open from there | | | | | | |

## Keyboard and screen reader

Once on a desktop, without touching the mouse:

- [ ] Tab reaches every control in a sensible order, and the focused control is always visible.
- [ ] A lesson can be finished with the keyboard alone: number keys choose, Enter checks and continues; "Can't draw now" passes a drawing exercise.
- [ ] With the number keys turned off in the profile, they do nothing in a lesson.
- [ ] In a high-contrast mode (Windows contrast themes, or forced colors in the browser's developer tools), what is chosen, where the focus is and every button are plain to see.
- [ ] Menus and dialogs (course selector, word card, add to list, achievements) close with Escape and give the focus back.
- [ ] With text at 200% zoom nothing is cut off or overlaps.

Once with a screen reader (VoiceOver on an iPhone or a Mac, TalkBack on Android, or NVDA on Windows):

- [ ] The Learn path reads each lesson's name and state.
- [ ] An exercise reads its question and options, and the result after Check is read out.
- [ ] Following a link reads the new screen's name, and reading on starts at its top.
- [ ] Matching a pair and moving a word or sentence piece are read out.
- [ ] A refused form reads what is wrong, with the focus in the field to put right.
- [ ] Japanese text is read in Japanese, also inside an English title such as "Kanji 上 下 中".

## New learner trial (NFR-32)

Give someone who has not seen the app an invite link and a phone, start a timer, and do not help.

- [ ] They finished the first lesson within 5 minutes.
- Date, device and time taken:
- Where they hesitated:

## Problems found

File each as an issue and list it here.

| Date | Device and browser | Problem | Issue |
| --- | --- | --- | --- |
