---
key: es:grammar:dudo-vs-creo
level: B1
pattern: creo que es, no creo que sea
meaning: choosing between the two moods
themes:
  - subjunctive
  - connecting
  - style
formation:
  - wordType: "I think, I'm sure, I know: fact"
    form: creo, estoy seguro de, sé que + indicative
    example: Creo que es él.
  - wordType: I don't think, I doubt
    form: no creo, dudo que + subjunctive
    example: No creo que sea él.
  - wordType: I don't doubt
    form: no dudo que + indicative
    example: No dudo que es él.
  - wordType: I imagine, suppose
    form: me imagino, supongo que + indicative
    example: Supongo que vendrá.
  - wordType: before and in the past
    form: creía que era / no creía que fuera
    example: No creía que fuera él.
detection:
  - - surface: creo
    - surface: que
    - pos:
        - verb
  - - base: dudar
      pos:
        - verb
    - surface: que
    - pos:
        - verb
  - - surface: supongo
    - surface: que
    - pos:
        - verb
related:
  - es:grammar:subjunctive-doubt
  - es:grammar:creer-que
  - es:grammar:negar-que
---

By now you use both moods every day. This page puts the two side by side, in the office.

**What I hold to be true: indicative**

- Creo que el jefe **está** de viaje.
- Supongo que **necesitas** una copia. I suppose you need a copy.
- Estoy seguro de que **pagan** bien.

**What I do not hold to be true: subjunctive**

- No creo que **esté** de viaje.
- Dudo que **necesites** una copia.
- No estoy seguro de que **paguen** bien.

It is the meaning of the whole that counts, not the word **no**: **No dudo que es verdad** means "I'm sure", so it takes the indicative.

A **no** in the second part changes nothing: **Creo que no viene**.

In the past the same choice gives **era** or **fuera**: **Creía que era fácil. No creía que fuera tan difícil.**

**¿No crees que…?** asks for a yes, and takes the indicative: **¿No crees que es tarde?**
