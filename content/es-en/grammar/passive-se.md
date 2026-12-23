---
key: es:grammar:passive-se
level: A2
pattern: se investiga, se venden
meaning: what is done, without saying who
themes:
  - verbs
  - pronouns
formation:
  - wordType: one thing
    form: se + he/she form + noun
    example: Se vende casa.
  - wordType: several things
    form: se + they form + noun
    example: Se venden libros.
  - wordType: in the past
    form: se + simple past
    example: Se descubrió en 1928.
  - wordType: people in general
    form: se + he/she form
    example: Aquí se trabaja mucho.
detection:
  - - surface: se
    - pos:
        - verb
    - pos:
        - determiner
    - pos:
        - noun
related:
  - es:grammar:se-impersonal
  - es:grammar:se-necesita
  - es:grammar:passive-ser-past
  - es:grammar:impersonal-3p
---

When you do not say who does something, Spanish hardly ever uses "is done". It uses **se** and a normal verb that agrees with the thing.

- Se investiga una nueva medicina. A new medicine is being researched.
- Aquí se venden productos naturales. Natural products are sold here.
- La penicilina se descubrió en 1928. Penicillin was discovered in 1928.
- Los resultados se publicaron ayer. The results were published yesterday.

The thing can stand before or after the verb. The verb looks at it: **se vende un carro, se venden dos carros**.

If there is no thing, the verb is always singular: **En este laboratorio se trabaja de noche**, "In this lab people work at night".

You cannot add who did it. For that, use **ser**: **Fue descubierta por Fleming**, or simply **Fleming la descubrió**.

It is also how instructions and recipes are written: **Se añade el líquido y se mezcla bien**.
