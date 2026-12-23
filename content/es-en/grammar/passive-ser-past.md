---
key: es:grammar:passive-ser-past
level: A2
pattern: fue construido por
meaning: was built by
themes:
  - past
  - verbs
  - style
formation:
  - wordType: -ar
    form: -ado
    example: conquistar, conquistado
  - wordType: -er, -ir
    form: -ido
    example: construir, construido
  - wordType: one
    form: fue + -ado/-ada, -ido/-ida
    example: La ciudad fue conquistada.
  - wordType: several
    form: fueron + -ados/-adas, -idos/-idas
    example: Los templos fueron destruidos.
  - wordType: who did it
    form: + por
    example: por los romanos
detection:
  - - surface: fue
    - pos:
        - verb
        - participle
  - - surface: fueron
    - pos:
        - verb
        - participle
  - - surface: fue
    - base: construido
  - - surface: fueron
    - base: construido
  - - surface: fue
    - base: destruido
  - - surface: fueron
    - base: destruido
  - - surface: fue
    - base: escrito
  - - surface: fueron
    - base: escrito
  - - surface: fue
    - base: descubierto
  - - surface: fueron
    - base: descubierto
related:
  - es:grammar:preterite-ser-ir
  - es:grammar:adjective-agreement
---

To say that something "was built" or "were destroyed", use **fue** or **fueron** and a new form of the verb. Take off **-ar** and add **-ado**; take off **-er** or **-ir** and add **-ido**. For who did it, add **por**, "by".

- El acueducto fue construido por los romanos. The aqueduct was built by the Romans.
- La ciudad fue conquistada en 1521. The city was conquered in 1521.

After **ser**, this form is like an adjective: it agrees with the thing. **El templo fue destruido**, but **las estatuas fueron destruidas**.

A few verbs have their own form. Two useful ones are **escribir, escrito** and **descubrir, descubierto**.

You read this pattern in history books and in the news. In conversation, people prefer to say who did it, **Los romanos construyeron el acueducto**, or to use **se**: **El puente se construyó en 1900**.

Do not use it for people who get something. "I was given a book" is **Me dieron un libro**.
