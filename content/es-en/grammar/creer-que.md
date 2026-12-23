---
key: es:grammar:creer-que
level: A1
pattern: creo que…
meaning: saying what you think
themes:
  - verbs
  - connecting
formation:
  - wordType: I think that
    form: creo que + sentence
    example: Creo que es tarde.
  - wordType: also
    form: pienso que, me parece que
    example: Pienso que tienes razón.
  - wordType: I think so
    form: creo que sí
    example: ¿Está en casa? Creo que sí.
  - wordType: I do not think so
    form: creo que no
    example: ¿Viene Luis? Creo que no.
  - wordType: asking
    form: ¿crees que…?
    example: ¿Crees que va a llover?
detection:
  - - base: creer
      pos:
        - verb
    - surface: que
  - - base: pensar
      pos:
        - verb
    - surface: que
  - - base: parecer
      pos:
        - verb
    - surface: que
related:
  - es:grammar:stem-ie
---

To give an opinion, start with **creo que**, "I think (that)". **Creer** is a regular **-er** verb: **creo, crees, cree, creemos, creen**. **Pienso que** and **me parece que** mean nearly the same.

- Creo que es una buena idea. I think it is a good idea.
- ¿Crees que va a llover? Do you think it is going to rain?
- Me parece que está cerrado. It seems to me that it is closed.

English often leaves out "that": "I think he is right". Spanish always needs **que**: **Creo que tiene razón**.

For a short answer, use **que** too: **Creo que sí**, "I think so"; **Creo que no**, "I don't think so".

To say that you do not agree, put **no** in the second part: **Creo que no es buena idea**. Leave **no creo que…** for later, because the next verb needs a form you do not know yet.
