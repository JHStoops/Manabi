---
key: es:grammar:seguir-gerund-past
level: A2
pattern: siguió corriendo
meaning: went on doing
themes:
  - past
  - verbs
formation:
  - wordType: went on
    form: seguí, siguió + gerund
    example: Siguió corriendo.
  - wordType: was still
    form: seguía + gerund
    example: Seguía lloviendo.
  - wordType: without
    form: seguir sin + infinitive
    example: Sigue sin comer.
  - wordType: spent time
    form: pasar + time + gerund
    example: Pasó la noche leyendo.
  - wordType: ended up
    form: terminar, acabar + gerund
    example: Terminé llorando.
detection:
  - - base: seguir
      pos:
        - verb
        - preterite
    - pos:
        - verb
        - gerund
  - - base: seguir
      pos:
        - verb
        - imperfect
    - pos:
        - verb
        - gerund
  - - base: seguir
      pos:
        - verb
    - surface: sin
related:
  - es:grammar:seguir-gerund
  - es:grammar:estaba-gerund
  - es:grammar:llevar-gerund
  - es:grammar:deber-de
---

**Seguir** and the **-ndo** form, "to go on doing", takes both pasts.

- Le dolía la pierna, pero siguió corriendo. Her leg hurt, but she kept on running. (what she did next)
- A medianoche seguía trabajando. At midnight he was still working. (the scene)

Notice the forms: **seguí, seguiste, siguió, seguimos, siguieron**, and the gerund **siguiendo**.

Never use an infinitive after it: not **siguió correr**.

The opposite is **seguir sin** and an infinitive, "still not": **Sigue sin hablar**, "He still isn't talking".

Two more verbs work in the same way:

- **pasar** and a time: **Pasé el día nadando**, "I spent the day swimming".
- **terminar** or **acabar**: **Terminamos bailando**, "We ended up dancing".

**Continuar** means the same as **seguir**, a little more formal.
