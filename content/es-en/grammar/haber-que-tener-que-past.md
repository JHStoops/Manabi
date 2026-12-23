---
key: es:grammar:haber-que-tener-que-past
level: A2
pattern: tuve que, había que
meaning: had to
themes:
  - past
  - verbs
formation:
  - wordType: I had to, and I did
    form: tuve que + infinitive
    example: Tuve que pagar.
  - wordType: I had to, at that time
    form: tenía que + infinitive
    example: Tenía que madrugar.
  - wordType: people had to, no person
    form: había que / hubo que + infinitive
    example: Había que esperar.
  - wordType: did not have to
    form: no tuve que, no tenía que
    example: No tuve que ir.
detection:
  - - base: tener
      pos:
        - verb
        - preterite
    - surface: que
    - pos:
        - verb
        - infinitive
  - - base: tener
      pos:
        - verb
        - imperfect
    - surface: que
    - pos:
        - verb
        - infinitive
  - - surface: había
    - surface: que
    - pos:
        - verb
        - infinitive
  - - surface: hubo
    - surface: que
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:tener-que
  - es:grammar:hay-que
  - es:grammar:preterite-vs-imperfect
---

"Had to" follows the usual choice between the two pasts.

**Tuve que** says that it was necessary **and that it happened**:

- Tuve que confesar. I had to confess (and I did).
- Tuvimos que volver a casa. We had to go back home.

**Tenía que** says what the duty was. It does not say whether you did it:

- Tenía que llamarte, pero se me olvidó. I had to call you, but I forgot.
- De niña tenía que madrugar. As a child I had to get up early. (every day)

**Hay que** has the same two pasts, for everybody and nobody in particular: **Había que hacer fila**, "You had to stand in line"; **Hubo que llamar a la policía**, "The police had to be called".

"Was supposed to" is **tenía que**: **Tenía que estar aquí a las ocho**.

"I didn't have to pay" is **No tuve que pagar**. It was not necessary; perhaps it was free.
