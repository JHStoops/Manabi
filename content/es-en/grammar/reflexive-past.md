---
key: es:grammar:reflexive-past
level: A2
pattern: me caí, se rompió
meaning: reflexive verbs in the past
themes:
  - past
  - pronouns
  - verbs
formation:
  - wordType: yo
    form: me + past
    example: me levanté, me caí
  - wordType: tú
    form: te + past
    example: te levantaste, te caíste
  - wordType: usted, él, ella
    form: se + past
    example: se levantó
  - wordType: nosotros
    form: nos + past
    example: nos levantamos, nos caímos
  - wordType: ustedes, ellos, ellas
    form: se + past
    example: se levantaron
  - wordType: a thing
    form: se + past
    example: El vaso se rompió.
detection:
  - - surface: se
    - base: romper
      pos:
        - verb
        - preterite
  - - surface: me
    - base: romper
      pos:
        - verb
        - preterite
  - - surface: me
    - base: caer
      pos:
        - verb
        - preterite
  - - surface: te
    - base: caer
      pos:
        - verb
        - preterite
  - - surface: nos
    - base: caer
      pos:
        - verb
        - preterite
  - - surface: me
    - base: levantar
      pos:
        - verb
        - preterite
  - - surface: se
    - base: levantar
      pos:
        - verb
        - preterite
  - - surface: me
    - base: acostar
      pos:
        - verb
        - preterite
  - - surface: se
    - base: acostar
      pos:
        - verb
        - preterite
related:
  - es:grammar:reflexive-verbs
  - es:grammar:preterite-regular
---

In the past, only the verb changes. The small word is the same and stays before it: **me levanto**, **me levanté**.

- Me caí en la calle. I fell in the street.
- ¿A qué hora te acostaste? What time did you go to bed?
- Diego se rompió la pierna. Diego broke his leg.

"To fall" for a person is normally **caerse**: **me caí, te caíste, nos caímos**. The form for "he fell" comes in the next unit.

For a part of your own body, use the small word and **el** or **la**: **Me rompí el brazo**, "I broke my arm".

When a thing breaks, **se** says that it just happened. **Rompí el vaso** is "I broke the glass"; **El vaso se rompió** is "The glass broke", and you do not say who did it.
