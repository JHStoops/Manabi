---
key: ru:grammar:zakryt-zakrytsya
level: A2
pattern: закры́ть, закры́ться
meaning: with and without an object
themes:
  - verbs
  - aspect
  - reflexive
formation:
  - wordType: once, somebody
    form: закры́ть, откры́ть, подня́ть
    example: Я закры́л дверь.
  - wordType: once, by itself
    form: закры́ться, откры́ться, подня́ться
    example: Дверь закры́лась.
  - wordType: past endings
    form: -лся, -лась, -лось, -лись
    example: Окно́ откры́лось.
  - wordType: state
    form: закры́т, откры́т
    example: Дверь закры́та.
detection:
  - - base: закрыться
      pos:
        - verb
  - - base: открыться
      pos:
        - verb
  - - base: подняться
      pos:
        - verb
---

The same pairs work once and for all, in the perfective:

- Я **закры́л** дверь. I closed the door.
- Дверь **закры́лась**. The door closed (by itself).
- Дверь **закры́та**. The door is closed (now).

So Russian has three ways where English says "closed".

The past with **-ся**: **закры́лся, закры́лась, закры́лось, закры́лись**; after a vowel **-сь**.

- Музе́й уже́ **закры́лся**. The museum has already closed.
- Мы **подняли́сь** на го́ру. We climbed the mountain.

The future: **откро́ется, закро́ется, подни́мется**: **Магази́н откро́ется за́втра.**

**Запере́ть** is to lock with a key: **Запри́ дверь!** Locked: **Дверь заперта́.**
