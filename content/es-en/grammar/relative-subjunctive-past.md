---
key: es:grammar:relative-subjunctive-past
level: B2
pattern: buscaba un perro que fuera
meaning: relative clauses in the past
themes:
  - subjunctive
  - past
  - connecting
formation:
  - wordType: 'wanted: not known if it exists'
    form: buscar, querer, necesitar (past) + que + -ra
    example: Buscaba un perro que fuera…
  - wordType: 'known: it existed'
    form: past + que + indicative
    example: Tenía un perro que era…
  - wordType: there was nobody who
    form: no había nadie, nada que + -ra
    example: No había nadie que supiera…
  - wordType: whoever, whatever… would
    form: el que, lo que, donde + -ra
    example: Podías comer lo que quisieras.
  - wordType: as it had never been
    form: como si + -ra
    example: como si fuera un pez
  - wordType: had happened
    form: hubiera + participle
    example: nadie que lo hubiera visto
detection:
  - - surface: buscaba
    - pos:
        - article
    - pos:
        - noun
    - surface: que
  - - surface: nadie
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: que
    - surface: fuera
related:
  - es:grammar:relative-subjunctive
  - es:grammar:imperfect-subjunctive
  - es:grammar:no-hay-nadie-que
---

You know the difference between **Busco un perro que sea tranquilo** (any one, if there is one) and **Tengo un perro que es tranquilo** (this one). In the past, **sea** becomes **fuera**.

- Buscábamos un sitio **donde hubiera** ciervos. We were looking for a place where there might be deer.
- Buscábamos el sitio **donde había** ciervos. We were looking for the place where there were deer.

Only one little word is different in English, "a" or "the", but in Spanish the verb tells you if the place was real for you.

**No había, no conocía, no quedaba**: what is denied takes the subjunctive.

- **No había nadie que supiera** el nombre de esa araña. There was nobody who knew that spider's name.
- **No quedaba nada que pudiéramos** comer.

**Whatever, whoever**, of an open choice: **Podías llevarte lo que quisieras**. You could take whatever you wanted. **El que quisiera** podía entrar. Anyone who wanted could come in.
