---
key: es:grammar:al-gerund-condition
level: B2
pattern: leyendo más, aprenderías
meaning: by doing, if you did
themes:
  - conditions
  - verbs
  - style
formation:
  - wordType: by doing; if we did
    form: gerund, + future / conditional
    example: Reciclando más, ahorraríamos.
  - wordType: if I'd known
    form: de + (haber) + infinitive
    example: De haberlo sabido, no voy.
  - wordType: without
    form: sin + noun, infinitive
    example: Sin agua, no viviríamos.
  - wordType: with
    form: con + noun, infinitive
    example: Con llamar, basta.
  - wordType: on doing, as
    form: al + infinitive
    example: Al subir el precio, bajó el uso.
  - wordType: do that and
    form: imperative + y + future
    example: Sigue así y verás.
detection:
  - - surface: de
    - surface: haber
    - pos:
        - verb
        - participle
  - - pos:
        - verb
        - gerund
  - - surface: con
    - pos:
        - verb
        - infinitive
  - - surface: al
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:gerund-uses
  - es:grammar:al-llegar
---

A condition can hide in many forms. Look at the second half of the sentence: a conditional or a future gives it away.

**Gerund**, "by doing, if you do":

- **Usando** menos el coche, **contaminaríamos** menos. If we used the car less, we'd pollute less.
- **Hablando** se entiende la gente. (a saying: by talking, people understand each other)

**De** + infinitive, a formal **si**, above all with **haber**:

- **De haberlo sabido**, lo habríamos evitado. Had we known, we'd have avoided it.
- **De seguir así**, no quedará hielo. If things go on like this, there'll be no ice left.

**Sin** and **con**:

- **Sin** energía eólica, pagaríamos más. Without wind power, we'd pay more.
- **Con** apagar la luz no basta. Turning off the light isn't enough.

**Al** + infinitive gives a time or a reason, not a condition: **Al no llover, se secó el río**. As it didn't rain, the river dried up.

**An order and a promise**: **Toca eso y verás**. Touch that, and you'll see!
