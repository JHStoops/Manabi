---
key: es:grammar:periphrasis-empezar-a
level: A1
pattern: empezar a, volver a, dejar de
meaning: starting, doing again and stopping
themes:
  - verbs
formation:
  - wordType: start
    form: empezar a, comenzar a + infinitive
    example: Empieza a llover.
  - wordType: do again
    form: volver a + infinitive
    example: Vuelvo a leer la carta.
  - wordType: stop
    form: dejar de + infinitive
    example: Deja de llover.
  - wordType: finish
    form: terminar de + infinitive
    example: Termino de comer.
detection:
  - - base: empezar
      pos:
        - verb
    - surface: a
    - pos:
        - verb
        - infinitive
  - - base: comenzar
      pos:
        - verb
    - surface: a
    - pos:
        - verb
        - infinitive
  - - base: volver
      pos:
        - verb
    - surface: a
    - pos:
        - verb
        - infinitive
  - - base: dejar
      pos:
        - verb
    - surface: de
    - pos:
        - verb
        - infinitive
  - - base: terminar
      pos:
        - verb
    - surface: de
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:ir-a-infinitive
  - es:grammar:acabar-de
---

Some verbs need a small word, **a** or **de**, before the next verb. The next verb stays in its dictionary form.

- Empiezo a trabajar a las nueve. I start working at nine.
- Vuelve a llover. It is raining again.
- Mi tío quiere dejar de fumar. My uncle wants to stop smoking.
- Termino de comer y salgo. I finish eating and go out.

**Volver a** plus a verb means "to do it again": **Vuelvo a leer el libro**, "I am reading the book again". With a place it is still "to return": **Vuelvo a casa**.

**Dejar** alone means "to leave" something. **Dejar de** plus a verb is "to stop doing" it.

Only the first verb changes: **empiezo a comer, empezamos a comer**.
