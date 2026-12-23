---
key: es:grammar:future-in-the-past
level: B2
pattern: dijo que habría terminado
meaning: the future seen from the past
themes:
  - conditional
  - reported speech
  - past
  - future
formation:
  - wordType: he says he'll come
    form: dice que + future
    example: Dice que vendrá.
  - wordType: he said he'd come
    form: dijo que + conditional
    example: Dijo que vendría.
  - wordType: he says he'll have finished
    form: dice que + future perfect
    example: Dice que habrá terminado.
  - wordType: he said he'd have finished
    form: dijo que + conditional perfect
    example: Dijo que habría terminado.
  - wordType: 'when…: open time'
    form: cuando + -ra, hubiera
    example: cuando llegara, cuando hubiera llegado
  - wordType: in talk
    form: iba a + infinitive
    example: Dijo que iba a venir.
detection:
  - - base: decir
      pos:
        - verb
    - surface: que
    - surface: habría
  - - surface: habría
    - pos:
        - verb
        - participle
  - - base: prometer
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - conditional
related:
  - es:grammar:conditional-perfect
  - es:grammar:reported-past
  - es:grammar:future-perfect
---

Every forecast grows old. In 1990 they said that by 2020 we would have found a solution. How do you say that?

Take the forecast and move everything one step back:

- “**Habrá** energía limpia.” → Dijeron que **habría** energía limpia.
- “En 2020 **habremos encontrado** una solución.” → Dijeron que en 2020 **habríamos encontrado** una solución. (we would have found)

**Cuando, en cuanto, hasta que** + present subjunctive also move:

- “Te avisaré cuando **llegue**.” → Dijo que me avisaría cuando **llegara**.
- “Lo haré cuando **haya terminado**.” → Dijo que lo haría cuando **hubiera terminado**.

If the forecast still lies ahead, you may leave the future: **Ayer dijeron que mañana lloverá / llovería**.

The conditional perfect does not say whether it happened. **Prometió que lo habría acabado para el lunes**: maybe he did, maybe not.

In talk, **iba a** is very common: **Dijo que iba a llamar**.
