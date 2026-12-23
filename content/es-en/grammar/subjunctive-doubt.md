---
key: es:grammar:subjunctive-doubt
level: B1
pattern: no creo que sea verdad
meaning: not believing and doubting
themes:
  - subjunctive
  - connecting
formation:
  - wordType: "I believe, I'm sure: a fact"
    form: creo que + indicative
    example: Creo que es verdad.
  - wordType: "I don't believe: doubt"
    form: no creo que + subjunctive
    example: No creo que sea verdad.
  - wordType: I doubt that
    form: dudo que + subjunctive
    example: Dudo que venga.
  - wordType: it isn't true, certain that
    form: no es verdad que, no es seguro que
    example: No es verdad que fume.
  - wordType: it's possible, probable that
    form: es posible que, es probable que
    example: Es posible que llueva.
detection:
  - - surface: no
    - base: creer
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - base: dudar
      pos:
        - verb
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: posible
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: probable
    - surface: que
    - pos:
        - verb
        - subjunctive
related:
  - es:grammar:creer-que
  - es:grammar:cierto-que
  - es:grammar:quiza-subjunctive
---

If you believe something, you tell it as a fact: indicative. If you put **no** in front, it is no longer a fact: subjunctive.

- Creo que **es** verdad. I think it's true.
- No creo que **sea** verdad. I don't think it's true.

The same switch works for **pensar**, **parecer**, **estar seguro**, **ser verdad**:

- Estoy segura de que **vive** aquí. / No estoy segura de que **viva** aquí.
- Es verdad que **hay** ovnis. / No es verdad que **haya** ovnis.

**Dudar** already has the "no" inside it: **Dudo que exista**, "I doubt that it exists". And **No dudo que existe** is sure again.

What is only **possible** or **probable** also takes the subjunctive, with or without **no**: **Es posible que llueva; es probable que gane**.

In a question both are heard; the subjunctive shows more doubt: **¿Crees que es verdad?** is the neutral one.
