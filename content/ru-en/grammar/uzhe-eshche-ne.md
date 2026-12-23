---
key: ru:grammar:uzhe-eshche-ne
level: A2
pattern: уже́, ещё не
meaning: already and not yet
themes:
  - adverbs
  - aspect
formation:
  - wordType: already done
    form: уже́ + perfective past
    example: Я уже́ убра́л.
  - wordType: not yet done
    form: ещё не + perfective past
    example: Я ещё не убра́л.
  - wordType: still going on
    form: ещё + imperfective
    example: Он ещё спит.
  - wordType: no longer
    form: уже́ не + imperfective
    example: Он уже́ не спит.
detection:
  - - base: уже
    - pos:
        - verb
        - past
  - - base: ещё
    - base: не
---

Four small answers to "Is it done?":

- **уже́** already: Ты убра́л ко́мнату? Да, **уже́** убра́л. Yes, I already have.
- **ещё не** not yet: Нет, **ещё не** убра́л. No, not yet.
- **ещё** still: Он **ещё** спит. He is still asleep.
- **уже́ не** no longer: Он **уже́ не** спит. He isn't asleep any more.

About a result, use the perfective: **Я ещё не помы́л посу́ду.**

A short answer needs no verb: **Уже́! Ещё нет.**

Do not mix up **ещё** and its other meaning "more, another": **ещё одна́ ча́шка** (one more cup), **ещё раз** (once more).
