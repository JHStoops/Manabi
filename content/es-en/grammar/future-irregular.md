---
key: es:grammar:future-irregular
level: A2
pattern: tendré, haré, saldré
meaning: irregular futures
themes:
  - future
  - verbs
formation:
  - wordType: the vowel goes
    form: poder, saber, querer, haber
    example: podré, sabré, querré, habrá
  - wordType: the vowel becomes d
    form: tener, venir, salir, poner
    example: tendré, vendré, saldré, pondré
  - wordType: short stem
    form: hacer, decir
    example: haré, diré
  - wordType: endings
    form: the same as always
    example: haré, harás, hará, haremos, harán
detection:
  - - base: tener
      pos:
        - verb
        - future
  - - base: venir
      pos:
        - verb
        - future
  - - base: salir
      pos:
        - verb
        - future
  - - base: poner
      pos:
        - verb
        - future
  - - base: poder
      pos:
        - verb
        - future
  - - base: saber
      pos:
        - verb
        - future
  - - base: querer
      pos:
        - verb
        - future
  - - base: haber
      pos:
        - verb
        - future
  - - base: hacer
      pos:
        - verb
        - future
  - - base: decir
      pos:
        - verb
        - future
related:
  - es:grammar:future
---

Ten or so common verbs do not use the whole infinitive in the future. The beginning changes, but the endings are the ones you know, and there is always an **r** before them.

- Mañana tendremos más tiempo. Tomorrow we will have more time.
- ¿Qué harás en las vacaciones? What will you do on vacation?
- Saldremos a las siete. We will leave at seven.
- Ana no podrá venir. Ana will not be able to come.
- Habrá mucha gente en la playa. There will be a lot of people at the beach.

**Habrá** is the future of **hay**. It does not change: **habrá un concierto, habrá dos conciertos**.

Two forms are easy to mix up: **querré** (I will want) has **rr**; **quería** (I wanted) has one **r**.

Verbs made from these do the same: **mantener**, **mantendré**.
