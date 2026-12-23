---
key: es:grammar:no-hay-nadie-que
level: B1
pattern: no hay nadie que sepa
meaning: there is no one who
themes:
  - subjunctive
  - negation
  - connecting
formation:
  - wordType: no one who
    form: no hay nadie que + subjunctive
    example: No hay nadie que lo sepa.
  - wordType: nothing that
    form: no hay nada que + subjunctive
    example: No hay nada que me guste.
  - wordType: no… that
    form: no hay ningún + noun + que
    example: No hay ningún grifo que cierre.
  - wordType: don't know, have, know of any
    form: no conozco a nadie que, no tengo nada que
    example: No conozco a nadie que cosa.
  - wordType: hardly anyone
    form: hay poca gente que, casi nadie
    example: Hay poca gente que sepa.
  - wordType: but nothing to + verb
    form: no hay nada que + infinitive
    example: No hay nada que hacer.
detection:
  - - surface: nadie
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: nada
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: ningún
    - pos:
        - noun
    - surface: que
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:relative-subjunctive
  - es:grammar:ninguno-review
  - es:grammar:no-double-negative
---

If you only imagine it, you use the subjunctive. If it does not exist at all, even more so.

- No hay nadie que sepa planchar aquí. There is no one here who can iron.
- No hay nada que me guste. There's nothing I like.
- No conozco a nadie que tenga una bañera tan grande. I don't know anyone who has such a big bathtub.

When you turn the sentence into a positive one, the indicative comes back:

- Hay **alguien** que **sabe** planchar. / No hay **nadie** que **sepa** planchar.

Remember the double negative: **no** before the verb, and **nadie, nada, ningún** after it. If **nadie** comes first, **no** goes away.

**No hay nada que hacer** is something else: "There is nothing to do". With an infinitive it speaks of tasks, not of a kind of thing.

A nice one to say to someone: **No hay nadie como tú**, "There's no one like you".
