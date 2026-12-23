---
key: es:grammar:nadie-nada-past
level: A2
pattern: no vi a nadie
meaning: negatives in the past
themes:
  - past
  - negation
formation:
  - wordType: before the verb, no “no”
    form: nadie, nada, nunca + past
    example: Nadie vino.
  - wordType: after the verb
    form: no + past + nadie, nada
    example: No vino nadie.
  - wordType: seeing or calling a person
    form: no + past + a nadie
    example: No vi a nadie.
  - wordType: before a noun
    form: no + past + ningún, ninguna
    example: No vi ninguna vaca.
detection:
  - - surface: nadie
    - pos:
        - verb
        - preterite
  - - surface: nunca
    - pos:
        - verb
        - preterite
  - - surface: no
    - pos:
        - verb
        - preterite
    - surface: nada
  - - surface: no
    - pos:
        - verb
        - preterite
    - surface: nadie
  - - surface: no
    - pos:
        - verb
        - preterite
    - surface: a
    - surface: nadie
  - - surface: tampoco
    - pos:
        - verb
        - preterite
related:
  - es:grammar:no-double-negative
  - es:grammar:personal-a
  - es:grammar:indefinite-algo-nada
---

The rule that you know from the present is the same in the past. If **nadie, nada, nunca** or **tampoco** comes after the verb, you need **no** before the verb.

- No dije nada. I didn't say anything.
- No vino nadie. Nobody came.
- No encontramos ninguna huella. We didn't find any footprints.

If the word comes first, there is no **no**: **Nadie vino. Nunca tuve un perro**.

English says "I didn't see **anybody**". Spanish does not use **alguien** or **algo** there: **No vi a nadie**.

Remember the **a** when **nadie** is the person you saw, called or looked for: **No llamé a nadie**. When **nadie** does the action, there is no **a**: **Nadie llamó**.

With a noun, use **ningún** or **ninguna**, in the singular: **No vi ningún pez**, "I didn't see any fish".
