---
key: es:grammar:accidental-se
level: A2
pattern: se me cayó, se me olvidó
meaning: things that happen to you
themes:
  - verbs
  - pronouns
  - past
formation:
  - wordType: to me
    form: se me + verb
    example: Se me cayó el vaso.
  - wordType: to you
    form: se te, se le
    example: ¿Se te olvidó la llave?
  - wordType: to us, to them
    form: se nos, se les
    example: Se nos quemó la cena.
  - wordType: more things
    form: verb in the plural
    example: Se me cayeron los platos.
detection:
  - - surface: se
    - surface: me
    - pos:
        - verb
  - - surface: se
    - surface: te
    - pos:
        - verb
  - - surface: se
    - surface: le
    - pos:
        - verb
  - - surface: se
    - surface: les
    - pos:
        - verb
  - - surface: se
    - surface: nos
    - pos:
        - verb
related:
  - es:grammar:reflexive-past
  - es:grammar:double-object-se
  - es:grammar:indirect-object-le
---

When you drop, break or forget something without meaning to, Spanish says that it **happened to you**: **Se me cayó el vaso**, "I dropped the glass", or really "the glass fell on me".

- Se me olvidó tu nombre. I forgot your name.
- Se nos quemó el arroz. We burned the rice.
- A Luis se le perdieron las llaves. Luis lost his keys.

The pattern: **se**, then the person (**me, te, le, nos, les**), then the verb. The verb agrees with the **thing**: **se me cayó el plato, se me cayeron los platos**.

To name the person, add **a**: **A Marta se le rompió el celular**.

Common verbs here are **caer, romper, olvidar, perder, quemar** and **acabar**: **Se nos acabó el café**, "We ran out of coffee".

Compare **Rompí el vaso**: I broke it. It may even be on purpose. **Se me rompió el vaso** sounds like an accident, so it is also a good excuse.
