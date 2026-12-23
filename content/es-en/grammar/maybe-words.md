---
key: es:grammar:maybe-words
level: C1
pattern: a lo mejor, igual, acaso
meaning: maybe, and its moods
themes:
  - adverbs
  - subjunctive
  - style
formation:
  - wordType: 'maybe: always indicative'
    form: a lo mejor, igual, lo mismo
    example: A lo mejor viene.
  - wordType: 'maybe: both moods, before the verb'
    form: quizá(s), tal vez, posiblemente, probablemente
    example: Quizá venga.
  - wordType: 'maybe after the verb: indicative'
    form: verb + quizá, tal vez
    example: Viene, quizá.
  - wordType: maybe (literary); by any chance?
    form: acaso + subjunctive; ¿acaso…?
    example: ¿Acaso lo sabías?
  - wordType: just in case
    form: por si acaso, por si + indicative
    example: por si llueve
  - wordType: it may be that
    form: puede (ser) que, es posible que + subjunctive
    example: Puede que sea.
detection:
  - - surface: a
    - surface: lo
    - surface: mejor
  - - surface: puede
    - surface: que
  - - surface: acaso
  - - surface: por
    - surface: si
    - surface: acaso
  - - surface: por
    - surface: si
related:
  - es:grammar:quiza-subjunctive
  - es:grammar:hedging
  - es:grammar:conditional-probability
---

Seven ways to be unsure, and each with its habits.

**Only the indicative** (talk):

- **A lo mejor** hay vida en Marte. Maybe there's life on Mars.
- **Igual** llueve. It might rain. (mostly Spain) **Lo mismo** no viene. (Spain)

**Both moods** (the subjunctive sounds less sure):

- **Quizá(s) / Tal vez haya** vida. / **hay** vida.
- **Posiblemente sea** una estrella.

But if the word comes **after** the verb, only the indicative: **Hay vida, quizá.**

**Only the subjunctive**: **Puede que haya** vida. **Es posible que haya** vida.

**Acaso** is literary for "perhaps". In a question it is a challenge: **¿Acaso soy yo tu madre?** "Am I your mother, by any chance?"

**Por si (acaso)**, "in case": indicative: **Lleva agua por si tienes sed**. Take water in case you're thirsty.

With the past: **Quizá se hayan perdido. A lo mejor se han perdido.**
