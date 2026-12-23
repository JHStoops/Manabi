---
key: es:grammar:quien-relative
level: B1
pattern: con quien, el que, la que
meaning: the one who, with whom
themes:
  - connecting
  - pronouns
  - style
formation:
  - wordType: with whom, to whom
    form: preposition + quien, quienes
    example: la chica con quien vivo
  - wordType: the same
    form: preposition + el que, la que, los que
    example: la chica con la que vivo
  - wordType: the one who, the one that
    form: el que, la que, los que, las que
    example: el que habla
  - wordType: whoever, he who
    form: quien + verb
    example: Quien busca, encuentra.
  - wordType: it was… who
    form: fue + person + quien / el que
    example: Fue Ana quien llamó.
  - wordType: only for people
    form: quien
    example: —
detection:
  - - surface: con
    - surface: quien
  - - surface: a
    - surface: quien
    - pos:
        - verb
  - - surface: el
    - surface: que
    - pos:
        - verb
  - - surface: la
    - surface: que
    - pos:
        - verb
  - - surface: los
    - surface: que
    - pos:
        - verb
related:
  - es:grammar:relative-que-prep
  - es:grammar:cuyo
  - es:grammar:donde-como-quieras
---

After a preposition, a person can be **quien** or **el que**, and both are right:

- la novelista con **quien** hablé = la novelista con **la que** hablé: the novelist I talked to

**Quien** has only a plural, **quienes**. It is always a person. Things need **el que, la que**: **el libro del que te hablé**.

Unlike English, Spanish can never leave the preposition at the end or drop the relative: "the man I work with" is **el hombre con quien trabajo**.

**El que, la que** alone means "the one that":

- —¿Qué libro quieres? —**El que** está en la mesa. The one that's on the table.

**Quien** alone is "whoever". You find it in many proverbs: **Quien mucho habla, mucho yerra**. In conversation, people say **el que**: **El que quiera venir, que venga**.

To stress who did it: **Fue mi hermana quien lo escribió**, "It was my sister who wrote it".
