---
key: es:grammar:mientras-moods
level: C1
pattern: mientras dure, mientras dura
meaning: as long as, while
themes:
  - time
  - conditions
  - subjunctive
  - connecting
formation:
  - wordType: 'while: at the same time'
    form: mientras + indicative
    example: Mientras duermo, trabaja.
  - wordType: 'as long as: a condition, the future'
    form: mientras + subjunctive
    example: Mientras dure, úsalo.
  - wordType: as long as I live
    form: mientras viva
    example: mientras viva
  - wordType: whereas
    form: mientras que + indicative
    example: mientras que tú…
  - wordType: meanwhile
    form: mientras tanto, entretanto
    example: Mientras tanto, espera.
  - wordType: the more… the more (Lat. Am.)
    form: mientras más… más
    example: mientras más leo, más dudo
detection:
  - - surface: mientras
    - pos:
        - verb
        - subjunctive
  - - surface: mientras
    - pos:
        - verb
  - - surface: mientras
    - surface: tanto
  - - surface: mientras
    - surface: más
related:
  - es:grammar:mientras-gerund
  - es:grammar:mientras-que
  - es:grammar:cuando-subjunctive
  - es:grammar:cuanto-mas-mas
---

One word, two clocks.

**Mientras + indicative**: two things run side by side.

- **Mientras** la sustancia **se disuelve**, medimos el flujo. While the substance is dissolving, we measure the flow.

**Mientras + subjunctive**: as long as; it sets a limit or a condition for what comes.

- **Mientras** la célula **esté** viva, se divide. As long as the cell is alive…
- **Mientras** yo **viva**, no te faltará nada. As long as I live, you'll want for nothing.
- **Mientras no llueva**, seguiremos. As long as it doesn't rain, we'll go on.

It is close to **siempre que** ("provided that"), and to **hasta que** turned round.

**Mientras que** compares: **Una crece, mientras que la otra no**. "…whereas the other doesn't."

**Mientras tanto** stands alone: "meanwhile".

In Latin America, **mientras más… más** is as common as **cuanto más… más**: **Mientras más sé, menos entiendo**.
