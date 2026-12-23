---
key: ru:grammar:aspect-process-result
level: A2
pattern: убира́л, убра́л
meaning: was cleaning, has cleaned
themes:
  - verbs
  - aspect
formation:
  - wordType: the process
    form: imperfective
    example: Я убира́л кварти́ру весь день.
  - wordType: the result
    form: perfective
    example: Я убра́л кварти́ру. Тепе́рь чи́сто.
  - wordType: how long?
    form: весь день, два часа́ + imperfective
    example: Он чи́стил ковёр два часа́.
  - wordType: in how long?
    form: за + accusative + perfective
    example: Он убра́л ку́хню за час.
detection:
  - - base: убирать
      pos:
        - verb
        - past
  - - base: убрать
      pos:
        - verb
        - past
  - - base: за
    - base: час
    - pos:
        - verb
        - past
---

"What were you doing?" asks for the process: imperfective. "What did you get done?" asks for the result: perfective.

- Что ты **де́лал**? Я **убира́л** ко́мнату. I was cleaning the room.
- Что ты **сде́лал**? Я **убра́л** ко́мнату. I cleaned the room (and it is clean now).

The process has a length: **весь день, два часа́** without a preposition.

- Мы **убира́ли** кварти́ру **три часа́**. We were cleaning the apartment for three hours.

The result has a time it took, with **за** + accusative:

- Мы **убра́ли** кварти́ру **за три часа́**. We cleaned the apartment in three hours.

**Убира́ть, убра́ть** is to tidy up or to take away: **Убери́ кни́ги со стола́!** Clear the books from the table!
