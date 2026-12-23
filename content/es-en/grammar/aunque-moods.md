---
key: es:grammar:aunque-moods
level: B2
pattern: aunque haya comido, aunque comiera
meaning: the full range of aunque
themes:
  - connecting
  - subjunctive
  - conditions
formation:
  - wordType: a fact, new to you
    form: aunque + indicative
    example: Aunque está enfermo, trabaja.
  - wordType: a fact you know; or perhaps
    form: aunque + present subjunctive
    example: Aunque esté enfermo, irá.
  - wordType: hardly possible, imaginary
    form: aunque + -ra, conditional
    example: Aunque estuviera enfermo, iría.
  - wordType: imaginary past
    form: aunque + hubiera, habría
    example: Aunque hubiera estado enfermo, habría ido.
  - wordType: perhaps already done
    form: aunque + haya + participle
    example: aunque haya comido
  - wordType: at least
    form: aunque sea
    example: aunque sea un poco
detection:
  - - surface: aunque
    - pos:
        - verb
        - imperfect-subjunctive
  - - surface: aunque
    - surface: hubiera
    - pos:
        - verb
        - participle
  - - surface: aunque
    - surface: haya
    - pos:
        - verb
        - participle
  - - surface: aunque
    - surface: sea
related:
  - es:grammar:aunque-indicative-subjunctive
  - es:grammar:si-past
  - es:grammar:por-mas-que
  - es:grammar:concession-si-bien
---

**Aunque** follows the same ladder as **si**, only with the opposite result: the obstacle does not stop anything.

- Aunque **llueve**, corro. It's raining, but I'm running. (I inform you)
- Aunque **llueva**, correré. Even if it rains, I'll run. (it may)
- Aunque **lloviera**, correría. Even if it were raining, I'd run. (it isn't)
- Aunque **hubiera llovido**, habría corrido. Even if it had rained, I would have run. (it didn't)

And **aunque haya llovido**: "even if it has rained", when I do not know, or do not care.

The present subjunctive has a second face. It can repeat a fact that both of us know, only to push it aside: —**Es tu jefe. —Aunque sea mi jefe, no tiene razón.** "He may be my boss, but he's wrong."

**Aunque sea**, on its own, means "at least, even just": **Dame aunque sea un vaso de agua**, "Give me at least a glass of water".
