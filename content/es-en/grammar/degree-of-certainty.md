---
key: es:grammar:degree-of-certainty
level: C2
pattern: todo apunta a que
meaning: grading how certain a claim is
themes:
  - style
  - subjunctive
  - reported speech
formation:
  - wordType: proven
    form: está demostrado que, es un hecho que + ind.
    example: está demostrado que
  - wordType: very likely
    form: todo apunta a que, todo indica que + ind.
    example: todo apunta a que
  - wordType: likely, unlikely
    form: es (poco) probable que, cabe la posibilidad de que + subj.
    example: cabe la posibilidad de que
  - wordType: open
    form: está por ver si, no está claro si/que
    example: está por ver si
  - wordType: suggests
    form: los datos sugieren, parecen indicar que + ind.
    example: los datos sugieren que
  - wordType: contested
    form: se discute si, es discutible que; no hay pruebas de que + subj.
    example: no hay pruebas de que
  - wordType: refuted
    form: se ha descartado que + subj.
    example: se ha descartado que
detection:
  - - surface: todo
    - surface: apunta
  - - surface: todo
    - surface: indica
  - - surface: está
    - surface: demostrado
  - - surface: por
    - surface: ver
  - - surface: posibilidad
    - surface: de
    - surface: que
related:
  - es:grammar:hedging
  - es:grammar:maybe-words
  - es:grammar:cabe-decir
  - es:grammar:conditional-definition
---

A good scientist never says more than the data do. Here is the ladder, from the top:

1. **Está demostrado que** los genes influyen. It has been proved…
2. **Todo apunta a que** se trata de una mutación. Everything points to…
3. **Los datos sugieren que** hay una relación. The data suggest…
4. **Es probable que** haya más variantes. It's likely that…
5. **Cabe la posibilidad de que** sea un error. There's a possibility…
6. **Está por ver si** funciona en humanos. It remains to be seen…
7. **No hay pruebas de que** funcione. There is no evidence…
8. **Se ha descartado que** sea hereditario. It has been ruled out…

**The mood climbs down with it**: the top three take the **indicative**; probability, possibility, lack of evidence and denial take the **subjunctive**; **si** ("whether") takes the indicative.

**Por + infinitive** = still to be done: **está por demostrar**.

**Presumiblemente, previsiblemente** ("presumably, foreseeably") do it in one word.
