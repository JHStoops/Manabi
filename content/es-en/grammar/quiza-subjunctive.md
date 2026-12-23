---
key: es:grammar:quiza-subjunctive
level: B1
pattern: quizás venga, tal vez sea
meaning: perhaps
themes:
  - subjunctive
  - adverbs
formation:
  - wordType: perhaps
    form: quizás, quizá, tal vez + subjunctive
    example: Quizás venga.
  - wordType: quite likely
    form: quizás + indicative
    example: Quizás está en casa.
  - wordType: after the verb
    form: verb (indicative), quizás
    example: Viene mañana, quizás.
  - wordType: maybe, always indicative
    form: a lo mejor
    example: A lo mejor viene.
  - wordType: may, it may be that
    form: puede que + subjunctive
    example: Puede que llueva.
  - wordType: do you by any chance…?
    form: ¿acaso…?
    example: ¿Acaso lo sabes?
detection:
  - - surface: quizás
    - pos:
        - verb
        - subjunctive
  - - surface: quizá
    - pos:
        - verb
        - subjunctive
  - - surface: tal
    - surface: vez
    - pos:
        - verb
        - subjunctive
  - - surface: puede
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: a
    - surface: lo
    - surface: mejor
related:
  - es:grammar:subjunctive-doubt
  - es:grammar:future-probability
  - es:grammar:ojala-past
---

There are several words for "maybe", and they do not all want the same verb.

**Quizás, quizá, tal vez** usually take the subjunctive:

- Quizás sea un error. Maybe it's a mistake.
- Tal vez no lo sepan. Perhaps they don't know.

You will also hear them with the indicative, when the speaker thinks it is quite likely: **Quizás está enferma**. If the verb comes **before** them, it is always indicative: **Está enferma, quizás**.

**Puede que** always takes the subjunctive: **Puede que tengas razón**, "You may be right".

**A lo mejor** means the same, but it always takes the **indicative**, and it is the favorite in conversation: **A lo mejor es un fantasma**.

**Acaso** in a question shows surprise or a little anger: **¿Acaso soy tu criado?** "Am I your servant?"

**Tal vez** is a little more common in Latin America, **quizás** in Spain.
